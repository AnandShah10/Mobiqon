import * as vscode from 'vscode';
import { EnvironmentDetector } from '../diagnostics/EnvironmentDetector';
import { EnvironmentTreeProvider } from '../diagnostics/EnvironmentTreeProvider';
import { ConfigurationManager } from '../configuration/ConfigurationManager';
import { Logger } from '../utilities/Logger';
import { DashboardPanel } from '../webview/DashboardPanel';
import { ProjectsTreeProvider } from '../project/ProjectsTreeProvider';
import { ProjectWizard } from '../project/ProjectWizard';

export interface CommandContext {
  environmentDetector: EnvironmentDetector;
  environmentTreeProvider: EnvironmentTreeProvider;
  configManager: ConfigurationManager;
  projectsTreeProvider: ProjectsTreeProvider;
  projectWizard: ProjectWizard;
}

export function registerCommands(
  context: vscode.ExtensionContext,
  deps: CommandContext
): void {
  const logger = Logger.getInstance();

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.openDashboard', () => {
      DashboardPanel.createOrShow(context.extensionUri, deps.environmentDetector);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.createProject', async () => {
      await deps.projectWizard.run();
      await deps.projectsTreeProvider.load();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.openProject', async () => {
      const uris = await vscode.window.showOpenDialog({
        canSelectFolders: true,
        canSelectFiles: false,
        canSelectMany: false,
        openLabel: 'Open Mobile Project',
        title: 'Select project folder'
      });
      if (uris && uris[0]) {
        await vscode.commands.executeCommand('vscode.openFolder', uris[0], false);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.refreshEnvironment', async () => {
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: 'Mobiqon: Detecting development environment…',
          cancellable: false
        },
        async () => {
          await deps.environmentDetector.detectAll();
          deps.environmentTreeProvider.refresh();
          logger.info('Environment refreshed via command.');
        }
      );
      vscode.window.showInformationMessage('Mobiqon environment detection completed.');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.refreshProjects', async () => {
      await deps.projectsTreeProvider.load();
      vscode.window.showInformationMessage('Mobiqon project list refreshed.');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.showEnvironmentReport', async () => {
      const report = deps.environmentDetector.getReport();
      if (report.length === 0) {
        await deps.environmentDetector.detectAll();
      }

      const lines = deps.environmentDetector.getReport().map(t => {
        const ver = t.version ? ` (${t.version})` : '';
        const p = t.path ? `  → ${t.path}` : '';
        const msg = t.message ? `  // ${t.message}` : '';
        return `${t.status.toUpperCase().padEnd(14)} ${t.name}${ver}${p}${msg}`;
      });

      const doc = await vscode.workspace.openTextDocument({
        content: [
          'Mobiqon Environment Report',
          `Generated: ${new Date().toISOString()}`,
          `Platform: ${process.platform} ${process.arch}`,
          '',
          ...lines,
          '',
          'Legend: installed | missing | outdated | misconfigured | unsupported',
          'Install links appear in the Environment view tooltips when a tool is missing.'
        ].join('\n'),
        language: 'plaintext'
      });
      await vscode.window.showTextDocument(doc, { preview: true });
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.openSettings', () => {
      vscode.commands.executeCommand('workbench.action.openSettings', 'mobiqon');
    })
  );
}
