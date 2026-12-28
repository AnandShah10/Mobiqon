import * as vscode from 'vscode';

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

export class Logger {
  private static instance: Logger;
  private readonly output: vscode.OutputChannel;
  private level: LogLevel = 'info';

  private constructor() {
    this.output = vscode.window.createOutputChannel('Mobiqon', { log: true });
  }

  static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  setLevel(level: LogLevel): void {
    this.level = level;
  }

  private shouldLog(level: LogLevel): boolean {
    const order: LogLevel[] = ['error', 'warn', 'info', 'debug'];
    return order.indexOf(level) <= order.indexOf(this.level);
  }

  error(message: string, error?: unknown): void {
    if (!this.shouldLog('error')) return;
    const extra = error instanceof Error ? `\n${error.stack ?? error.message}` : error ? `\n${String(error)}` : '';
    this.output.appendLine(`[ERROR] ${message}${extra}`);
  }

  warn(message: string): void {
    if (!this.shouldLog('warn')) return;
    this.output.appendLine(`[WARN]  ${message}`);
  }

  info(message: string): void {
    if (!this.shouldLog('info')) return;
    this.output.appendLine(`[INFO]  ${message}`);
  }

  debug(message: string): void {
    if (!this.shouldLog('debug')) return;
    this.output.appendLine(`[DEBUG] ${message}`);
  }

  show(): void {
    this.output.show(true);
  }
}
