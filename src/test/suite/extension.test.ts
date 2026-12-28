import * as assert from 'assert';
import * as vscode from 'vscode';

suite('Mobiqon Extension', () => {
  test('extension activates', async () => {
    // Publisher.name from package.json
    const ext = vscode.extensions.getExtension('AnandShah.mobiqon');
    // In development host the id may resolve after activation events
    if (ext) {
      await ext.activate();
      assert.ok(ext.isActive);
    } else {
      // Fallback: ensure core commands are registered after startup
      const cmds = await vscode.commands.getCommands(true);
      assert.ok(
        cmds.includes('mobiqon.openDashboard') || cmds.includes('mobiqon.refreshEnvironment'),
        'Expected Mobiqon commands to be registered'
      );
    }
  });

  test('mobiqon commands exist', async () => {
    const cmds = await vscode.commands.getCommands(true);
    const expected = [
      'mobiqon.openDashboard',
      'mobiqon.createProject',
      'mobiqon.refreshEnvironment',
      'mobiqon.openSettings'
    ];
    for (const c of expected) {
      assert.ok(cmds.includes(c), `Missing command: ${c}`);
    }
  });
});
