import * as vscode from 'vscode';
import { Logger } from '../utilities/Logger';

export type AiProvider = 'openai' | 'xai' | 'anthropic' | 'gemini' | 'local';

export class ConfigurationManager {
  private readonly logger = Logger.getInstance();

  constructor(private readonly context: vscode.ExtensionContext) {
    // Sync log level from settings
    const level = vscode.workspace.getConfiguration('mobiqon').get<string>('logLevel', 'info');
    this.logger.setLevel(level as any);
  }

  get<T>(key: string, defaultValue: T): T {
    return vscode.workspace.getConfiguration('mobiqon').get<T>(key, defaultValue);
  }

  async getSecret(key: string): Promise<string | undefined> {
    return this.context.secrets.get(key);
  }

  async setSecret(key: string, value: string): Promise<void> {
    await this.context.secrets.store(key, value);
    this.logger.debug(`Secret stored for key: ${key}`);
  }

  async deleteSecret(key: string): Promise<void> {
    await this.context.secrets.delete(key);
  }

  /** Returns the preferred AI provider. API keys are never returned here. */
  getAiProvider(): AiProvider {
    return this.get<AiProvider>('aiProvider', 'xai');
  }

  isAiEnabled(): boolean {
    return this.get<boolean>('enableAI', false);
  }

  getAndroidSdkPath(): string {
    return this.get<string>('androidSdkPath', '');
  }

  getFlutterSdkPath(): string {
    return this.get<string>('flutterSdkPath', '');
  }

  getJavaHome(): string {
    return this.get<string>('javaHome', '');
  }
}
