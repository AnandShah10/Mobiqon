import { execFile, ExecFileOptions } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export interface RunResult {
  stdout: string;
  stderr: string;
  code: number | null;
}

/**
 * Safe command execution helper.
 * Always uses execFile (no shell) to avoid injection.
 */
export async function runCommand(
  command: string,
  args: string[] = [],
  options: ExecFileOptions = {}
): Promise<RunResult> {
  try {
    const { stdout, stderr } = await execFileAsync(command, args, {
      timeout: 15000,
      windowsHide: true,
      maxBuffer: 5 * 1024 * 1024,
      ...options
    });
    return {
      stdout: stdout?.toString() ?? '',
      stderr: stderr?.toString() ?? '',
      code: 0
    };
  } catch (err: any) {
    return {
      stdout: err.stdout?.toString() ?? '',
      stderr: err.stderr?.toString() ?? err.message ?? '',
      code: typeof err.code === 'number' ? err.code : 1
    };
  }
}
