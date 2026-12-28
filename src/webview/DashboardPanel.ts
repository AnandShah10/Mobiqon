import * as vscode from 'vscode';
import { EnvironmentDetector } from '../diagnostics/EnvironmentDetector';

/**
 * Full-panel dashboard (opened via command). The activity-bar view uses a lighter WebviewView.
 */
export class DashboardPanel {
  public static currentPanel: DashboardPanel | undefined;
  private static readonly viewType = 'mobiqon.dashboardPanel';

  private readonly panel: vscode.WebviewPanel;
  private readonly extensionUri: vscode.Uri;
  private readonly detector: EnvironmentDetector;
  private disposables: vscode.Disposable[] = [];

  private constructor(
    panel: vscode.WebviewPanel,
    extensionUri: vscode.Uri,
    detector: EnvironmentDetector
  ) {
    this.panel = panel;
    this.extensionUri = extensionUri;
    this.detector = detector;

    this.panel.webview.html = this.getHtml();
    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);

    this.panel.webview.onDidReceiveMessage(async (msg) => {
      if (msg.command === 'refresh') {
        await this.detector.detectAll();
        this.panel.webview.postMessage({
          command: 'update',
          data: this.detector.getReport()
        });
      }
    }, null, this.disposables);

    // Initial data
    this.detector.detectAll().then(() => {
      this.panel.webview.postMessage({
        command: 'update',
        data: this.detector.getReport()
      });
    });
  }

  public static createOrShow(extensionUri: vscode.Uri, detector: EnvironmentDetector): void {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    if (DashboardPanel.currentPanel) {
      DashboardPanel.currentPanel.panel.reveal(column);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      DashboardPanel.viewType,
      'Mobiqon Dashboard',
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [extensionUri]
      }
    );

    DashboardPanel.currentPanel = new DashboardPanel(panel, extensionUri, detector);
  }

  private dispose(): void {
    DashboardPanel.currentPanel = undefined;
    this.panel.dispose();
    while (this.disposables.length) {
      const d = this.disposables.pop();
      if (d) d.dispose();
    }
  }

  private getHtml(): string {
    const nonce = getNonce();
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Mobiqon Dashboard</title>
  <style>
    body {
      font-family: var(--vscode-font-family);
      color: var(--vscode-foreground);
      background: var(--vscode-editor-background);
      padding: 24px;
      margin: 0;
    }
    h1 { margin-top: 0; }
    .muted { color: var(--vscode-descriptionForeground); }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th, td { text-align: left; padding: 8px 12px; border-bottom: 1px solid var(--vscode-panel-border); }
    th { color: var(--vscode-descriptionForeground); font-weight: 600; font-size: 0.85rem; }
    .status-ok { color: #3fb950; }
    .status-missing { color: #f85149; }
    .status-warn { color: #d29922; }
    .status-unsupported { color: #8b949e; }
    button {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border: none;
      padding: 8px 16px;
      border-radius: 4px;
      cursor: pointer;
      margin-bottom: 16px;
    }
  </style>
</head>
<body>
  <h1>Mobiqon — MobileDev Studio</h1>
  <p class="muted">Unified mobile development environment for Visual Studio Code</p>
  <button id="refresh">Refresh Environment</button>
  <table>
    <thead>
      <tr><th>Tool</th><th>Status</th><th>Version</th><th>Notes</th></tr>
    </thead>
    <tbody id="tbody">
      <tr><td colspan="4">Loading…</td></tr>
    </tbody>
  </table>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    document.getElementById('refresh').onclick = () => vscode.postMessage({ command: 'refresh' });
    window.addEventListener('message', e => {
      if (e.data.command === 'update') {
        const tbody = document.getElementById('tbody');
        const rows = (e.data.data || []).map(t => {
          const cls = t.status === 'installed' ? 'status-ok' :
                      t.status === 'missing' ? 'status-missing' :
                      t.status === 'unsupported' ? 'status-unsupported' : 'status-warn';
          return '<tr><td>' + t.name + '</td><td class="' + cls + '">' + t.status +
                 '</td><td>' + (t.version || '') + '</td><td>' + (t.message || t.path || '') + '</td></tr>';
        });
        tbody.innerHTML = rows.join('') || '<tr><td colspan="4">No data</td></tr>';
      }
    });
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
