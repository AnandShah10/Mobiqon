/**
 * Lightweight unit checks that do not require a VS Code host.
 * Run: npm run test:unit
 */
const assert = require('assert');
const path = require('path');
const fs = require('fs');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log('  ✓', name);
    passed++;
  } catch (e) {
    console.error('  ✗', name);
    console.error('   ', e.message);
    failed++;
  }
}

console.log('Mobiqon unit checks\n');

test('package.json has required fields', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
  assert.strictEqual(pkg.name, 'mobiqon');
  assert.strictEqual(pkg.publisher, 'AnandShah');
  assert.ok(pkg.contributes.commands.length > 0);
  assert.ok(pkg.contributes.viewsContainers.activitybar.length > 0);
});

test('icon files exist', () => {
  assert.ok(fs.existsSync(path.join(__dirname, '../resources/icons/mobiqon.svg')));
  assert.ok(fs.existsSync(path.join(__dirname, '../resources/icons/mobiqon.png')));
});

test('core source files exist', () => {
  const files = [
    'src/extension.ts',
    'src/diagnostics/EnvironmentDetector.ts',
    'src/diagnostics/EnvironmentTreeProvider.ts',
    'src/frameworks/FrameworkRegistry.ts',
    'src/project/ProjectDetector.ts',
    'src/devices/DeviceManager.ts',
    'src/ai/AiService.ts'
  ];
  for (const f of files) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', f)), 'Missing ' + f);
  }
});

test('EnvironmentTreeProvider does not use invalid ToolStatus', () => {
  const src = fs.readFileSync(
    path.join(__dirname, '../src/diagnostics/EnvironmentTreeProvider.ts'),
    'utf8'
  );
  assert.ok(!src.includes("'unknown'"), 'Should not use status unknown');
});

test('sanitizeDartName logic', () => {
  function sanitizeDartName(name) {
    return (
      name
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_')
        .replace(/^_+/, '')
        .replace(/_+/g, '_') || 'my_app'
    );
  }
  assert.strictEqual(sanitizeDartName('MyApp'), 'myapp');
  assert.strictEqual(sanitizeDartName('My Cool-App'), 'my_cool_app');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed > 0 ? 1 : 0);
