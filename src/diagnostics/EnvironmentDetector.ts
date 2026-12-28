import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { ConfigurationManager } from '../configuration/ConfigurationManager';
import { Logger } from '../utilities/Logger';

const execFileAsync = promisify(execFile);

export type ToolStatus = 'installed' | 'missing' | 'outdated' | 'misconfigured' | 'unsupported';

export interface DetectedTool {
  id: string;
  name: string;
  status: ToolStatus;
  version?: string;
  path?: string;
  message?: string;
  installUrl?: string;
  platformRestricted?: boolean;
}

export class EnvironmentDetector {
  private readonly logger = Logger.getInstance();
  private report: DetectedTool[] = [];
  private readonly isMac = process.platform === 'darwin';
  private readonly isWindows = process.platform === 'win32';
  private readonly isLinux = process.platform === 'linux';

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly config: ConfigurationManager
  ) {}

  getReport(): DetectedTool[] {
    return [...this.report];
  }

  async detectAll(): Promise<DetectedTool[]> {
    this.logger.info('Starting environment detection…');
    const results: DetectedTool[] = [];

    // Core tools
    results.push(await this.detectCommand('node', 'Node.js', 'https://nodejs.org'));
    results.push(await this.detectCommand('npm', 'npm', 'https://nodejs.org'));
    results.push(await this.detectOptionalCommand('pnpm', 'pnpm', 'https://pnpm.io'));
    results.push(await this.detectOptionalCommand('yarn', 'Yarn', 'https://yarnpkg.com'));
    results.push(await this.detectCommand('git', 'Git', 'https://git-scm.com'));

    // Java / Android
    results.push(await this.detectJava());
    results.push(await this.detectAndroidSdk());
    results.push(await this.detectCommand('adb', 'Android Debug Bridge (adb)', 'https://developer.android.com/studio'));
    results.push(await this.detectOptionalCommand('gradle', 'Gradle', 'https://gradle.org'));

    // Flutter / Dart
    results.push(await this.detectFlutter());
    results.push(await this.detectCommand('dart', 'Dart SDK', 'https://dart.dev'));

    // .NET
    results.push(await this.detectCommand('dotnet', '.NET SDK', 'https://dotnet.microsoft.com'));

    // iOS / macOS only
    if (this.isMac) {
      results.push(await this.detectCommand('xcodebuild', 'Xcode', 'https://developer.apple.com/xcode/'));
      results.push(await this.detectOptionalCommand('pod', 'CocoaPods', 'https://cocoapods.org'));
      results.push(await this.detectOptionalCommand('swift', 'Swift', 'https://swift.org'));
    } else {
      results.push({
        id: 'xcode',
        name: 'Xcode / iOS tooling',
        status: 'unsupported',
        message: 'Native iOS development requires macOS and Xcode.',
        platformRestricted: true,
        installUrl: 'https://developer.apple.com/xcode/'
      });
    }

    // Others
    results.push(await this.detectOptionalCommand('python3', 'Python 3', 'https://www.python.org'));
    results.push(await this.detectOptionalCommand('docker', 'Docker', 'https://www.docker.com'));
    results.push(await this.detectOptionalCommand('unity', 'Unity', 'https://unity.com'));
    results.push(await this.detectOptionalCommand('godot', 'Godot', 'https://godotengine.org'));

    this.report = results;
    this.logger.info(`Environment detection finished. ${results.filter(r => r.status === 'installed').length} tools found.`);
    return results;
  }

  private async detectCommand(
    command: string,
    displayName: string,
    installUrl: string,
    versionArgs: string[] = ['--version']
  ): Promise<DetectedTool> {
    try {
      const { stdout, stderr } = await execFileAsync(command, versionArgs, {
        timeout: 8000,
        windowsHide: true
      });
      const output = (stdout || stderr || '').trim();
      const version = this.extractVersion(output);
      return {
        id: command,
        name: displayName,
        status: 'installed',
        version,
        path: command
      };
    } catch {
      return {
        id: command,
        name: displayName,
        status: 'missing',
        installUrl,
        message: `${displayName} not found on PATH.`
      };
    }
  }

  private async detectOptionalCommand(
    command: string,
    displayName: string,
    installUrl: string
  ): Promise<DetectedTool> {
    return this.detectCommand(command, displayName, installUrl);
  }

  private async detectJava(): Promise<DetectedTool> {
    const custom = this.config.getJavaHome();
    if (custom) {
      const javaBin = path.join(custom, 'bin', this.isWindows ? 'java.exe' : 'java');
      if (fs.existsSync(javaBin)) {
        try {
          const { stdout } = await execFileAsync(javaBin, ['-version'], { timeout: 5000 });
          return {
            id: 'java',
            name: 'Java JDK',
            status: 'installed',
            version: this.extractVersion(stdout),
            path: custom
          };
        } catch {
          return {
            id: 'java',
            name: 'Java JDK',
            status: 'misconfigured',
            path: custom,
            message: 'JAVA_HOME is set but java executable failed.'
          };
        }
      }
    }

    // Fall back to PATH
    try {
      const { stderr } = await execFileAsync('java', ['-version'], { timeout: 5000 });
      // java -version writes to stderr
      return {
        id: 'java',
        name: 'Java JDK',
        status: 'installed',
        version: this.extractVersion(stderr),
        path: process.env.JAVA_HOME
      };
    } catch {
      return {
        id: 'java',
        name: 'Java JDK',
        status: 'missing',
        installUrl: 'https://adoptium.net',
        message: 'Java not found. Required for Android builds.'
      };
    }
  }

  private async detectAndroidSdk(): Promise<DetectedTool> {
    const custom = this.config.getAndroidSdkPath();
    const candidates: string[] = [];

    if (custom) candidates.push(custom);
    if (process.env.ANDROID_HOME) candidates.push(process.env.ANDROID_HOME);
    if (process.env.ANDROID_SDK_ROOT) candidates.push(process.env.ANDROID_SDK_ROOT);

    // Common locations
    if (this.isWindows) {
      const localAppData = process.env.LOCALAPPDATA || '';
      candidates.push(path.join(localAppData, 'Android', 'Sdk'));
    } else if (this.isMac) {
      candidates.push(path.join(process.env.HOME || '', 'Library', 'Android', 'sdk'));
    } else {
      candidates.push(path.join(process.env.HOME || '', 'Android', 'Sdk'));
    }

    for (const candidate of candidates) {
      if (candidate && fs.existsSync(candidate)) {
        const platformTools = path.join(candidate, 'platform-tools');
        const hasPlatformTools = fs.existsSync(platformTools);
        return {
          id: 'android-sdk',
          name: 'Android SDK',
          status: hasPlatformTools ? 'installed' : 'misconfigured',
          path: candidate,
          message: hasPlatformTools ? undefined : 'SDK folder found but platform-tools missing.'
        };
      }
    }

    return {
      id: 'android-sdk',
      name: 'Android SDK',
      status: 'missing',
      installUrl: 'https://developer.android.com/studio',
      message: 'Android SDK not found. Install Android Studio or set mobiqon.androidSdkPath.'
    };
  }

  private async detectFlutter(): Promise<DetectedTool> {
    const custom = this.config.getFlutterSdkPath();
    if (custom) {
      const flutterBin = path.join(custom, 'bin', this.isWindows ? 'flutter.bat' : 'flutter');
      if (fs.existsSync(flutterBin)) {
        try {
          const { stdout } = await execFileAsync(flutterBin, ['--version'], { timeout: 10000 });
          return {
            id: 'flutter',
            name: 'Flutter SDK',
            status: 'installed',
            version: this.extractVersion(stdout),
            path: custom
          };
        } catch {
          return {
            id: 'flutter',
            name: 'Flutter SDK',
            status: 'misconfigured',
            path: custom
          };
        }
      }
    }

    return this.detectCommand('flutter', 'Flutter SDK', 'https://docs.flutter.dev/get-started/install');
  }

  private extractVersion(output: string): string | undefined {
    // Common patterns: 1.2.3, v1.2.3, version 1.2.3, etc.
    const match = output.match(/v?(\d+\.\d+\.\d+(?:[-+][\w.]+)?)/i);
    return match ? match[1] : undefined;
  }
}
