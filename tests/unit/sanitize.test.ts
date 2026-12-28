import * as assert from 'assert';

/**
 * Mirrors ProjectCreator.sanitizeDartName logic for regression checks.
 */
function sanitizeDartName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+/, '')
      .replace(/_+/g, '_') || 'my_app'
  );
}

suite('sanitizeDartName', () => {
  test('simple name', () => {
    assert.strictEqual(sanitizeDartName('MyApp'), 'myapp');
  });

  test('spaces and dashes', () => {
    assert.strictEqual(sanitizeDartName('My Cool-App'), 'my_cool_app');
  });

  test('empty becomes default', () => {
    assert.strictEqual(sanitizeDartName('!!!'), 'my_app');
  });
});
