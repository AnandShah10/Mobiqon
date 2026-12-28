import * as vscode from 'vscode';
import { EnvironmentDetector, DetectedTool, ToolStatus } from './EnvironmentDetector';

export class EnvironmentTreeProvider implements vscode.TreeDataProvider<EnvironmentItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<EnvironmentItem | undefined | null | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  constructor(private readonly detector: EnvironmentDetector) {}

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  getTreeItem(element: EnvironmentItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: EnvironmentItem): Thenable<EnvironmentItem[]> {
    if (element) {
      return Promise.resolve([]);
    }

    const report = this.detector.getReport();
    if (report.length === 0) {
      const placeholder = new EnvironmentItem(
        'Run "Mobiqon: Refresh Environment Detection"',
        'missing',
        vscode.TreeItemCollapsibleState.None
      );
      placeholder.iconPath = new vscode.ThemeIcon('info');
      return Promise.resolve([placeholder]);
    }

    const items = report.map(tool => {
      const item = new EnvironmentItem(
        tool.name + (tool.version ? ` (${tool.version})` : ''),
        tool.status,
        vscode.TreeItemCollapsibleState.None
      );
      item.description = tool.status;
      item.tooltip = this.buildTooltip(tool);
      item.iconPath = this.iconForStatus(tool.status);
      item.contextValue = tool.status;

      if (tool.installUrl && tool.status !== 'installed') {
        item.command = {
          command: 'vscode.open',
          title: 'Open install page',
          arguments: [vscode.Uri.parse(tool.installUrl)]
        };
      }
      return item;
    });

    return Promise.resolve(items);
  }

  private iconForStatus(status: ToolStatus): vscode.ThemeIcon {
    switch (status) {
      case 'installed':
        return new vscode.ThemeIcon('check', new vscode.ThemeColor('testing.iconPassed'));
      case 'missing':
        return new vscode.ThemeIcon('error', new vscode.ThemeColor('testing.iconFailed'));
      case 'outdated':
      case 'misconfigured':
        return new vscode.ThemeIcon('warning', new vscode.ThemeColor('editorWarning.foreground'));
      case 'unsupported':
        return new vscode.ThemeIcon('circle-slash');
      default:
        return new vscode.ThemeIcon('question');
    }
  }

  private buildTooltip(tool: DetectedTool): string {
    const lines = [
      `Name: ${tool.name}`,
      `Status: ${tool.status}`,
      tool.version ? `Version: ${tool.version}` : undefined,
      tool.path ? `Path: ${tool.path}` : undefined,
      tool.message,
      tool.platformRestricted ? 'Platform restricted' : undefined,
      tool.installUrl ? `Install: ${tool.installUrl}` : undefined
    ];
    return lines.filter(Boolean).join('\n');
  }
}

class EnvironmentItem extends vscode.TreeItem {
  constructor(
    label: string,
    public readonly status: ToolStatus,
    collapsibleState: vscode.TreeItemCollapsibleState
  ) {
    super(label, collapsibleState);
  }
}
