import * as vscode from 'vscode';

/**
 * Thin helpers around ExtensionContext secrets.
 * Never log secret values.
 */
export class SecretsVault {
  constructor(private readonly secrets: vscode.SecretStorage) {}

  async get(key: string): Promise<string | undefined> {
    return this.secrets.get(key);
  }

  async set(key: string, value: string): Promise<void> {
    if (!key) throw new Error('Secret key required');
    await this.secrets.store(key, value);
  }

  async delete(key: string): Promise<void> {
    await this.secrets.delete(key);
  }
}
