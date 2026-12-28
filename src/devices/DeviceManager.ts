import { runCommand } from '../utilities/process';
import { Logger } from '../utilities/Logger';
import { MobileDevice, AvdInfo, DeviceState } from './types';

/**
 * Unified device & emulator discovery across ADB, Flutter, and iOS simctl.
 */
export class DeviceManager {
  private readonly logger = Logger.getInstance();
  private cache: MobileDevice[] = [];
  private avds: AvdInfo[] = [];

  getDevices(): MobileDevice[] {
    return [...this.cache];
  }

  getAvds(): AvdInfo[] {
    return [...this.avds];
  }

  async refresh(): Promise<MobileDevice[]> {
    this.logger.info('Refreshing devices…');
    const devices: MobileDevice[] = [];

    const [adb, flutter, simulators, avds] = await Promise.all([
      this.fromAdb(),
      this.fromFlutter(),
      this.fromSimctl(),
      this.listAvds()
    ]);

    this.avds = avds;

    // Merge with preference: adb for android hardware, flutter as supplement, simctl for iOS
    const byId = new Map<string, MobileDevice>();

    for (const d of adb) byId.set(d.id, d);

    for (const d of flutter) {
      if (!byId.has(d.id)) {
        byId.set(d.id, d);
      } else {
        // Enrich name if flutter has better label
        const existing = byId.get(d.id)!;
        if (d.name && d.name.length > existing.name.length) {
          existing.name = d.name;
        }
      }
    }

    for (const d of simulators) {
      byId.set(d.id, d);
    }

    this.cache = Array.from(byId.values()).sort((a, b) => {
      const order = { online: 0, booting: 1, unauthorized: 2, offline: 3, unknown: 4 };
      return (order[a.state] ?? 5) - (order[b.state] ?? 5) || a.name.localeCompare(b.name);
    });

    this.logger.info(`Found ${this.cache.length} device(s), ${this.avds.length} AVD(s).`);
    return this.getDevices();
  }

  private async fromAdb(): Promise<MobileDevice[]> {
    const result = await runCommand('adb', ['devices', '-l'], { timeout: 10000 });
    if (result.code !== 0) return [];

    const devices: MobileDevice[] = [];
    for (const line of (result.stdout || '').split('\n').slice(1)) {
      const t = line.trim();
      if (!t) continue;
      const parts = t.split(/\s+/);
      const id = parts[0];
      const stateRaw = parts[1] || 'unknown';
      let state: DeviceState = 'unknown';
      if (stateRaw === 'device') state = 'online';
      else if (stateRaw === 'offline') state = 'offline';
      else if (stateRaw === 'unauthorized') state = 'unauthorized';

      const model = (t.match(/model:(\S+)/) || [])[1]?.replace(/_/g, ' ');
      const product = (t.match(/product:(\S+)/) || [])[1];
      const isEmu = id.startsWith('emulator-');

      devices.push({
        id,
        name: isEmu ? `Android Emulator (${id})` : model || product || id,
        kind: isEmu ? 'emulator' : 'device',
        platform: 'android',
        state,
        source: 'adb',
        model,
        raw: t
      });
    }
    return devices;
  }

  private async fromFlutter(): Promise<MobileDevice[]> {
    const result = await runCommand('flutter', ['devices', '--machine'], { timeout: 20000 });
    if (result.code !== 0) return [];
    try {
      const data = JSON.parse(result.stdout || '[]');
      if (!Array.isArray(data)) return [];
      return data.map((d: any) => {
        const id = String(d.id || d.deviceId || '');
        const platformName = String(d.targetPlatform || d.platform || '').toLowerCase();
        let platform: MobileDevice['platform'] = 'unknown';
        if (platformName.includes('android')) platform = 'android';
        else if (platformName.includes('ios')) platform = 'ios';
        else if (platformName.includes('web')) platform = 'web';
        else if (platformName.includes('windows')) platform = 'windows';
        else if (platformName.includes('macos') || platformName.includes('darwin')) platform = 'macos';
        else if (platformName.includes('linux')) platform = 'linux';

        let kind: MobileDevice['kind'] = 'device';
        if (d.emulator || id.startsWith('emulator-')) kind = 'emulator';
        else if (platform === 'ios' && (d.emulator || String(d.category || '').includes('mobile'))) kind = 'simulator';
        else if (platform === 'web') kind = 'browser';

        return {
          id,
          name: d.name || id,
          kind,
          platform,
          state: 'online' as DeviceState,
          source: 'flutter' as const,
          model: d.model
        };
      });
    } catch {
      return [];
    }
  }

  private async fromSimctl(): Promise<MobileDevice[]> {
    if (process.platform !== 'darwin') return [];
    const result = await runCommand('xcrun', ['simctl', 'list', 'devices', 'available', '-j'], {
      timeout: 20000
    });
    if (result.code !== 0) return [];
    try {
      const data = JSON.parse(result.stdout || '{}');
      const devices: MobileDevice[] = [];
      const runtimes = data.devices || {};
      for (const runtime of Object.keys(runtimes)) {
        const runtimeLabel = runtime.replace('com.apple.CoreSimulator.SimRuntime.', '').replace(/-/g, ' ');
        for (const d of runtimes[runtime]) {
          if (d.isAvailable === false) continue;
          let state: DeviceState = 'offline';
          const s = String(d.state || '').toLowerCase();
          if (s === 'booted') state = 'online';
          else if (s === 'booting') state = 'booting';
          else if (s === 'shutdown') state = 'offline';

          devices.push({
            id: d.udid,
            name: `${d.name} (${runtimeLabel})`,
            kind: 'simulator',
            platform: 'ios',
            state,
            source: 'simctl',
            runtime: runtimeLabel
          });
        }
      }
      return devices;
    } catch {
      return [];
    }
  }

  async listAvds(): Promise<AvdInfo[]> {
    const result = await runCommand('emulator', ['-list-avds'], { timeout: 10000 });
    if (result.code !== 0) {
      // try via ANDROID_HOME
      return [];
    }
    return (result.stdout || '')
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean)
      .map(name => ({ name }));
  }

  async startAvd(avdName: string): Promise<void> {
    this.logger.info(`Starting AVD: ${avdName}`);
    // Launch in background — emulator is long-running
    const { spawn } = await import('child_process');
    const child = spawn('emulator', ['-avd', avdName], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    });
    child.unref();
  }

  async bootIosSimulator(udid: string): Promise<void> {
    if (process.platform !== 'darwin') {
      throw new Error('iOS Simulator requires macOS.');
    }
    const result = await runCommand('xcrun', ['simctl', 'boot', udid], { timeout: 60000 });
    if (result.code !== 0 && !(result.stderr || '').includes('already booted')) {
      throw new Error(result.stderr || result.stdout || 'Failed to boot simulator');
    }
    await runCommand('open', ['-a', 'Simulator'], { timeout: 10000 });
  }

  async shutdownIosSimulator(udid: string): Promise<void> {
    if (process.platform !== 'darwin') return;
    await runCommand('xcrun', ['simctl', 'shutdown', udid], { timeout: 30000 });
  }

  async adbReverse(deviceId: string, port = 8081): Promise<void> {
    const result = await runCommand('adb', ['-s', deviceId, 'reverse', `tcp:${port}`, `tcp:${port}`], {
      timeout: 10000
    });
    if (result.code !== 0) throw new Error(result.stderr || result.stdout);
  }
}
