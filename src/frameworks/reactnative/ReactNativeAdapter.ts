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

export class ReactNativeAdapter implements IFrameworkAdapter {
  readonly id = 'react-native';
  readonly displayName = 'React Native';
  readonly supportedPlatforms = ['android', 'ios'];
  private readonly logger = Logger.getInstance();

  async detectProject(folder: vscode.Uri): Promise<ProjectInfo | undefined> {
    const pkgPath = path.join(folder.fsPath, 'package.json');
    if (!fs.existsSync(pkgPath)) return undefined;

    let pkg: any;
    try {
      pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    } catch {
      return undefined;
    }
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    if (!deps?.['react-native']) return undefined;
    // Expo projects are handled by ExpoAdapter
    if (deps?.expo || fs.existsSync(path.join(folder.fsPath, 'app.json'))) {
      const appJson = path.join(folder.fsPath, 'app.json');
      if (fs.existsSync(appJson)) {
        try {
          const app = JSON.parse(fs.readFileSync(appJson, 'utf8'));
          if (app.expo) return undefined;
        } catch { /* treat as RN */ }
      }
    }

    const platforms: string[] = [];
    if (fs.existsSync(path.join(folder.fsPath, 'android'))) platforms.push('android');
    if (fs.existsSync(path.join(folder.fsPath, 'ios'))) platforms.push('ios');
    if (platforms.length === 0) platforms.push('android', 'ios');

    return {
      name: pkg.name || path.basename(folder.fsPath),
      rootPath: folder.fsPath,
      framework: this.id,
      platforms,
      version: pkg.version
    };
  }

  async createProject(targetDir: vscode.Uri, options: CreateProjectOptions): Promise<ProjectInfo> {
    const parent = path.dirname(targetDir.fsPath);
    const name = path.basename(targetDir.fsPath);
    const args = [
      '--yes',
      '@react-native-community/cli@latest',
      'init',
      name,
      '--directory',
      name,
      '--skip-install'
    ];
    const result = await runCommand('npx', args, { cwd: parent, timeout: 180000 });
    if (result.code !== 0) {
      throw new Error(`RN CLI failed: ${result.stderr || result.stdout}`);
    }
    const info = await this.detectProject(targetDir);
    if (!info) throw new Error('RN project created but not detected.');
    return info;
  }

  async listDevices(): Promise<{ id: string; name: string; type: string }[]> {
    // Prefer adb for Android; metro doesn't list devices itself
    const result = await runCommand('adb', ['devices', '-l'], { timeout: 10000 });
    const devices: { id: string; name: string; type: string }[] = [];
    if (result.code === 0) {
      for (const line of (result.stdout || '').split('\n').slice(1)) {
        const t = line.trim();
        if (!t || !t.includes('device')) continue;
        const id = t.split(/\s+/)[0];
        devices.push({
          id,
          name: id.startsWith('emulator-') ? `Emulator ${id}` : id,
          type: id.startsWith('emulator-') ? 'emulator' : 'device'
        });
      }
    }
    return devices;
  }

  async build(project: ProjectInfo, options: BuildOptions): Promise<void> {
    // RN Android uses Gradle; iOS uses xcodebuild
    const platform = options.target === 'ios' ? 'ios' : 'android';
    if (platform === 'android') {
      const isWindows = process.platform === 'win32';
      const gradlew = path.join(
        project.rootPath,
        'android',
        isWindows ? 'gradlew.bat' : 'gradlew'
      );
      const task = options.configuration === 'release' ? 'assembleRelease' : 'assembleDebug';
      const cmd = fs.existsSync(gradlew) ? gradlew : 'gradle';
      const cwd = path.join(project.rootPath, 'android');
      const result = await runCommand(cmd, [task], { cwd, timeout: 600000 });
      if (result.code !== 0) throw new Error(result.stderr || result.stdout);
    } else {
      if (process.platform !== 'darwin') {
        throw new Error('iOS builds require macOS and Xcode.');
      }
      const result = await runCommand(
        'xcodebuild',
        ['-workspace', 'ios/*.xcworkspace', '-scheme', path.basename(project.rootPath), '-configuration', options.configuration === 'release' ? 'Release' : 'Debug'],
        { cwd: project.rootPath, timeout: 600000 }
      );
      if (result.code !== 0) throw new Error(result.stderr || result.stdout);
    }
  }

  async getDebugConfiguration(
    project: ProjectInfo,
    _deviceId?: string
  ): Promise<vscode.DebugConfiguration | undefined> {
    return {
      name: 'Mobiqon: React Native',
      type: 'reactnative',
      request: 'launch',
      cwd: project.rootPath,
      platform: 'android'
    };
  }

  async startMetro(projectPath: string): Promise<void> {
    // Fire-and-forget style guidance — actual long-running process should use a terminal
    this.logger.info('Start Metro via: npx react-native start');
    await vscode.window.createTerminal({
      name: 'Metro',
      cwd: projectPath
    }).sendText('npx react-native start');
  }

  async runAndroid(projectPath: string): Promise<void> {
    const term = vscode.window.createTerminal({ name: 'RN Android', cwd: projectPath });
    term.show();
    term.sendText('npx react-native run-android');
  }

  async runIos(projectPath: string): Promise<void> {
    if (process.platform !== 'darwin') {
      throw new Error('iOS requires macOS.');
    }
    const term = vscode.window.createTerminal({ name: 'RN iOS', cwd: projectPath });
    term.show();
    term.sendText('npx react-native run-ios');
  }
}
