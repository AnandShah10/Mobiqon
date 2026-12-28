import * as vscode from 'vscode';
import * as path from 'path';
import { FrameworkRegistry } from '../frameworks/FrameworkRegistry';
import { ProjectDetector } from '../project/ProjectDetector';
import { DetectedProject } from '../project/types';
import { Logger } from '../utilities/Logger';
import { FlutterAdapter } from '../frameworks/flutter/FlutterAdapter';
import { AndroidAdapter } from '../frameworks/android/AndroidAdapter';
import { ReactNativeAdapter } from '../frameworks/reactnative/ReactNativeAdapter';
import { ExpoAdapter } from '../frameworks/expo/ExpoAdapter';
import { IosAdapter } from '../frameworks/ios/IosAdapter';

/**
 * Framework-specific commands: run, build, devices, doctor, etc.
 */
export function registerFrameworkCommands(
  context: vscode.ExtensionContext,
  projectDetector: ProjectDetector
): void {
  const registry = FrameworkRegistry.getInstance();
  const logger = Logger.getInstance();

  async function resolveActiveProject(): Promise<DetectedProject | undefined> {
    const projects = await projectDetector.detectInWorkspace();
    if (projects.length === 0) {
      vscode.window.showWarningMessage('No mobile project detected in the workspace.');
      return undefined;
    }
    if (projects.length === 1) return projects[0];
    const pick = await vscode.window.showQuickPick(
      projects.map(p => ({
        label: p.name,
        description: p.framework,
        detail: p.rootPath,
        project: p
      })),
      { placeHolder: 'Select project' }
    );
    return pick?.project;
  }

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.flutter.pubGet', async () => {
      const project = await resolveActiveProject();
      if (!project || project.framework !== 'flutter') {
        vscode.window.showWarningMessage('Open a Flutter project first.');
        return;
      }
      const adapter = registry.get('flutter') as FlutterAdapter;
      await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: 'flutter pub get…' },
        async () => {
          try {
            await adapter.pubGet(project.rootPath);
            vscode.window.showInformationMessage('flutter pub get completed.');
          } catch (e: any) {
            vscode.window.showErrorMessage(e.message || String(e));
          }
        }
      );
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.flutter.doctor', async () => {
      const adapter = registry.get('flutter') as FlutterAdapter;
      await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: 'flutter doctor…' },
        async () => {
          try {
            const out = await adapter.doctor();
            const doc = await vscode.workspace.openTextDocument({
              content: out,
              language: 'plaintext'
            });
            await vscode.window.showTextDocument(doc, { preview: true });
          } catch (e: any) {
            vscode.window.showErrorMessage(e.message || String(e));
          }
        }
      );
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.flutter.run', async () => {
      const project = await resolveActiveProject();
      if (!project || project.framework !== 'flutter') {
        vscode.window.showWarningMessage('Open a Flutter project first.');
        return;
      }
      const adapter = registry.get('flutter') as FlutterAdapter;
      let deviceId: string | undefined;
      try {
        const devices = await adapter.listDevices();
        if (devices.length > 1) {
          const pick = await vscode.window.showQuickPick(
            devices.map(d => ({ label: d.name, description: d.type, id: d.id })),
            { placeHolder: 'Select device' }
          );
          if (!pick) return;
          deviceId = pick.id;
        } else if (devices.length === 1) {
          deviceId = devices[0].id;
        }
      } catch { /* continue without device */ }

      const term = vscode.window.createTerminal({
        name: 'Flutter Run',
        cwd: project.rootPath
      });
      term.show();
      term.sendText(deviceId ? `flutter run -d ${deviceId}` : 'flutter run');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.build', async () => {
      const project = await resolveActiveProject();
      if (!project) return;

      const adapter = registry.getByFrameworkId(project.framework);
      if (!adapter || !adapter.build) {
        vscode.window.showWarningMessage(`Build not supported for ${project.framework} yet.`);
        return;
      }

      const configPick = await vscode.window.showQuickPick(
        [
          { label: 'Debug', value: 'debug' as const },
          { label: 'Release', value: 'release' as const }
        ],
        { placeHolder: 'Build configuration' }
      );
      if (!configPick) return;

      let target: string | undefined;
      if (project.framework === 'flutter') {
        const t = await vscode.window.showQuickPick(
          [
            { label: 'APK', value: 'apk' },
            { label: 'App Bundle (AAB)', value: 'appbundle' },
            { label: 'iOS', value: 'ios' },
            { label: 'Web', value: 'web' }
          ],
          { placeHolder: 'Target' }
        );
        if (!t) return;
        target = t.value;
      } else if (project.framework === 'android') {
        const t = await vscode.window.showQuickPick(
          [
            { label: 'APK', value: 'apk' },
            { label: 'App Bundle (AAB)', value: 'aab' }
          ],
          { placeHolder: 'Target' }
        );
        if (!t) return;
        target = t.value;
      }

      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: `Building ${project.name} (${configPick.value})…`,
          cancellable: false
        },
        async () => {
          try {
            await adapter.build!(
              {
                name: project.name,
                rootPath: project.rootPath,
                framework: project.framework,
                platforms: project.platforms
              },
              { configuration: configPick.value, target }
            );
            vscode.window.showInformationMessage(`Build succeeded: ${project.name}`);
          } catch (e: any) {
            logger.error('Build failed', e);
            vscode.window.showErrorMessage(`Build failed: ${e.message || e}`);
          }
        }
      );
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.listDevices', async () => {
      const project = await resolveActiveProject();
      const framework = project?.framework || 'android';
      const adapter = registry.getByFrameworkId(framework as any) || registry.get('android');
      if (!adapter?.listDevices) {
        vscode.window.showWarningMessage('Device listing not available.');
        return;
      }
      const devices = await adapter.listDevices();
      if (devices.length === 0) {
        vscode.window.showInformationMessage('No devices found.');
        return;
      }
      const lines = devices.map(d => `${d.type.padEnd(10)} ${d.name} (${d.id})`);
      const doc = await vscode.workspace.openTextDocument({
        content: [`Devices (${framework})`, '', ...lines].join('\n'),
        language: 'plaintext'
      });
      await vscode.window.showTextDocument(doc, { preview: true });
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.android.logcat', async () => {
      const adapter = registry.get('android') as AndroidAdapter;
      const out = await adapter.logcat();
      const doc = await vscode.workspace.openTextDocument({
        content: out || '(empty)',
        language: 'log'
      });
      await vscode.window.showTextDocument(doc, { preview: true });
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.rn.runAndroid', async () => {
      const project = await resolveActiveProject();
      if (!project || (project.framework !== 'react-native' && project.framework !== 'expo')) {
        vscode.window.showWarningMessage('Open a React Native / Expo project first.');
        return;
      }
      if (project.framework === 'expo') {
        const adapter = registry.get('expo') as ExpoAdapter;
        await adapter.start(project.rootPath);
      } else {
        const adapter = registry.get('react-native') as ReactNativeAdapter;
        await adapter.runAndroid(project.rootPath);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.rn.runIos', async () => {
      const project = await resolveActiveProject();
      if (!project || project.framework !== 'react-native') {
        vscode.window.showWarningMessage('Open a React Native project first.');
        return;
      }
      const adapter = registry.get('react-native') as ReactNativeAdapter;
      try {
        await adapter.runIos(project.rootPath);
      } catch (e: any) {
        vscode.window.showErrorMessage(e.message || String(e));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.expo.start', async () => {
      const project = await resolveActiveProject();
      if (!project || project.framework !== 'expo') {
        vscode.window.showWarningMessage('Open an Expo project first.');
        return;
      }
      const adapter = registry.get('expo') as ExpoAdapter;
      await adapter.start(project.rootPath);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.ios.simulators', async () => {
      if (process.platform !== 'darwin') {
        vscode.window.showWarningMessage('iOS Simulator requires macOS.');
        return;
      }
      const adapter = registry.get('ios') as IosAdapter;
      const devices = await adapter.listDevices();
      if (devices.length === 0) {
        vscode.window.showInformationMessage('No simulators found.');
        return;
      }
      const pick = await vscode.window.showQuickPick(
        devices.map(d => ({ label: d.name, description: d.id, id: d.id })),
        { placeHolder: 'Boot simulator' }
      );
      if (!pick) return;
      try {
        await adapter.bootSimulator(pick.id);
        vscode.window.showInformationMessage(`Booting ${pick.label}…`);
      } catch (e: any) {
        vscode.window.showErrorMessage(e.message || String(e));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.startDebug', async () => {
      const project = await resolveActiveProject();
      if (!project) return;
      const adapter = registry.getByFrameworkId(project.framework);
      if (!adapter?.getDebugConfiguration) {
        vscode.window.showWarningMessage(`Debug config not available for ${project.framework}.`);
        return;
      }
      const config = await adapter.getDebugConfiguration({
        name: project.name,
        rootPath: project.rootPath,
        framework: project.framework,
        platforms: project.platforms
      });
      if (!config) {
        vscode.window.showWarningMessage('Could not create debug configuration.');
        return;
      }
      await vscode.debug.startDebugging(undefined, config);
    })
  );
}
