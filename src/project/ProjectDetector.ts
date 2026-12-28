import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { DetectedProject, FrameworkId, PlatformId } from './types';
import { Logger } from '../utilities/Logger';

/**
 * Scans a folder (or workspace folders) and returns detected mobile projects.
 * Uses high-confidence markers first, then falls back to medium/low signals.
 */
export class ProjectDetector {
  private readonly logger = Logger.getInstance();

  async detectInWorkspace(): Promise<DetectedProject[]> {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) {
      return [];
    }
    const results: DetectedProject[] = [];
    for (const folder of folders) {
      const found = await this.detectInFolder(folder.uri.fsPath);
      results.push(...found);
    }
    return results;
  }

  async detectInFolder(rootPath: string): Promise<DetectedProject[]> {
    if (!fs.existsSync(rootPath) || !fs.statSync(rootPath).isDirectory()) {
      return [];
    }

    const projects: DetectedProject[] = [];

    // Root-level detection
    const rootProject = this.analyzeFolder(rootPath);
    if (rootProject) {
      projects.push(rootProject);
    }

    // Shallow scan of immediate children (common monorepo / multi-app layouts)
    try {
      const entries = fs.readdirSync(rootPath, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'build') continue;
        const childPath = path.join(rootPath, entry.name);
        const child = this.analyzeFolder(childPath);
        if (child && child.confidence !== 'low') {
          projects.push(child);
        }
      }
    } catch (err) {
      this.logger.debug(`Could not scan children of ${rootPath}: ${err}`);
    }

    return projects;
  }

  private analyzeFolder(folderPath: string): DetectedProject | undefined {
    const markers: string[] = [];
    const frameworks: FrameworkId[] = [];
    const platforms: PlatformId[] = [];
    let confidence: DetectedProject['confidence'] = 'low';
    let packageId: string | undefined;
    let version: string | undefined;
    let hasGradle = false;
    let hasPodfile = false;
    let hasPubspec = false;
    let hasPackageJson = false;

    const exists = (rel: string) => fs.existsSync(path.join(folderPath, rel));
    const readJson = (rel: string): any | undefined => {
      try {
        return JSON.parse(fs.readFileSync(path.join(folderPath, rel), 'utf8'));
      } catch {
        return undefined;
      }
    };

    // --- Flutter ---
    if (exists('pubspec.yaml')) {
      hasPubspec = true;
      markers.push('pubspec.yaml');
      frameworks.push('flutter');
      platforms.push('android', 'ios');
      confidence = 'high';
      try {
        const yaml = fs.readFileSync(path.join(folderPath, 'pubspec.yaml'), 'utf8');
        const nameMatch = yaml.match(/^name:\s*(.+)$/m);
        const versionMatch = yaml.match(/^version:\s*(.+)$/m);
        if (nameMatch) packageId = nameMatch[1].trim();
        if (versionMatch) version = versionMatch[1].trim();
      } catch { /* ignore */ }
      if (exists('android')) markers.push('android/');
      if (exists('ios')) markers.push('ios/');
    }

    // --- React Native / Expo ---
    if (exists('package.json')) {
      hasPackageJson = true;
      markers.push('package.json');
      const pkg = readJson('package.json');
      if (pkg) {
        const deps = { ...pkg.dependencies, ...pkg.devDependencies };
        if (deps?.['react-native'] || deps?.['@react-native-community/cli']) {
          frameworks.push('react-native');
          platforms.push('android', 'ios');
          confidence = confidence === 'high' ? 'high' : 'high';
          markers.push('react-native');
        }
        if (deps?.expo || deps?.['expo-cli'] || exists('app.json') || exists('app.config.js') || exists('app.config.ts')) {
          frameworks.push('expo');
          if (!frameworks.includes('react-native')) frameworks.push('react-native');
          platforms.push('android', 'ios', 'web');
          confidence = 'high';
          markers.push('expo');
        }
        if (pkg.name) packageId = packageId || pkg.name;
        if (pkg.version) version = version || pkg.version;
      }
    }

    // --- Android (Gradle) ---
    if (exists('settings.gradle') || exists('settings.gradle.kts') || exists('build.gradle') || exists('build.gradle.kts')) {
      hasGradle = true;
      markers.push('gradle');
      if (!frameworks.includes('flutter') && !frameworks.includes('react-native') && !frameworks.includes('expo')) {
        frameworks.push('android');
        platforms.push('android');
        confidence = confidence === 'high' ? 'high' : 'high';
      }
      // Try to read applicationId
      const gradleFiles = ['app/build.gradle', 'app/build.gradle.kts', 'build.gradle', 'build.gradle.kts'];
      for (const gf of gradleFiles) {
        if (exists(gf)) {
          try {
            const content = fs.readFileSync(path.join(folderPath, gf), 'utf8');
            const idMatch = content.match(/applicationId\s*[=:]\s*["']([^"']+)["']/);
            if (idMatch) {
              packageId = packageId || idMatch[1];
              break;
            }
          } catch { /* ignore */ }
        }
      }
    }

    // --- iOS / Xcode ---
    if (exists('Podfile')) {
      hasPodfile = true;
      markers.push('Podfile');
    }
    const xcodeproj = this.findFirst(folderPath, ['.xcodeproj', '.xcworkspace']);
    if (xcodeproj) {
      markers.push(xcodeproj);
      if (!frameworks.includes('flutter') && !frameworks.includes('react-native') && !frameworks.includes('expo')) {
        frameworks.push('ios');
        platforms.push('ios');
        confidence = confidence === 'high' ? 'high' : 'high';
      }
    }

    // --- .NET MAUI ---
    const csproj = this.findCsproj(folderPath);
    if (csproj) {
      try {
        const content = fs.readFileSync(path.join(folderPath, csproj), 'utf8');
        if (content.includes('Microsoft.Maui') || content.includes('UseMaui')) {
          frameworks.push('maui');
          platforms.push('android', 'ios');
          confidence = 'high';
          markers.push(csproj);
        }
      } catch { /* ignore */ }
    }

    // --- Ionic / Capacitor ---
    if (exists('capacitor.config.ts') || exists('capacitor.config.json') || exists('capacitor.config.js')) {
      frameworks.push('capacitor');
      if (!frameworks.includes('ionic')) {
        // ionic often coexists
      }
      platforms.push('android', 'ios', 'web');
      confidence = confidence === 'high' ? 'high' : 'medium';
      markers.push('capacitor.config');
    }
    if (exists('ionic.config.json')) {
      frameworks.push('ionic');
      platforms.push('android', 'ios', 'web');
      confidence = confidence === 'high' ? 'high' : 'medium';
      markers.push('ionic.config.json');
    }

    if (frameworks.length === 0) {
      return undefined;
    }

    // Deduplicate
    const uniqueFrameworks = [...new Set(frameworks)];
    const uniquePlatforms = [...new Set(platforms)];
    const primary = uniqueFrameworks[0];

    const name = path.basename(folderPath);

    return {
      name,
      rootPath: folderPath,
      framework: primary,
      frameworks: uniqueFrameworks,
      platforms: uniquePlatforms,
      packageId,
      version,
      hasGradle,
      hasPodfile,
      hasPubspec,
      hasPackageJson,
      confidence,
      markers
    };
  }

  private findFirst(dir: string, suffixes: string[]): string | undefined {
    try {
      const entries = fs.readdirSync(dir);
      for (const e of entries) {
        for (const s of suffixes) {
          if (e.endsWith(s)) return e;
        }
      }
    } catch { /* ignore */ }
    return undefined;
  }

  private findCsproj(dir: string): string | undefined {
    try {
      const entries = fs.readdirSync(dir);
      return entries.find(e => e.endsWith('.csproj'));
    } catch {
      return undefined;
    }
  }
}
