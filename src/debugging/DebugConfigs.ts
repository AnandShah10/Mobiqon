import * as vscode from 'vscode';
import * as path from 'path';
import { FrameworkId } from '../project/types';

/**
 * Builds recommended launch.json snippets for mobile frameworks.
 * Actual debugging depends on installed VS Code extensions (Dart, RN Tools, etc.).
 */
export function recommendDebugConfig(
  framework: FrameworkId,
  projectRoot: string,
  projectName: string
): vscode.DebugConfiguration | undefined {
  switch (framework) {
    case 'flutter':
      return {
        name: 'Mobiqon: Flutter',
        request: 'launch',
        type: 'dart',
        program: path.join(projectRoot, 'lib', 'main.dart'),
        cwd: projectRoot
      };
    case 'react-native':
    case 'expo':
      return {
        name: 'Mobiqon: React Native',
        request: 'launch',
        type: 'reactnative',
        cwd: projectRoot,
        platform: 'android'
      };
    case 'maui':
      return {
        name: 'Mobiqon: MAUI',
        request: 'launch',
        type: 'coreclr',
        cwd: projectRoot,
        program: 'dll'
      };
    case 'android':
      return {
        name: 'Mobiqon: Android',
        request: 'launch',
        type: 'android',
        appSrcRoot: path.join(projectRoot, 'app', 'src', 'main'),
        cwd: projectRoot
      };
    case 'ios':
      if (process.platform !== 'darwin') return undefined;
      return {
        name: 'Mobiqon: iOS LLDB',
        request: 'launch',
        type: 'lldb',
        cwd: projectRoot
      };
    default:
      return undefined;
  }
}

export async function writeLaunchSnippet(
  folder: vscode.WorkspaceFolder,
  config: vscode.DebugConfiguration
): Promise<void> {
  const launchPath = path.join(folder.uri.fsPath, '.vscode', 'launch.json');
  // Only document — do not overwrite user launch.json automatically without consent
  const content = JSON.stringify(
    {
      version: '0.2.0',
      configurations: [config]
    },
    null,
    2
  );
  const doc = await vscode.workspace.openTextDocument({
    content: `// Suggested launch configuration for ${config.name}\n// Copy into .vscode/launch.json after review\n\n${content}`,
    language: 'jsonc'
  });
  await vscode.window.showTextDocument(doc, { preview: true });
}
