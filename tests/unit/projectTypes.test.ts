/**
 * Lightweight structural tests for pure helpers.
 * Full VS Code integration tests require @vscode/test-electron in CI.
 */
import * as assert from 'assert';
import { PROJECT_TEMPLATES, templatesForFramework, getTemplate } from '../../src/project/templates';

suite('Project templates', () => {
  test('catalog is non-empty', () => {
    assert.ok(PROJECT_TEMPLATES.length > 0);
  });

  test('templatesForFramework returns only matching framework', () => {
    const flutter = templatesForFramework('flutter');
    assert.ok(flutter.length > 0);
    assert.ok(flutter.every(t => t.framework === 'flutter'));
  });

  test('getTemplate finds known id', () => {
    const t = getTemplate('flutter-empty');
    assert.ok(t);
    assert.strictEqual(t!.id, 'flutter-empty');
  });

  test('getTemplate returns undefined for unknown', () => {
    assert.strictEqual(getTemplate('does-not-exist'), undefined);
  });
});
