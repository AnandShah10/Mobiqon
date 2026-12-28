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

export class ExpoAdapter implements IFrameworkAdapter {
  readonly id = 'expo';
  readonly displayName = 'Expo';
  readonly supportedPlatforms = ['android', 'ios', 'web'];
  private readonly logger = Logger.getInstance();

  async detectProject(folder: vscode.Uri): Promise<ProjectInfo | undefined> {
    const root = folder.fsPath;
    const pkgPath = path.join(root, 'package.json');
    if (!fs.existsSync(pkgPath)) return undefined;

    let isExpo = false;
    let name = path.basename(root);
    let version: string | undefined;

    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      if (deps?.expo) isExpo = true;
      name = pkg.name || name;
      version = pkg.version;
    } catch {
      return undefined;
    }

    for (const f of ['app.json', 'app.config.js', 'app.config.ts']) {
      if (fs.existsSync(path.join(root, f))) {
        isExpo = true;
        if (f === 'app.json') {
          try {
            const app = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
            if (app.expo?.name) name = app.expo.name;
            if (app.expo?.version) version = app.expo.version;
          } catch { /* ignore */ }
        }
        break;
      }
    }

    if (!isExpo) return undefined;

    return {
      name,
      rootPath: root,
      framework: this.id,
      platforms: ['android', 'ios', 'web'],
      version
    };
  }

  async createProject(targetDir: vscode.Uri, options: CreateProjectOptions): Promise<ProjectInfo> {
    const parent = path.dirname(targetDir.fsPath);
    const name = path.basename(targetDir.fsPath);
    const template = options.template === 'expo-tabs' || options.template === 'tabs' ? 'tabs' : 'blank';
    const result = await runCommand(
      'npx',
      ['--yes', 'create-expo-app@latest', name, '--template', template],
      { cwd: parent, timeout: 180000 }
    );
    if (result.code !== 0) throw new Error(result.stderr || result.stdout);
    const info = await this.detectProject(targetDir);
    if (!info) throw new Error('Expo project created but not detected.');
    return info;
  }

  async listDevices(): Promise<{ id: string; name: string; type: string }[]> {
    // Expo Go / simulators — best effort via adb + note about Expo
    const result = await runCommand('adb', ['devices'], { timeout: 8000 });
    const devices: { id: string; name: string; type: string }[] = [];
    if (result.code === 0) {
      for (const line of (result.stdout || '').split('\n').slice(1)) {
        const t = line.trim();
        if (!t || !t.includes('device')) continue;
        const id = t.split(/\s+/)[0];
        devices.push({ id, name: id, type: id.startsWith('emulator-') ? 'emulator' : 'device' });
      }
    }
    return devices;
  }

  async build(project: ProjectInfo, options: BuildOptions): Promise<void> {
    // EAS Build or expo export — use terminal for interactive auth
    const platform = options.target || 'android';
    this.logger.info(`Expo/EAS build requested for ${platform}. Opening terminal guidance.`);
    const term = vscode.window.createTerminal({ name: 'Expo Build', cwd: project.rootPath });
    term.show();
    if (options.configuration === 'release') {
      term.sendText(`npx eas-cli build --platform ${platform} --profile production`);
    } else {
      term.sendText(`npx expo export --platform ${platform}`);
    }
  }

  async getDebugConfiguration(
    project: ProjectInfo,
    _deviceId?: string
  ): Promise<vscode.DebugConfiguration | undefined> {
    return {
      name: 'Mobiqon: Expo',
      type: 'reactnative',
      request: 'launch',
      cwd: project.rootPath,
      platform: 'android'
    };
  }

  async start(projectPath: string): Promise<void> {
    const term = vscode.window.createTerminal({ name: 'Expo', cwd: projectPath });
    term.show();
    term.sendText('npx expo start');
  }
}
