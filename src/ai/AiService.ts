import * as vscode from 'vscode';
import { ConfigurationManager } from '../configuration/ConfigurationManager';
import { createProvider } from './providers';
import { AiAction, AiMessage, AiProviderId } from './types';
import { Logger } from '../utilities/Logger';

const SECRET_KEY_PREFIX = 'mobiqon.ai.apiKey.';

const SYSTEM_PROMPT = `You are Mobiqon AI, a mobile application development assistant inside Visual Studio Code.
Help with Android, iOS, Flutter, React Native, Expo, .NET MAUI, and related tooling.
Be concise, accurate, and security-conscious. Prefer official APIs and current best practices.
When proposing code changes, use fenced code blocks with language tags.
Never invent non-existent APIs. If unsure, say so.`;

export class AiService {
  private readonly logger = Logger.getInstance();

  constructor(private readonly config: ConfigurationManager) {}

  isEnabled(): boolean {
    return this.config.isAiEnabled();
  }

  getProviderId(): AiProviderId {
    return this.config.getAiProvider();
  }

  private secretKey(provider: AiProviderId): string {
    return `${SECRET_KEY_PREFIX}${provider}`;
  }

  async getApiKey(provider?: AiProviderId): Promise<string | undefined> {
    const id = provider || this.getProviderId();
    return this.config.getSecret(this.secretKey(id));
  }

  async setApiKey(provider: AiProviderId, key: string): Promise<void> {
    await this.config.setSecret(this.secretKey(provider), key);
  }

  async clearApiKey(provider: AiProviderId): Promise<void> {
    await this.config.deleteSecret(this.secretKey(provider));
  }

  async ensureApiKey(): Promise<string | undefined> {
    const provider = this.getProviderId();
    let key = await this.getApiKey(provider);
    if (key) return key;

    if (provider === 'local') {
      // Local often needs no key
      return '';
    }

    const input = await vscode.window.showInputBox({
      title: `Mobiqon AI — ${provider} API key`,
      prompt: `Enter API key for ${provider} (stored securely in VS Code SecretStorage)`,
      password: true,
      ignoreFocusOut: true
    });
    if (!input) return undefined;
    await this.setApiKey(provider, input.trim());
    return input.trim();
  }

  async complete(
    userContent: string,
    options?: { systemExtra?: string; model?: string }
  ): Promise<string> {
    if (!this.isEnabled()) {
      throw new Error('AI is disabled. Enable mobiqon.enableAI in Settings.');
    }

    const providerId = this.getProviderId();
    const apiKey = await this.ensureApiKey();
    if (apiKey === undefined) {
      throw new Error('API key not provided.');
    }

    const consent = await this.confirmTransmit();
    if (!consent) {
      throw new Error('User declined to send content to the AI provider.');
    }

    const messages: AiMessage[] = [
      {
        role: 'system',
        content: options?.systemExtra
          ? `${SYSTEM_PROMPT}\n\n${options.systemExtra}`
          : SYSTEM_PROMPT
      },
      { role: 'user', content: userContent }
    ];

    const modelOverride = this.config.get<string>('aiModel', '') || options?.model;
    const provider = createProvider(providerId);
    this.logger.info(`AI request via ${providerId}`);
    const response = await provider.complete(
      { messages, model: modelOverride || undefined },
      apiKey
    );
    return response.content;
  }

  async runAction(action: AiAction, code: string, language?: string): Promise<string> {
    const prompts: Record<AiAction, string> = {
      explain: `Explain the following ${language || 'code'} clearly for a mobile developer:\n\n\`\`\`\n${code}\n\`\`\``,
      fix: `Identify bugs or issues and propose a fixed version of this ${language || 'code'}:\n\n\`\`\`\n${code}\n\`\`\``,
      refactor: `Refactor this ${language || 'code'} for clarity and maintainability. Explain brief changes:\n\n\`\`\`\n${code}\n\`\`\``,
      generate: code, // user prompt is the full request
      tests: `Write unit tests for this ${language || 'code'}. Prefer the project's likely test framework:\n\n\`\`\`\n${code}\n\`\`\``,
      review: `Review this ${language || 'code'} for bugs, performance, and mobile-specific issues:\n\n\`\`\`\n${code}\n\`\`\``,
      docs: `Write concise documentation / comments for:\n\n\`\`\`\n${code}\n\`\`\``,
      'build-error': `Explain this mobile build/error log and suggest fixes:\n\n\`\`\`\n${code}\n\`\`\``
    };
    return this.complete(prompts[action]);
  }

  /**
   * Show proposed text in a new editor. Does NOT auto-apply to project files.
   */
  async showResult(title: string, content: string): Promise<void> {
    const doc = await vscode.workspace.openTextDocument({
      content: `// ${title}\n// Review carefully before applying to your project.\n\n${content}`,
      language: 'markdown'
    });
    await vscode.window.showTextDocument(doc, { preview: true, viewColumn: vscode.ViewColumn.Beside });
  }

  private async confirmTransmit(): Promise<boolean> {
    // Lightweight consent — avoid nagging every single time in a session would need a setting;
    // for safety we ask when selection is large or first time pattern via modal for explicit actions.
    const choice = await vscode.window.showWarningMessage(
      'Send the selected context to your configured AI provider? Nothing is stored by Mobiqon beyond SecretStorage for the API key.',
      { modal: false },
      'Send',
      'Cancel'
    );
    return choice === 'Send';
  }
}
