import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import {
  IFrameworkAdapter,
  ProjectInfo,
  CreateProjectOptions,
  BuildOptions
} from '../IFrameworkAdapter';
import { runCommand } from '../../utilities/process';
import { Logger } from '../../utilities/Logger';

export class IosAdapter implements IFrameworkAdapter {
  readonly id = 'ios';
  readonly displayName = 'iOS (Native)';
  readonly supportedPlatforms = ['ios'];
  private readonly logger = Logger.getInstance();
  private readonly isMac = process.platform === 'darwin';

  async detectProject(folder: vscode.Uri): Promise<ProjectInfo | undefined> {
    const root = folder.fsPath;
    // Skip if Flutter / RN / Expo
    if (fs.existsSync(path.join(root, 'pubspec.yaml'))) return undefined;
    if (fs.existsSync(path.join(root, 'package.json'))) return undefined;

    let xcodeName: string | undefined;
    try {
      const entries = fs.readdirSync(root);
      xcodeName = entries.find(e => e.endsWith('.xcodeproj') || e.endsWith('.xcworkspace'));
    } catch {
      return undefined;
    }
    if (!xcodeName && !fs.existsSync(path.join(root, 'Podfile'))) return undefined;

    return {
      name: path.basename(root),
      rootPath: root,
      framework: this.id,
      platforms: ['ios']
    };
  }

  async createProject(_targetDir: vscode.Uri, _options: CreateProjectOptions): Promise<ProjectInfo> {
    if (!this.isMac) {
      throw new Error('Native iOS projects require macOS and Xcode.');
    }
    throw new Error(
      'Use Mobiqon Project Creator for a SwiftUI scaffold, or Xcode → New Project.'
    );
  }

  async listDevices(): Promise<{ id: string; name: string; type: string }[]> {
    if (!this.isMac) return [];
    const result = await runCommand('xcrun', ['simctl', 'list', 'devices', 'available', '-j'], {
      timeout: 20000
    });
    if (result.code !== 0) return [];
    try {
      const data = JSON.parse(result.stdout || '{}');
      const devices: { id: string; name: string; type: string }[] = [];
      const runtimeDevices = data.devices || {};
      for (const runtime of Object.keys(runtimeDevices)) {
        for (const d of runtimeDevices[runtime]) {
          if (d.isAvailable === false) continue;
          devices.push({
            id: d.udid,
            name: `${d.name} (${d.state})`,
            type: 'simulator'
          });
        }
      }
      return devices;
    } catch {
      return [];
    }
  }

  async build(project: ProjectInfo, options: BuildOptions): Promise<void> {
    if (!this.isMac) {
      throw new Error('iOS builds require macOS and Xcode.');
    }
    const config = options.configuration === 'release' ? 'Release' : 'Debug';
    // Best-effort: find scheme from project name
    const scheme = path.basename(project.rootPath);
    const result = await runCommand(
      'xcodebuild',
      ['-scheme', scheme, '-configuration', config, '-sdk', 'iphonesimulator', 'build'],
      { cwd: project.rootPath, timeout: 600000 }
    );
    if (result.code !== 0) {
      throw new Error(
        `xcodebuild failed. Open the project in Xcode for full scheme selection.\n${result.stderr || result.stdout}`
      );
    }
  }

  async getDebugConfiguration(
    project: ProjectInfo,
    _deviceId?: string
  ): Promise<vscode.DebugConfiguration | undefined> {
    if (!this.isMac) return undefined;
    return {
      name: 'Mobiqon: iOS (LLDB)',
      type: 'lldb',
      request: 'launch',
      cwd: project.rootPath
    };
  }

  async bootSimulator(udid: string): Promise<void> {
    if (!this.isMac) throw new Error('Simulators require macOS.');
    const result = await runCommand('xcrun', ['simctl', 'boot', udid], { timeout: 30000 });
    if (result.code !== 0 && !result.stderr.includes('already booted')) {
      throw new Error(result.stderr || result.stdout);
    }
    await runCommand('open', ['-a', 'Simulator'], { timeout: 10000 });
  }
}
