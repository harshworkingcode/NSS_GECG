import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildResponsiveImageSources,
  isLowBandwidthConnection,
  paginateList,
  QueryCache,
  resolveAdaptivePageSize,
} from './performance';

test('QueryCache stores values within TTL and expires them afterwards', () => {
  const cache = new QueryCache(10);
  cache.set('activities:10', [{ id: '1' }], 5000, 1000);

  assert.deepEqual(cache.get('activities:10', 3000), [{ id: '1' }]);
  assert.equal(cache.get('activities:10', 6001), undefined);
});

test('QueryCache deduplicates concurrent in-flight fetches and supports prefix invalidation', async () => {
  const cache = new QueryCache(10);
  let calls = 0;

  const fetcher = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 10));
    return ['a', 'b'];
  };

  const [r1, r2] = await Promise.all([
    cache.getOrFetch('events:6', 60_000, fetcher),
    cache.getOrFetch('events:6', 60_000, fetcher),
  ]);

  assert.equal(calls, 1);
  assert.deepEqual(r1, ['a', 'b']);
  assert.deepEqual(r2, ['a', 'b']);

  const r3 = await cache.getOrFetch('events:6', 60_000, fetcher);
  assert.equal(calls, 1);
  assert.deepEqual(r3, ['a', 'b']);

  cache.invalidate('events:');
  assert.equal(cache.get('events:6'), undefined);
});

test('QueryCache evicts oldest entry when maxEntries is reached', () => {
  const cache = new QueryCache(2);
  cache.set('k1', 1, 10_000, 100);
  cache.set('k2', 2, 10_000, 100);
  cache.set('k3', 3, 10_000, 100);

  assert.equal(cache.size(), 2);
  assert.equal(cache.get('k1', 100), undefined);
  assert.equal(cache.get('k2', 100), 2);
  assert.equal(cache.get('k3', 100), 3);
});

test('paginateList slices items and reports remaining count accurately', () => {
  const items = [1, 2, 3, 4, 5, 6, 7];
  const p1 = paginateList(items, 3);
  assert.deepEqual(p1.visibleItems, [1, 2, 3]);
  assert.equal(p1.visibleCount, 3);
  assert.equal(p1.totalItems, 7);
  assert.equal(p1.hasMore, true);
  assert.equal(p1.remainingCount, 4);

  const p2 = paginateList(items, 10);
  assert.equal(p2.visibleCount, 7);
  assert.equal(p2.hasMore, false);
  assert.equal(p2.remainingCount, 0);
});

test('buildResponsiveImageSources maps local asset JPEGs to WebP & JPEG srcSets and leaves external URLs intact', () => {
  const local = buildResponsiveImageSources('/src/assets/images/hero_nss_service_1795836423855.jpg');
  assert.equal(local.isOptimizedLocalAsset, true);
  assert.equal(
    local.webpSrcSet,
    '/src/assets/images/hero_nss_service_1795836423855-640w.webp 640w, /src/assets/images/hero_nss_service_1795836423855.webp 1280w'
  );
  assert.equal(
    local.jpegSrcSet,
    '/src/assets/images/hero_nss_service_1795836423855-640w.jpg 640w, /src/assets/images/hero_nss_service_1795836423855.jpg 1280w'
  );

  const remote = buildResponsiveImageSources('https://example.org/photo.jpg');
  assert.equal(remote.isOptimizedLocalAsset, false);
  assert.equal(remote.fallbackSrc, 'https://example.org/photo.jpg');
  assert.equal(remote.webpSrcSet, undefined);
});

test('isLowBandwidthConnection & resolveAdaptivePageSize reduce payload on slow connections', () => {
  assert.equal(isLowBandwidthConnection({ saveData: true }), true);
  assert.equal(isLowBandwidthConnection({ effectiveType: '3g' }), true);
  assert.equal(isLowBandwidthConnection({ effectiveType: '4g', saveData: false }), false);

  assert.equal(resolveAdaptivePageSize(6, { saveData: true }), 3);
  assert.equal(resolveAdaptivePageSize(6, { effectiveType: '4g' }), 6);
});
