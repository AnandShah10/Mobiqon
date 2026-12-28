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

export class MauiAdapter implements IFrameworkAdapter {
  readonly id = 'maui';
  readonly displayName = '.NET MAUI';
  readonly supportedPlatforms = ['android', 'ios', 'windows', 'macos'];
  private readonly logger = Logger.getInstance();

  async detectProject(folder: vscode.Uri): Promise<ProjectInfo | undefined> {
    const root = folder.fsPath;
    let csproj: string | undefined;
    try {
      csproj = fs.readdirSync(root).find(f => f.endsWith('.csproj'));
    } catch {
      return undefined;
    }
    if (!csproj) return undefined;

    try {
      const content = fs.readFileSync(path.join(root, csproj), 'utf8');
      if (!content.includes('Microsoft.Maui') && !content.includes('UseMaui')) {
        return undefined;
      }
      const titleMatch = content.match(/<ApplicationTitle>([^<]+)<\/ApplicationTitle>/);
      const idMatch = content.match(/<ApplicationId>([^<]+)<\/ApplicationId>/);
      return {
        name: titleMatch?.[1] || path.basename(root),
        rootPath: root,
        framework: this.id,
        platforms: ['android', 'ios'],
        version: idMatch?.[1]
      };
    } catch {
      return undefined;
    }
  }

  async createProject(targetDir: vscode.Uri, options: CreateProjectOptions): Promise<ProjectInfo> {
    const parent = path.dirname(targetDir.fsPath);
    const name = path.basename(targetDir.fsPath);
    const result = await runCommand('dotnet', ['new', 'maui', '-n', name, '-o', name], {
      cwd: parent,
      timeout: 120000
    });
    if (result.code !== 0) throw new Error(result.stderr || result.stdout);
    const info = await this.detectProject(targetDir);
    if (!info) throw new Error('MAUI project created but not detected.');
    return info;
  }

  async listDevices(): Promise<{ id: string; name: string; type: string }[]> {
    const result = await runCommand('dotnet', ['build', '-t:ListAndroidDevices'], { timeout: 30000 });
    // Best-effort; many environments won't have workloads
    if (result.code !== 0) return [];
    return [];
  }

  async build(project: ProjectInfo, options: BuildOptions): Promise<void> {
    const tfm =
      options.target === 'ios'
        ? 'net8.0-ios'
        : options.target === 'windows'
          ? 'net8.0-windows10.0.19041.0'
          : 'net8.0-android';
    const config = options.configuration === 'release' ? 'Release' : 'Debug';
    const args = ['build', '-f', tfm, '-c', config];
    if (options.extraArgs) args.push(...options.extraArgs);
    this.logger.info(`MAUI build: dotnet ${args.join(' ')}`);
    const result = await runCommand('dotnet', args, {
      cwd: project.rootPath,
      timeout: 600000
    });
    if (result.code !== 0) throw new Error(result.stderr || result.stdout);
  }

  async getDebugConfiguration(
    project: ProjectInfo,
    _deviceId?: string
  ): Promise<vscode.DebugConfiguration | undefined> {
    return {
      name: 'Mobiqon: .NET MAUI',
      type: 'coreclr',
      request: 'launch',
      preLaunchTask: 'maui: Build',
      program: 'dll',
      cwd: project.rootPath
    };
  }
}
