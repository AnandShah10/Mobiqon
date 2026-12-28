/**
 * Integration / smoke tests for Mobiqon.
 *
 * These are structured for @vscode/test-electron. Running them requires:
 *   npm install
 *   npm run compile
 *   # then a test runner entry that launches VS Code with the extension
 *
 * Until the full test host is wired in CI, treat this as the contract
 * for activation and command registration checks.
 */
import * as assert from 'assert';

suite('Mobiqon integration smoke (host required)', () => {
  test('placeholder — activate extension and list commands in CI', () => {
    // In a real host:
    // const ext = vscode.extensions.getExtension('AnandShah.mobiqon');
    // await ext?.activate();
    // const cmds = await vscode.commands.getCommands(true);
    // assert.ok(cmds.includes('mobiqon.openDashboard'));
    assert.ok(true, 'Wire @vscode/test-electron to execute this suite in CI');
  });
});
