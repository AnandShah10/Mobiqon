import * as vscode from 'vscode';
import { registerCommands } from './commands/registerCommands';
import { EnvironmentTreeProvider } from './diagnostics/EnvironmentTreeProvider';
import { EnvironmentDetector } from './diagnostics/EnvironmentDetector';
import { DashboardPanel } from './webview/DashboardPanel';
import { Logger } from './utilities/Logger';
import { ConfigurationManager } from './configuration/ConfigurationManager';
import { ProjectDetector } from './project/ProjectDetector';
import { ProjectsTreeProvider } from './project/ProjectsTreeProvider';
import { ProjectWizard } from './project/ProjectWizard';
import { FrameworkRegistry } from './frameworks/FrameworkRegistry';
import { registerFrameworkCommands } from './commands/frameworkCommands';
import { DeviceManager } from './devices/DeviceManager';
import { DevicesTreeProvider } from './devices/DevicesTreeProvider';
import { BuildManager } from './build/BuildManager';
import { registerDeviceCommands } from './commands/deviceCommands';
import { registerPhase5Commands } from './commands/aiCommands';

let environmentDetector: EnvironmentDetector;
let environmentTreeProvider: EnvironmentTreeProvider;
let projectDetector: ProjectDetector;
let projectsTreeProvider: ProjectsTreeProvider;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const logger = Logger.getInstance();
  logger.info('Mobiqon activating…');

  const configManager = new ConfigurationManager(context);
  environmentDetector = new EnvironmentDetector(context, configManager);
  environmentTreeProvider = new EnvironmentTreeProvider(environmentDetector);
  projectDetector = new ProjectDetector();
  projectsTreeProvider = new ProjectsTreeProvider(projectDetector);

  context.subscriptions.push(
    vscode.window.createTreeView('mobiqon.environment', {
      treeDataProvider: environmentTreeProvider,
      showCollapseAll: true
    })
  );

  context.subscriptions.push(
    vscode.window.createTreeView('mobiqon.projects', {
      treeDataProvider: projectsTreeProvider,
      showCollapseAll: true
    })
  );

  const deviceManager = new DeviceManager();
  const devicesTreeProvider = new DevicesTreeProvider(deviceManager);
  context.subscriptions.push(
    vscode.window.createTreeView('mobiqon.devices', {
      treeDataProvider: devicesTreeProvider,
      showCollapseAll: true
    })
  );

  const buildManager = new BuildManager(projectDetector);
  registerDeviceCommands(context, deviceManager, devicesTreeProvider, buildManager);
  registerPhase5Commands(context, configManager, projectDetector);

  // Initial device scan (non-blocking)
  devicesTreeProvider.reload().catch(err => logger.error('Device scan failed', err));

  registerCommands(context, {
    environmentDetector,
    environmentTreeProvider,
    configManager,
    projectsTreeProvider,
    projectWizard: new ProjectWizard(environmentDetector)
  });
  // Phase 5: framework adapters
  FrameworkRegistry.getInstance();
  registerFrameworkCommands(context, projectDetector);


  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'mobiqon.dashboard',
      new DashboardViewProvider(context, environmentDetector, configManager)
    )
  );

  environmentDetector.detectAll().then(() => {
    environmentTreeProvider.refresh();
    logger.info('Environment detection completed.');
  }).catch(err => logger.error('Environment detection failed', err));

  projectsTreeProvider.load().then(() => {
    logger.info('Project detection completed.');
  }).catch(err => logger.error('Project detection failed', err));

  context.subscriptions.push(
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      projectsTreeProvider.load();
    })
  );

  logger.info('Mobiqon activated successfully (Phase 5).');
}

export function deactivate(): void {
  Logger.getInstance().info('Mobiqon deactivated.');
}

class EmptyTreeProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  constructor(private readonly message: string) {}
  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    return element;
  }
  getChildren(): Thenable<vscode.TreeItem[]> {
    const item = new vscode.TreeItem(this.message, vscode.TreeItemCollapsibleState.None);
    item.iconPath = new vscode.ThemeIcon('info');
    return Promise.resolve([item]);
  }
}

class DashboardViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'mobiqon.dashboard';

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly detector: EnvironmentDetector,
    private readonly configManager: ConfigurationManager
  ) {}

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ): void {
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.context.extensionUri]
    };
    webviewView.webview.html = this.getHtml(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(async (message) => {
      switch (message.command) {
        case 'refreshEnvironment':
          await this.detector.detectAll();
          webviewView.webview.postMessage({
            command: 'environmentUpdated',
            data: this.detector.getReport()
          });
          break;
        case 'openCreateProject':
          vscode.commands.executeCommand('mobiqon.createProject');
          break;
        case 'openSettings':
          vscode.commands.executeCommand('workbench.action.openSettings', 'mobiqon');
          break;
        case 'showReport':
          vscode.commands.executeCommand('mobiqon.showEnvironmentReport');
          break;
      }
    });

    this.detector.detectAll().then(() => {
      webviewView.webview.postMessage({
        command: 'environmentUpdated',
        data: this.detector.getReport()
      });
    });
  }

  private getHtml(webview: vscode.Webview): string {
    const nonce = getNonce();
    const csp = `default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';`;
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Mobiqon Dashboard</title>
  <style>
    :root {
      --bg: var(--vscode-sideBar-background);
      --fg: var(--vscode-sideBar-foreground);
      --border: var(--vscode-sideBar-border, var(--vscode-panel-border));
      --accent: var(--vscode-button-background);
      --accent-fg: var(--vscode-button-foreground);
      --card-bg: var(--vscode-editor-background);
      --muted: var(--vscode-descriptionForeground);
    }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 12px; font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); color: var(--fg); background: var(--bg); }
    h1 { font-size: 1.25rem; margin: 0 0 8px; font-weight: 600; }
    h2 { font-size: 0.95rem; margin: 16px 0 8px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
    .subtitle { color: var(--muted); font-size: 0.85rem; margin-bottom: 16px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 16px; }
    .card { background: var(--card-bg); border: 1px solid var(--border); border-radius: 6px; padding: 12px; cursor: pointer; }
    .card:hover { border-color: var(--accent); }
    .card .title { font-weight: 600; margin-bottom: 4px; }
    .card .desc { font-size: 0.8rem; color: var(--muted); }
    .btn { display: inline-block; background: var(--accent); color: var(--accent-fg); border: none; border-radius: 4px; padding: 6px 12px; font-size: 0.85rem; cursor: pointer; margin-right: 6px; margin-bottom: 6px; }
    .btn.secondary { background: transparent; border: 1px solid var(--border); color: var(--fg); }
    .status-list { list-style: none; padding: 0; margin: 0; }
    .status-list li { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--border); font-size: 0.85rem; }
    .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
    .dot.ok { background: #3fb950; } .dot.missing { background: #f85149; } .dot.warn { background: #d29922; } .dot.unknown { background: #8b949e; }
    .footer { margin-top: 20px; font-size: 0.75rem; color: var(--muted); }
  </style>
</head>
<body>
  <h1>Mobiqon</h1>
  <p class="subtitle">MobileDev Studio — Phase 5</p>
  <div class="grid">
    <div class="card" data-action="create"><div class="title">Create Project</div><div class="desc">Flutter, RN, Android, MAUI…</div></div>
    <div class="card" data-action="settings"><div class="title">Settings</div><div class="desc">SDKs & AI</div></div>
  </div>
  <div>
    <button class="btn" id="btn-refresh">Refresh Environment</button>
    <button class="btn secondary" id="btn-report">Full Report</button>
  </div>
  <h2>Environment</h2>
  <ul class="status-list" id="env-list"><li><span class="dot unknown"></span> Scanning…</li></ul>
  <div class="footer">v0.5.0 • Publisher: AnandShah</div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    document.querySelectorAll('.card').forEach(card => {
      card.addEventListener('click', () => {
        const action = card.getAttribute('data-action');
        if (action === 'create') vscode.postMessage({ command: 'openCreateProject' });
        if (action === 'settings') vscode.postMessage({ command: 'openSettings' });
      });
    });
    document.getElementById('btn-refresh').addEventListener('click', () => {
      vscode.postMessage({ command: 'refreshEnvironment' });
      document.getElementById('env-list').innerHTML = '<li><span class="dot unknown"></span> Refreshing…</li>';
    });
    document.getElementById('btn-report').addEventListener('click', () => vscode.postMessage({ command: 'showReport' }));
    window.addEventListener('message', event => {
      const msg = event.data;
      if (msg.command === 'environmentUpdated') renderEnv(msg.data || []);
    });
    function renderEnv(items) {
      const list = document.getElementById('env-list');
      if (!items.length) { list.innerHTML = '<li><span class="dot unknown"></span> No data</li>'; return; }
      list.innerHTML = items.map(item => {
        const cls = item.status === 'installed' ? 'ok' : item.status === 'missing' ? 'missing' : (item.status === 'outdated' || item.status === 'misconfigured') ? 'warn' : 'unknown';
        const version = item.version ? ' (' + item.version + ')' : '';
        return '<li><span class="dot ' + cls + '"></span><span>' + item.name + version + '</span></li>';
      }).join('');
    }
  </script>
</body>
</html>`;
  }
}

function getNonce(): string {
  let text = '';
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}
