import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { ProjectDetector } from '../project/ProjectDetector';
import { DetectedProject } from '../project/types';
import { Logger } from '../utilities/Logger';

/**
 * Testing Center — launches framework-appropriate test commands in terminals.
 * Does not reimplement test runners; orchestrates official tools.
 */
export class TestingCenter {
  private readonly logger = Logger.getInstance();

  constructor(private readonly projectDetector: ProjectDetector) {}

  private async pickProject(): Promise<DetectedProject | undefined> {
    const projects = await this.projectDetector.detectInWorkspace();
    if (projects.length === 0) {
      vscode.window.showWarningMessage('No mobile project detected.');
      return undefined;
    }
    if (projects.length === 1) return projects[0];
    const pick = await vscode.window.showQuickPick(
      projects.map(p => ({ label: p.name, description: p.framework, project: p })),
      { placeHolder: 'Select project' }
    );
    return pick?.project;
  }

  async runUnitTests(): Promise<void> {
    const project = await this.pickProject();
    if (!project) return;

    const cmd = this.unitTestCommand(project);
    if (!cmd) {
      vscode.window.showWarningMessage(`No unit test command mapped for ${project.framework}.`);
      return;
    }
    this.runInTerminal(`Tests: ${project.name}`, project.rootPath, cmd);
  }

  async runIntegrationOrWidget(): Promise<void> {
    const project = await this.pickProject();
    if (!project) return;
    const cmd = this.integrationCommand(project);
    if (!cmd) {
      vscode.window.showInformationMessage(
        `Integration/widget tests: configure for ${project.framework} (e.g. Flutter integration_test, Detox, Espresso).`
      );
      return;
    }
    this.runInTerminal(`Integration: ${project.name}`, project.rootPath, cmd);
  }

  async showTestingGuide(): Promise<void> {
    const content = `# Mobiqon Testing Guide

## Flutter
- Unit / widget: \`flutter test\`
- Integration: \`flutter test integration_test\`
- Coverage: \`flutter test --coverage\`

## React Native
- Jest: \`npm test\` / \`yarn test\`
- Detox (E2E): requires Detox setup
- Maestro / Appium for broader E2E

## Expo
- Jest: \`npm test\`
- Maestro for E2E flows

## Android
- Unit: \`./gradlew test\`
- Instrumented: \`./gradlew connectedAndroidTest\`
- Espresso / UI Automator

## iOS
- XCTest via Xcode or \`xcodebuild test\`
- XCUITest for UI

## .NET MAUI
- \`dotnet test\`

Mobiqon opens the appropriate terminal command for your detected project.
Configure CI separately for coverage gates and device farms.
`;
    const doc = await vscode.workspace.openTextDocument({ content, language: 'markdown' });
    await vscode.window.showTextDocument(doc, { preview: true });
  }

  private unitTestCommand(project: DetectedProject): string | undefined {
    switch (project.framework) {
      case 'flutter':
        return 'flutter test';
      case 'react-native':
      case 'expo':
        return fs.existsSync(path.join(project.rootPath, 'package.json')) ? 'npm test' : undefined;
      case 'android':
        return fs.existsSync(path.join(project.rootPath, 'gradlew'))
          ? './gradlew test'
          : 'gradle test';
      case 'maui':
        return 'dotnet test';
      case 'ios':
        return 'echo "Run tests from Xcode (Product → Test) or xcodebuild test"';
      default:
        return undefined;
    }
  }

  private integrationCommand(project: DetectedProject): string | undefined {
    switch (project.framework) {
      case 'flutter':
        if (fs.existsSync(path.join(project.rootPath, 'integration_test'))) {
          return 'flutter test integration_test';
        }
        return undefined;
      case 'android':
        return fs.existsSync(path.join(project.rootPath, 'gradlew'))
          ? './gradlew connectedAndroidTest'
          : undefined;
      default:
        return undefined;
    }
  }

  private runInTerminal(name: string, cwd: string, command: string): void {
    this.logger.info(`Testing: ${command} in ${cwd}`);
    const term = vscode.window.createTerminal({ name, cwd });
    term.show();
    term.sendText(command);
  }
}
