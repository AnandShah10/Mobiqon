import * as vscode from 'vscode';

/**
 * Common interface every framework adapter must implement.
 * Keeps the core extension decoupled from specific toolchains.
 */
export interface ProjectInfo {
  name: string;
  rootPath: string;
  framework: string;
  platforms: string[];
  version?: string;
}

export interface CreateProjectOptions {
  name: string;
  packageId: string;
  template: string;
  targetPlatforms: string[];
  minOsVersion?: string;
  additionalOptions?: Record<string, unknown>;
}

export interface BuildOptions {
  configuration: 'debug' | 'release';
  target?: string;
  extraArgs?: string[];
}

export interface IFrameworkAdapter {
  readonly id: string;
  readonly displayName: string;
  readonly supportedPlatforms: string[];

  /** Return true if the given folder looks like a project of this framework. */
  detectProject(folder: vscode.Uri): Promise<ProjectInfo | undefined>;

  /** Create a new project using the official CLI / template. */
  createProject(targetDir: vscode.Uri, options: CreateProjectOptions): Promise<ProjectInfo>;

  /** Optional: return available devices for this framework. */
  listDevices?(): Promise<{ id: string; name: string; type: string }[]>;

  /** Optional: start a build. */
  build?(project: ProjectInfo, options: BuildOptions): Promise<void>;

  /** Optional: start debugging session (returns debug configuration). */
  getDebugConfiguration?(project: ProjectInfo, deviceId?: string): Promise<vscode.DebugConfiguration | undefined>;
}
