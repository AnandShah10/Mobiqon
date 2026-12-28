export type FrameworkId =
  | 'android'
  | 'flutter'
  | 'react-native'
  | 'expo'
  | 'maui'
  | 'ios'
  | 'ionic'
  | 'capacitor'
  | 'unknown';

export type PlatformId = 'android' | 'ios' | 'web' | 'windows' | 'macos' | 'linux';

export interface DetectedProject {
  name: string;
  rootPath: string;
  framework: FrameworkId;
  frameworks: FrameworkId[]; // multi-framework monorepos
  platforms: PlatformId[];
  packageId?: string;
  version?: string;
  hasGradle?: boolean;
  hasPodfile?: boolean;
  hasPubspec?: boolean;
  hasPackageJson?: boolean;
  confidence: 'high' | 'medium' | 'low';
  markers: string[]; // files/folders that led to detection
}

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  framework: FrameworkId;
  category: string;
  platforms: PlatformId[];
  minOsHint?: string;
}

export interface CreateProjectRequest {
  name: string;
  packageId: string;
  framework: FrameworkId;
  templateId: string;
  targetPlatforms: PlatformId[];
  minOsVersion?: string;
  directory: string;
  useTypeScript?: boolean;
  stateManagement?: string;
  uiToolkit?: string;
  extraOptions?: Record<string, string>;
}

export interface CreateProjectResult {
  success: boolean;
  projectPath?: string;
  message: string;
  log?: string[];
  usedOfficialCli: boolean;
}
