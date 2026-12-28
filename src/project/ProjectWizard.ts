import * as vscode from 'vscode';
import * as path from 'path';
import { CreateProjectRequest, FrameworkId, PlatformId } from './types';
import { PROJECT_TEMPLATES, templatesForFramework } from './templates';
import { ProjectCreator } from './ProjectCreator';
import { EnvironmentDetector } from '../diagnostics/EnvironmentDetector';
import { Logger } from '../utilities/Logger';

interface WizardState {
  framework?: FrameworkId;
  templateId?: string;
  name?: string;
  packageId?: string;
  directory?: string;
  useTypeScript?: boolean;
  targetPlatforms?: PlatformId[];
}

/**
 * Multi-step interactive project creation wizard using VS Code UI.
 */
export class ProjectWizard {
  private readonly logger = Logger.getInstance();
  private readonly creator: ProjectCreator;

  constructor(private readonly detector: EnvironmentDetector) {
    this.creator = new ProjectCreator(detector);
  }

  async run(): Promise<void> {
    const state: WizardState = {};

    // Step 1 – Framework
    const frameworkPick = await vscode.window.showQuickPick(
      [
        { label: 'Flutter', description: 'Dart • Android & iOS', id: 'flutter' as FrameworkId },
        { label: 'React Native', description: 'JavaScript / TypeScript', id: 'react-native' as FrameworkId },
        { label: 'Expo', description: 'Managed React Native workflow', id: 'expo' as FrameworkId },
        { label: 'Android (Native)', description: 'Kotlin / Jetpack Compose', id: 'android' as FrameworkId },
        { label: '.NET MAUI', description: 'C# multi-platform', id: 'maui' as FrameworkId },
        { label: 'iOS (SwiftUI)', description: 'Requires macOS + Xcode', id: 'ios' as FrameworkId }
      ],
      {
        title: 'Mobiqon – Create Project (1/5)',
        placeHolder: 'Select framework',
        ignoreFocusOut: true
      }
    );
    if (!frameworkPick) return;
    state.framework = frameworkPick.id;

    if (state.framework === 'ios' && process.platform !== 'darwin') {
      const cont = await vscode.window.showWarningMessage(
        'Native iOS projects require macOS and Xcode. You can still generate a source scaffold.',
        'Continue',
        'Cancel'
      );
      if (cont !== 'Continue') return;
    }

    // Step 2 – Template
    const templates = templatesForFramework(state.framework);
    const templatePick = await vscode.window.showQuickPick(
      templates.map(t => ({
        label: t.name,
        description: t.category,
        detail: t.description,
        id: t.id
      })),
      {
        title: 'Mobiqon – Create Project (2/5)',
        placeHolder: 'Select template',
        ignoreFocusOut: true
      }
    );
    if (!templatePick) return;
    state.templateId = templatePick.id;

    // Step 3 – Name
    const name = await vscode.window.showInputBox({
      title: 'Mobiqon – Create Project (3/5)',
      prompt: 'Application name',
      value: 'MyApp',
      validateInput: (v) => {
        if (!v || v.trim().length < 2) return 'Name must be at least 2 characters';
        if (!/^[a-zA-Z][a-zA-Z0-9 _-]*$/.test(v)) return 'Start with a letter; use letters, numbers, spaces, - or _';
        return undefined;
      },
      ignoreFocusOut: true
    });
    if (!name) return;
    state.name = name.trim();

    // Step 4 – Package / Bundle ID
    const defaultPkg = `com.example.${state.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    const packageId = await vscode.window.showInputBox({
      title: 'Mobiqon – Create Project (4/5)',
      prompt: 'Package / Bundle identifier',
      value: defaultPkg,
      validateInput: (v) => {
        if (!v || !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/i.test(v)) {
          return 'Use reverse-domain style, e.g. com.company.app';
        }
        return undefined;
      },
      ignoreFocusOut: true
    });
    if (!packageId) return;
    state.packageId = packageId.trim();

    // Optional TypeScript for RN
    if (state.framework === 'react-native') {
      const ts = await vscode.window.showQuickPick(
        [
          { label: 'TypeScript', value: true },
          { label: 'JavaScript', value: false }
        ],
        { title: 'Language', placeHolder: 'Prefer TypeScript?', ignoreFocusOut: true }
      );
      if (!ts) return;
      state.useTypeScript = ts.value;
    }

    // Step 5 – Target directory
    const folderUris = await vscode.window.showOpenDialog({
      canSelectFolders: true,
      canSelectFiles: false,
      canSelectMany: false,
      openLabel: 'Select parent folder',
      title: 'Where should the project be created?'
    });
    if (!folderUris || !folderUris[0]) return;
    state.directory = folderUris[0].fsPath;

    // Confirm
    const confirm = await vscode.window.showQuickPick(
      [
        {
          label: '$(check) Create project',
          description: `${state.framework} • ${state.name} • ${state.packageId}`,
          action: 'create'
        },
        { label: '$(close) Cancel', action: 'cancel' }
      ],
      {
        title: 'Confirm',
        placeHolder: `Create in ${path.join(state.directory, state.name)}`
      }
    );
    if (!confirm || confirm.action !== 'create') return;

    // Execute
    const request: CreateProjectRequest = {
      name: state.name!,
      packageId: state.packageId!,
      framework: state.framework!,
      templateId: state.templateId!,
      targetPlatforms: PROJECT_TEMPLATES.find(t => t.id === state.templateId)?.platforms || ['android'],
      directory: state.directory!,
      useTypeScript: state.useTypeScript
    };

    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `Mobiqon: Creating ${request.framework} project…`,
        cancellable: false
      },
      async (progress) => {
        progress.report({ message: 'Running creator…' });
        const result = await this.creator.create(request);

        if (result.success && result.projectPath) {
          const open = await vscode.window.showInformationMessage(
            result.message,
            'Open Folder',
            'Show Log'
          );
          if (open === 'Open Folder') {
            await vscode.commands.executeCommand(
              'vscode.openFolder',
              vscode.Uri.file(result.projectPath),
              true
            );
          } else if (open === 'Show Log' && result.log) {
            const doc = await vscode.workspace.openTextDocument({
              content: result.log.join('\n'),
              language: 'plaintext'
            });
            await vscode.window.showTextDocument(doc, { preview: true });
          }
        } else {
          vscode.window.showErrorMessage(result.message || 'Project creation failed.');
          if (result.log?.length) {
            this.logger.error(result.log.join('\n'));
            Logger.getInstance().show();
          }
        }
      }
    );
  }
}
