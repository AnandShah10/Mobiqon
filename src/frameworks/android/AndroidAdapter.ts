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

export class AndroidAdapter implements IFrameworkAdapter {
  readonly id = 'android';
  readonly displayName = 'Android (Native)';
  readonly supportedPlatforms = ['android'];
  private readonly logger = Logger.getInstance();

  async detectProject(folder: vscode.Uri): Promise<ProjectInfo | undefined> {
    const root = folder.fsPath;
    const hasSettings =
      fs.existsSync(path.join(root, 'settings.gradle')) ||
      fs.existsSync(path.join(root, 'settings.gradle.kts'));
    const hasBuild =
      fs.existsSync(path.join(root, 'build.gradle')) ||
      fs.existsSync(path.join(root, 'build.gradle.kts'));

    if (!hasSettings && !hasBuild) return undefined;

    // Prefer pure Android over Flutter/RN wrappers
    if (fs.existsSync(path.join(root, 'pubspec.yaml'))) return undefined;
    if (fs.existsSync(path.join(root, 'package.json'))) {
      try {
        const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
        const deps = { ...pkg.dependencies, ...pkg.devDependencies };
        if (deps?.['react-native'] || deps?.expo) return undefined;
      } catch { /* continue */ }
    }

    let packageId: string | undefined;
    const gradleCandidates = [
      'app/build.gradle.kts',
      'app/build.gradle',
      'build.gradle.kts',
      'build.gradle'
    ];
    for (const g of gradleCandidates) {
      const p = path.join(root, g);
      if (fs.existsSync(p)) {
        try {
          const content = fs.readFileSync(p, 'utf8');
          const m = content.match(/applicationId\s*[=:]\s*["']([^"']+)["']/);
          if (m) {
            packageId = m[1];
            break;
          }
        } catch { /* ignore */ }
      }
    }

    return {
      name: path.basename(root),
      rootPath: root,
      framework: this.id,
      platforms: ['android'],
      version: packageId
    };
  }

  async createProject(targetDir: vscode.Uri, options: CreateProjectOptions): Promise<ProjectInfo> {
    // Scaffold is handled by ProjectCreator; adapter focuses on detection/build
    throw new Error(
      'Use Mobiqon Project Creator for Android scaffolds, or Android Studio New Project.'
    );
  }

  async listDevices(): Promise<{ id: string; name: string; type: string }[]> {
    const result = await runCommand('adb', ['devices', '-l'], { timeout: 10000 });
    if (result.code !== 0) {
      this.logger.warn(`adb devices failed: ${result.stderr}`);
      return [];
    }
    const lines = (result.stdout || '').split('\n').slice(1);
    const devices: { id: string; name: string; type: string }[] = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const parts = trimmed.split(/\s+/);
      const id = parts[0];
      const state = parts[1];
      if (state !== 'device' && state !== 'unauthorized') continue;
      const modelMatch = trimmed.match(/model:(\S+)/);
      const name = modelMatch ? modelMatch[1].replace(/_/g, ' ') : id;
      const isEmu = id.startsWith('emulator-');
      devices.push({
        id,
        name: isEmu ? `Emulator ${id}` : name,
        type: isEmu ? 'emulator' : 'device'
      });
    }
    return devices;
  }

  async build(project: ProjectInfo, options: BuildOptions): Promise<void> {
    const isWindows = process.platform === 'win32';
    const gradlew = path.join(project.rootPath, isWindows ? 'gradlew.bat' : 'gradlew');
    const hasWrapper = fs.existsSync(gradlew);

    const task =
      options.configuration === 'release'
        ? options.target === 'aab' || options.target === 'bundle'
          ? 'bundleRelease'
          : 'assembleRelease'
        : options.target === 'aab' || options.target === 'bundle'
          ? 'bundleDebug'
          : 'assembleDebug';

    const cmd = hasWrapper ? gradlew : 'gradle';
    const args = hasWrapper ? [task] : [task];
    if (options.extraArgs) args.push(...options.extraArgs);

    this.logger.info(`Android build: ${cmd} ${args.join(' ')}`);
    const result = await runCommand(cmd, args, {
      cwd: project.rootPath,
      timeout: 600000,
      env: { ...process.env }
    });
    if (result.code !== 0) {
      throw new Error(`Android build failed:\n${result.stderr || result.stdout}`);
    }
  }

  async getDebugConfiguration(
    project: ProjectInfo,
    _deviceId?: string
  ): Promise<vscode.DebugConfiguration | undefined> {
    // Uses Android / Java debugger when available (e.g. via Android extension)
    return {
      name: 'Mobiqon: Android',
      type: 'android',
      request: 'launch',
      appSrcRoot: path.join(project.rootPath, 'app', 'src', 'main'),
      apkFile: path.join(
        project.rootPath,
        'app',
        'build',
        'outputs',
        'apk',
        'debug',
        'app-debug.apk'
      ),
      cwd: project.rootPath
    };
  }

  async installApk(apkPath: string, deviceId?: string): Promise<void> {
    const args = ['install', '-r'];
    if (deviceId) args.push('-s', deviceId);
    args.push(apkPath);
    const result = await runCommand('adb', args, { timeout: 120000 });
    if (result.code !== 0) throw new Error(result.stderr || result.stdout);
  }

  async logcat(deviceId?: string): Promise<string> {
    const args = ['logcat', '-d', '-t', '200'];
    if (deviceId) args.unshift('-s', deviceId);
    const result = await runCommand('adb', args, { timeout: 15000 });
    return result.stdout || result.stderr || '';
  }
}
