import * as vscode from 'vscode';
import { AiService } from '../ai/AiService';
import { AiAction, AiProviderId } from '../ai/types';
import { ConfigurationManager } from '../configuration/ConfigurationManager';
import { TestingCenter } from '../testing/TestingCenter';
import { DeploymentCenter } from '../deployment/DeploymentCenter';
import { ProjectDetector } from '../project/ProjectDetector';
import { Logger } from '../utilities/Logger';

export function registerPhase5Commands(
  context: vscode.ExtensionContext,
  configManager: ConfigurationManager,
  projectDetector: ProjectDetector
): void {
  const ai = new AiService(configManager);
  const testing = new TestingCenter(projectDetector);
  const deployment = new DeploymentCenter(projectDetector);
  const logger = Logger.getInstance();

  async function withSelection(action: AiAction): Promise<void> {
    if (!ai.isEnabled()) {
      const enable = await vscode.window.showInformationMessage(
        'AI assistant is disabled. Enable mobiqon.enableAI in Settings?',
        'Open Settings'
      );
      if (enable) {
        vscode.commands.executeCommand('workbench.action.openSettings', 'mobiqon.enableAI');
      }
      return;
    }

    const editor = vscode.window.activeTextEditor;
    let code = '';
    let language = 'text';
    if (editor) {
      code = editor.document.getText(editor.selection) || editor.document.getText();
      language = editor.document.languageId;
      // Cap size to avoid accidental huge uploads
      if (code.length > 100_000) {
        code = code.slice(0, 100_000) + '\n\n// … truncated by Mobiqon';
      }
    }

    if (!code.trim() && action !== 'generate') {
      vscode.window.showWarningMessage('Open a file or select code first.');
      return;
    }

    if (action === 'generate') {
      const prompt = await vscode.window.showInputBox({
        title: 'Mobiqon AI — Generate',
        prompt: 'Describe what to generate (UI, API client, screen, etc.)',
        ignoreFocusOut: true
      });
      if (!prompt) return;
      code = prompt;
    }

    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `Mobiqon AI (${action})…`,
        cancellable: false
      },
      async () => {
        try {
          const result = await ai.runAction(action, code, language);
          await ai.showResult(`Mobiqon AI — ${action}`, result);
        } catch (e: any) {
          logger.error('AI action failed', e);
          vscode.window.showErrorMessage(e.message || String(e));
        }
      }
    );
  }

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.ai.explain', () => withSelection('explain')),
    vscode.commands.registerCommand('mobiqon.ai.fix', () => withSelection('fix')),
    vscode.commands.registerCommand('mobiqon.ai.refactor', () => withSelection('refactor')),
    vscode.commands.registerCommand('mobiqon.ai.generate', () => withSelection('generate')),
    vscode.commands.registerCommand('mobiqon.ai.tests', () => withSelection('tests')),
    vscode.commands.registerCommand('mobiqon.ai.review', () => withSelection('review')),
    vscode.commands.registerCommand('mobiqon.ai.docs', () => withSelection('docs')),
    vscode.commands.registerCommand('mobiqon.ai.buildError', () => withSelection('build-error'))
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.ai.setApiKey', async () => {
      const provider = await vscode.window.showQuickPick(
        [
          { label: 'xAI Grok', id: 'xai' as AiProviderId },
          { label: 'OpenAI', id: 'openai' as AiProviderId },
          { label: 'Anthropic Claude', id: 'anthropic' as AiProviderId },
          { label: 'Google Gemini', id: 'gemini' as AiProviderId },
          { label: 'Local (OpenAI-compatible)', id: 'local' as AiProviderId }
        ],
        { placeHolder: 'Provider for this API key' }
      );
      if (!provider) return;
      const key = await vscode.window.showInputBox({
        title: `API key — ${provider.label}`,
        password: true,
        ignoreFocusOut: true,
        prompt: 'Stored in VS Code SecretStorage (never in settings.json)'
      });
      if (key === undefined) return;
      await ai.setApiKey(provider.id, key.trim());
      vscode.window.showInformationMessage(`API key saved for ${provider.label}.`);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.ai.clearApiKey', async () => {
      const provider = ai.getProviderId();
      await ai.clearApiKey(provider);
      vscode.window.showInformationMessage(`Cleared API key for ${provider}.`);
    })
  );

  // Testing
  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.testing.unit', () => testing.runUnitTests()),
    vscode.commands.registerCommand('mobiqon.testing.integration', () =>
      testing.runIntegrationOrWidget()
    ),
    vscode.commands.registerCommand('mobiqon.testing.guide', () => testing.showTestingGuide())
  );

  // Deployment
  context.subscriptions.push(
    vscode.commands.registerCommand('mobiqon.deploy.guide', () => deployment.showGuide()),
    vscode.commands.registerCommand('mobiqon.deploy.consoles', () => deployment.openStoreLinks())
  );
}
