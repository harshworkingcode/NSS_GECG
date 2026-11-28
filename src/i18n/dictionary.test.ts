import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DICTIONARY } from './dictionary.ts';

function collectKeyPaths(obj: unknown, prefix = ''): string[] {
  if (Array.isArray(obj)) {
    return [`${prefix}[]::len=${obj.length}`];
  }
  if (obj && typeof obj === 'object') {
    const entries = Object.entries(obj as Record<string, unknown>);
    const paths: string[] = [];
    for (const [k, v] of entries) {
      const nextPrefix = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        paths.push(...collectKeyPaths(v, nextPrefix));
      } else if (Array.isArray(v)) {
        paths.push(`${nextPrefix}::len=${v.length}`);
        v.forEach((item, idx) => {
          if (item && typeof item === 'object') {
            paths.push(...collectKeyPaths(item, `${nextPrefix}[${idx}]`));
          } else {
            assert.equal(typeof item, 'string', `${nextPrefix}[${idx}] must be string`);
            assert.ok(String(item).trim().length > 0, `${nextPrefix}[${idx}] must be non-empty`);
          }
        });
      } else {
        assert.equal(typeof v, 'string', `${nextPrefix} must be string`);
        assert.ok(String(v).trim().length > 0, `${nextPrefix} must be non-empty`);
        paths.push(nextPrefix);
      }
    }
    return paths.sort();
  }
  return [prefix];
}

describe('Bilingual EN/HI dictionary parity', () => {
  it('maintains identical key structures and non-empty values across English and Hindi', () => {
    const enPaths = collectKeyPaths(DICTIONARY.en);
    const hiPaths = collectKeyPaths(DICTIONARY.hi);
    assert.deepEqual(enPaths, hiPaths);
    assert.ok(enPaths.length > 100, 'Dictionary should have comprehensive coverage');
  });
});
