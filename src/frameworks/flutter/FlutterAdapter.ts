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

export class FlutterAdapter implements IFrameworkAdapter {
  readonly id = 'flutter';
  readonly displayName = 'Flutter';
  readonly supportedPlatforms = ['android', 'ios', 'web', 'windows', 'macos', 'linux'];
  private readonly logger = Logger.getInstance();

  async detectProject(folder: vscode.Uri): Promise<ProjectInfo | undefined> {
    const pubspec = path.join(folder.fsPath, 'pubspec.yaml');
    if (!fs.existsSync(pubspec)) return undefined;

    let name = path.basename(folder.fsPath);
    let version: string | undefined;
    try {
      const content = fs.readFileSync(pubspec, 'utf8');
      const n = content.match(/^name:\s*(.+)$/m);
      const v = content.match(/^version:\s*(.+)$/m);
      if (n) name = n[1].trim();
      if (v) version = v[1].trim();
    } catch { /* ignore */ }

    const platforms: string[] = [];
    if (fs.existsSync(path.join(folder.fsPath, 'android'))) platforms.push('android');
    if (fs.existsSync(path.join(folder.fsPath, 'ios'))) platforms.push('ios');
    if (fs.existsSync(path.join(folder.fsPath, 'web'))) platforms.push('web');
    if (platforms.length === 0) platforms.push('android', 'ios');

    return {
      name,
      rootPath: folder.fsPath,
      framework: this.id,
      platforms,
      version
    };
  }

  async createProject(targetDir: vscode.Uri, options: CreateProjectOptions): Promise<ProjectInfo> {
    const result = await runCommand('flutter', [
      'create',
      '--org', options.packageId.split('.').slice(0, 2).join('.') || 'com.example',
      '--project-name', options.name.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
      targetDir.fsPath
    ], { timeout: 120000 });

    if (result.code !== 0) {
      throw new Error(`flutter create failed: ${result.stderr || result.stdout}`);
    }

    const info = await this.detectProject(targetDir);
    if (!info) throw new Error('Project created but could not be detected.');
    return info;
  }

  async listDevices(): Promise<{ id: string; name: string; type: string }[]> {
    const result = await runCommand('flutter', ['devices', '--machine'], { timeout: 20000 });
    if (result.code !== 0) {
      this.logger.warn(`flutter devices failed: ${result.stderr}`);
      return [];
    }
    try {
      const data = JSON.parse(result.stdout || '[]');
      return (Array.isArray(data) ? data : []).map((d: any) => ({
        id: d.id || d.deviceId || String(d),
        name: d.name || d.id || 'Unknown',
        type: d.category || d.platformType || 'device'
      }));
    } catch {
      // Fallback: parse text output
      const textResult = await runCommand('flutter', ['devices'], { timeout: 15000 });
      const lines = (textResult.stdout || '').split('\n').filter(l => l.includes('•'));
      return lines.map((line, i) => {
        const parts = line.split('•').map(s => s.trim());
        return {
          id: parts[1] || `device-${i}`,
          name: parts[0] || line.trim(),
          type: parts[2] || 'device'
        };
      });
    }
  }

  async build(project: ProjectInfo, options: BuildOptions): Promise<void> {
    const args = ['build'];
    const target = options.target || 'apk';
    if (target === 'apk' || target === 'appbundle' || target === 'ios' || target === 'ipa' || target === 'web') {
      args.push(target);
    } else {
      args.push('apk');
    }
    if (options.configuration === 'debug') {
      // debug is default for some targets; release needs --release
    } else {
      args.push('--release');
    }
    if (options.extraArgs) args.push(...options.extraArgs);

    this.logger.info(`Flutter build: flutter ${args.join(' ')}`);
    const result = await runCommand('flutter', args, {
      cwd: project.rootPath,
      timeout: 600000
    });
    if (result.code !== 0) {
      throw new Error(`Flutter build failed:\n${result.stderr || result.stdout}`);
    }
  }

  async getDebugConfiguration(
    project: ProjectInfo,
    deviceId?: string
  ): Promise<vscode.DebugConfiguration | undefined> {
    // Relies on Dart/Flutter extension for the actual debug adapter
    return {
      name: 'Mobiqon: Flutter',
      type: 'dart',
      request: 'launch',
      program: path.join(project.rootPath, 'lib', 'main.dart'),
      cwd: project.rootPath,
      deviceId: deviceId,
      args: []
    };
  }

  /** Run `flutter pub get` */
  async pubGet(projectPath: string): Promise<string> {
    const result = await runCommand('flutter', ['pub', 'get'], {
      cwd: projectPath,
      timeout: 120000
    });
    if (result.code !== 0) throw new Error(result.stderr || result.stdout);
    return result.stdout;
  }

  /** Run `flutter run` (non-debug) */
  async run(projectPath: string, deviceId?: string): Promise<void> {
    const args = ['run'];
    if (deviceId) args.push('-d', deviceId);
    const result = await runCommand('flutter', args, {
      cwd: projectPath,
      timeout: 300000
    });
    if (result.code !== 0) throw new Error(result.stderr || result.stdout);
  }

  async doctor(): Promise<string> {
    const result = await runCommand('flutter', ['doctor', '-v'], { timeout: 60000 });
    return (result.stdout || '') + (result.stderr || '');
  }
}
