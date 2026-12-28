import * as assert from 'assert';
import { FrameworkRegistry } from '../../src/frameworks/FrameworkRegistry';

suite('FrameworkRegistry', () => {
  test('loads expected adapters', () => {
    const reg = FrameworkRegistry.getInstance();
    const ids = reg.ids().sort();
    assert.ok(ids.includes('flutter'));
    assert.ok(ids.includes('android'));
    assert.ok(ids.includes('react-native'));
    assert.ok(ids.includes('expo'));
    assert.ok(ids.includes('maui'));
    assert.ok(ids.includes('ios'));
  });

  test('get returns adapter by id', () => {
    const reg = FrameworkRegistry.getInstance();
    const flutter = reg.get('flutter');
    assert.ok(flutter);
    assert.strictEqual(flutter!.id, 'flutter');
    assert.ok(flutter!.supportedPlatforms.includes('android'));
  });

  test('getByFrameworkId maps project ids', () => {
    const reg = FrameworkRegistry.getInstance();
    assert.strictEqual(reg.getByFrameworkId('react-native')?.id, 'react-native');
    assert.strictEqual(reg.getByFrameworkId('flutter')?.id, 'flutter');
  });
});
