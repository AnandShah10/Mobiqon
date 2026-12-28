import * as vscode from 'vscode';
import { DeviceManager } from './DeviceManager';
import { MobileDevice, AvdInfo } from './types';

type TreeNode = DeviceItem | AvdItem | SectionItem;

export class DevicesTreeProvider implements vscode.TreeDataProvider<TreeNode> {
  private _onDidChangeTreeData = new vscode.EventEmitter<TreeNode | undefined | null | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  constructor(private readonly manager: DeviceManager) {}

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  async reload(): Promise<void> {
    await this.manager.refresh();
    this.refresh();
  }

  getTreeItem(element: TreeNode): vscode.TreeItem {
    return element;
  }

  getChildren(element?: TreeNode): Thenable<TreeNode[]> {
    if (!element) {
      return Promise.resolve([
        new SectionItem('Connected Devices', 'devices'),
        new SectionItem('Android Virtual Devices', 'avds'),
        new SectionItem('Actions', 'actions')
      ]);
    }

    if (element instanceof SectionItem) {
      if (element.section === 'devices') {
        const devices = this.manager.getDevices();
        if (devices.length === 0) {
          const empty = new DeviceItem({
            id: '',
            name: 'No devices — click refresh',
            kind: 'unknown',
            platform: 'unknown',
            state: 'unknown',
            source: 'manual'
          });
          empty.collapsibleState = vscode.TreeItemCollapsibleState.None;
          empty.contextValue = 'empty';
          empty.iconPath = new vscode.ThemeIcon('info');
          return Promise.resolve([empty]);
        }
        return Promise.resolve(devices.map(d => new DeviceItem(d)));
      }
      if (element.section === 'avds') {
        const avds = this.manager.getAvds();
        if (avds.length === 0) {
          const empty = new AvdItem({ name: 'No AVDs found (install via Android Studio)' });
          empty.contextValue = 'empty';
          empty.iconPath = new vscode.ThemeIcon('info');
          return Promise.resolve([empty]);
        }
        return Promise.resolve(avds.map(a => new AvdItem(a)));
      }
      if (element.section === 'actions') {
        return Promise.resolve([
          this.actionItem('Refresh devices', 'mobiqon.devices.refresh', 'refresh'),
          this.actionItem('Start Android Emulator…', 'mobiqon.devices.startAvd', 'vm'),
          this.actionItem('Boot iOS Simulator…', 'mobiqon.ios.simulators', 'device-mobile')
        ]);
      }
    }
    return Promise.resolve([]);
  }

  private actionItem(label: string, command: string, icon: string): DeviceItem {
    const item = new DeviceItem({
      id: command,
      name: label,
      kind: 'unknown',
      platform: 'unknown',
      state: 'unknown',
      source: 'manual'
    });
    item.collapsibleState = vscode.TreeItemCollapsibleState.None;
    item.contextValue = 'action';
    item.iconPath = new vscode.ThemeIcon(icon);
    item.command = { command, title: label };
    return item;
  }
}

class SectionItem extends vscode.TreeItem {
  constructor(
    label: string,
    public readonly section: 'devices' | 'avds' | 'actions'
  ) {
    super(label, vscode.TreeItemCollapsibleState.Expanded);
    this.contextValue = 'section';
  }
}

export class DeviceItem extends vscode.TreeItem {
  constructor(public readonly device: MobileDevice) {
    super(device.name, vscode.TreeItemCollapsibleState.None);
    this.id = device.id || undefined;
    this.description = device.id
      ? `${device.platform} · ${device.kind} · ${device.state}`
      : undefined;
    this.tooltip = [
      device.name,
      `ID: ${device.id}`,
      `Platform: ${device.platform}`,
      `Kind: ${device.kind}`,
      `State: ${device.state}`,
      `Source: ${device.source}`,
      device.model ? `Model: ${device.model}` : undefined,
      device.runtime ? `Runtime: ${device.runtime}` : undefined
    ]
      .filter(Boolean)
      .join('\n');

    this.iconPath = this.iconFor(device);
    this.contextValue =
      device.kind === 'emulator' || device.kind === 'simulator'
        ? `device-${device.platform}-${device.state}`
        : `device-${device.platform}`;
  }

  private iconFor(d: MobileDevice): vscode.ThemeIcon {
    if (d.state === 'online') return new vscode.ThemeIcon('circle-filled', new vscode.ThemeColor('testing.iconPassed'));
    if (d.state === 'unauthorized') return new vscode.ThemeIcon('lock');
    if (d.state === 'booting') return new vscode.ThemeIcon('loading~spin');
    if (d.kind === 'emulator' || d.kind === 'simulator') return new vscode.ThemeIcon('vm');
    if (d.kind === 'browser') return new vscode.ThemeIcon('browser');
    return new vscode.ThemeIcon('device-mobile');
  }
}

export class AvdItem extends vscode.TreeItem {
  constructor(public readonly avd: AvdInfo) {
    super(avd.name, vscode.TreeItemCollapsibleState.None);
    this.contextValue = avd.name.startsWith('No AVDs') ? 'empty' : 'avd';
    this.iconPath = new vscode.ThemeIcon('vm');
    this.tooltip = `AVD: ${avd.name}`;
    if (this.contextValue === 'avd') {
      this.command = {
        command: 'mobiqon.devices.startAvdByName',
        title: 'Start AVD',
        arguments: [avd.name]
      };
      this.description = 'Click to start';
    }
  }
}
