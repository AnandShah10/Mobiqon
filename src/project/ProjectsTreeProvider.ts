import * as vscode from 'vscode';
import { ProjectDetector } from './ProjectDetector';
import { DetectedProject } from './types';

export class ProjectsTreeProvider implements vscode.TreeDataProvider<ProjectTreeItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<ProjectTreeItem | undefined | null | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  private projects: DetectedProject[] = [];

  constructor(private readonly detector: ProjectDetector) {}

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  async load(): Promise<void> {
    this.projects = await this.detector.detectInWorkspace();
    this.refresh();
  }

  getTreeItem(element: ProjectTreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: ProjectTreeItem): Thenable<ProjectTreeItem[]> {
    if (element) {
      // Children = markers / details
      if (element.project) {
        return Promise.resolve(
          element.project.markers.map(m => {
            const item = new ProjectTreeItem(m, undefined, vscode.TreeItemCollapsibleState.None);
            item.iconPath = new vscode.ThemeIcon('file');
            return item;
          })
        );
      }
      return Promise.resolve([]);
    }

    if (this.projects.length === 0) {
      const empty = new ProjectTreeItem(
        'No mobile projects detected in workspace',
        undefined,
        vscode.TreeItemCollapsibleState.None
      );
      empty.iconPath = new vscode.ThemeIcon('info');
      empty.command = {
        command: 'mobiqon.createProject',
        title: 'Create Project'
      };
      return Promise.resolve([empty]);
    }

    return Promise.resolve(
      this.projects.map(p => {
        const label = `${p.name} (${p.framework})`;
        const item = new ProjectTreeItem(label, p, vscode.TreeItemCollapsibleState.Collapsed);
        item.description = p.packageId || p.confidence;
        item.tooltip = [
          `Path: ${p.rootPath}`,
          `Frameworks: ${p.frameworks.join(', ')}`,
          `Platforms: ${p.platforms.join(', ')}`,
          `Confidence: ${p.confidence}`,
          p.version ? `Version: ${p.version}` : undefined
        ].filter(Boolean).join('\n');
        item.iconPath = this.iconFor(p.framework);
        item.command = {
          command: 'vscode.openFolder',
          title: 'Open',
          arguments: [vscode.Uri.file(p.rootPath), false]
        };
        return item;
      })
    );
  }

  private iconFor(framework: string): vscode.ThemeIcon {
    switch (framework) {
      case 'flutter': return new vscode.ThemeIcon('symbol-misc');
      case 'react-native':
      case 'expo': return new vscode.ThemeIcon('react');
      case 'android': return new vscode.ThemeIcon('device-mobile');
      case 'ios': return new vscode.ThemeIcon('device-mobile');
      case 'maui': return new vscode.ThemeIcon('symbol-namespace');
      default: return new vscode.ThemeIcon('folder');
    }
  }
}

class ProjectTreeItem extends vscode.TreeItem {
  constructor(
    label: string,
    public readonly project: DetectedProject | undefined,
    collapsibleState: vscode.TreeItemCollapsibleState
  ) {
    super(label, collapsibleState);
  }
}
