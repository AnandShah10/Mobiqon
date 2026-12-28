import { runCommand } from '../utilities/process';
import { Logger } from '../utilities/Logger';

const logger = Logger.getInstance();

/**
 * Validates that a string looks like a safe path segment (no shell metacharacters).
 */
export function isSafePathSegment(value: string): boolean {
  if (!value || value.length > 512) return false;
  // Disallow shell metacharacters and path traversal patterns in segments
  if (/[;&|`$<>]/.test(value)) return false;
  if (value.includes('..')) return false;
  return true;
}

/**
 * Validates reverse-domain package ids (com.example.app).
 */
export function isValidPackageId(id: string): boolean {
  return /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/i.test(id);
}

/**
 * Run a known binary with an argument array only (never a shell string).
 */
export async function safeExec(
  command: string,
  args: string[],
  options?: { cwd?: string; timeout?: number }
): Promise<{ stdout: string; stderr: string; code: number | null }> {
  if (!command || /\s/.test(command)) {
    throw new Error('Command must be a single executable name or path without spaces for safeExec.');
  }
  for (const a of args) {
    if (typeof a !== 'string') {
      throw new Error('All arguments must be strings');
    }
  }
  logger.debug(`safeExec: ${command} ${args.join(' ')}`);
  return runCommand(command, args, {
    cwd: options?.cwd,
    timeout: options?.timeout ?? 30000
  });
}
