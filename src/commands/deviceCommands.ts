import * as vscode from 'vscode';
import { DeviceManager } from '../devices/DeviceManager';
import { DevicesTreeProvider } from '../devices/DevicesTreeProvider';
import { BuildManager } from '../build/BuildManager';
import { Logger } from '../utilities/Logger';

export function registerDeviceCommands(
  context: vscode.ExtensionContext,
  deviceManager: DeviceManager,
  devicesTree: DevicesTreeProvider,
  buildManager: BuildManager
): void {
  const logger = Logger.getInstance();

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.devices.refresh', async () => {
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: 'Mobiqon: Scanning devices…',
          cancellable: false
        },
        async () => {
          await devicesTree.reload();
        }
      );
      const n = deviceManager.getDevices().length;
      const a = deviceManager.getAvds().length;
      vscode.window.showInformationMessage(`Devices: ${n} connected, ${a} AVD(s).`);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.devices.startAvd', async () => {
      let avds = deviceManager.getAvds();
      if (avds.length === 0) {
        avds = await deviceManager.listAvds();
      }
      if (avds.length === 0) {
        vscode.window.showWarningMessage(
          'No Android Virtual Devices found. Create one in Android Studio (Device Manager).'
        );
        return;
      }
      const pick = await vscode.window.showQuickPick(
        avds.map(a => ({ label: a.name, avd: a })),
        { placeHolder: 'Select AVD to start' }
      );
      if (!pick) return;
      try {
        await deviceManager.startAvd(pick.avd.name);
        vscode.window.showInformationMessage(`Starting emulator: ${pick.avd.name}`);
        // Refresh after a short delay so the emulator can appear
        setTimeout(() => devicesTree.reload(), 8000);
      } catch (e: any) {
        logger.error('Failed to start AVD', e);
        vscode.window.showErrorMessage(e.message || String(e));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.devices.startAvdByName', async (name: string) => {
      if (!name) return;
      try {
        await deviceManager.startAvd(name);
        vscode.window.showInformationMessage(`Starting emulator: ${name}`);
        setTimeout(() => devicesTree.reload(), 8000);
      } catch (e: any) {
        vscode.window.showErrorMessage(e.message || String(e));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.devices.bootSimulator', async () => {
      if (process.platform !== 'darwin') {
        vscode.window.showWarningMessage('iOS Simulator requires macOS.');
        return;
      }
      await deviceManager.refresh();
      const sims = deviceManager.getDevices().filter(d => d.kind === 'simulator');
      if (sims.length === 0) {
        vscode.window.showInformationMessage('No iOS simulators found.');
        return;
      }
      const pick = await vscode.window.showQuickPick(
        sims.map(s => ({
          label: s.name,
          description: s.state,
          id: s.id
        })),
        { placeHolder: 'Boot iOS Simulator' }
      );
      if (!pick) return;
      try {
        await deviceManager.bootIosSimulator(pick.id);
        vscode.window.showInformationMessage(`Booting ${pick.label}…`);
        setTimeout(() => devicesTree.reload(), 3000);
      } catch (e: any) {
        vscode.window.showErrorMessage(e.message || String(e));
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.devices.shutdownSimulator', async () => {
      if (process.platform !== 'darwin') return;
      await deviceManager.refresh();
      const booted = deviceManager
        .getDevices()
        .filter(d => d.kind === 'simulator' && d.state === 'online');
      if (booted.length === 0) {
        vscode.window.showInformationMessage('No booted simulators.');
        return;
      }
      const pick = await vscode.window.showQuickPick(
        booted.map(s => ({ label: s.name, id: s.id })),
        { placeHolder: 'Shutdown simulator' }
      );
      if (!pick) return;
      await deviceManager.shutdownIosSimulator(pick.id);
      vscode.window.showInformationMessage(`Shutting down ${pick.label}`);
      setTimeout(() => devicesTree.reload(), 2000);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.build.interactive', async () => {
      await buildManager.runInteractiveBuild();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.build.history', async () => {
      await buildManager.showHistory();
    })
  );
}
