import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { normalizeCacheToken, buildProjectCacheKeys } from './projectCacheService.ts';
import { consumeLimit } from './usageLimits.ts';

describe('consumeLimit', () => {
  test('allows up to the limit, then blocks, per key', () => {
    assert.deepEqual([1, 2, 3].map(() => consumeLimit('a', 2, 1000)), [true, true, false]);
    assert.equal(consumeLimit('b', 2, 1000), true);
  });
  test('starts again after the window ends', async () => {
    assert.equal(consumeLimit('c', 1, 5), true);
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(consumeLimit('c', 1, 5), true);
  });
});

describe('project cache keys', () => {
  test('keep Indian-script names distinct', () => {
    assert.notEqual(normalizeCacheToken('गौर सिटी 150'), normalizeCacheToken('सेक्टर 150'));
    assert.equal(buildProjectCacheKeys({ language: 'hi', query: 'गौर सिटी' }).length, 1);
  });
  test('leave English names unchanged', () => {
    assert.equal(normalizeCacheToken('DLF The Camellias, Gurugram'), 'dlf the camellias gurugram');
  });
});
