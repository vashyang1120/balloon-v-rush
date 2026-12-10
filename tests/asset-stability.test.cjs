'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { create, Priority } = require('../assets/adventure/asset-loader.js');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

test('queued time does not consume the transfer deadline and foreground is promoted', async () => {
  const starts = [];
  let release;
  const loader = create({ limit: 1, idleMs: 25, fetchAsset: async url => {
    starts.push(new URL(url).pathname);
    if (url.endsWith('/held')) await new Promise(resolve => {
      release = resolve;
    });
    return new Response(new ReadableStream({ start(stream) {
      stream.enqueue(new Uint8Array([1]));
      stream.close();
    }}));
  } });
  const first = loader.download('https://example.test/held', { idleMs: 2000, priority: Priority.REQUIRED });
  let priority = Priority.BACKGROUND;
  const later = loader.download('https://example.test/later', { priority: () => priority });
  const front = loader.download('https://example.test/front', { priority: Priority.SCENE });
  await wait(70);
  assert.deepEqual(starts, ['/held']);
  priority = Priority.REQUIRED;
  loader.reprioritize();
  release();
  await Promise.all([first, later, front]);
  assert.deepEqual(starts, ['/held', '/later', '/front']);
  assert.equal(loader.metrics().peak, 1);
});

test('an idle download times out while an active stream may exceed the deadline', async () => {
  const loader = create({ limit: 2, idleMs: 65, fetchAsset: async (url, { signal }) => {
    if (url.endsWith('/stalled')) return new Promise((_, reject) =>
      signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
    return new Response(new ReadableStream({ async start(stream) {
      for (let n = 0; n < 5; n++) {
        stream.enqueue(new Uint8Array([n]));
        await wait(25);
      }
      stream.close();
    }}));
  } });
  await Promise.all([
    assert.rejects(loader.download('https://example.test/stalled'), /timeout/),
    loader.download('https://example.test/progress').then(blob => assert.equal(blob.size, 5))
  ]);
});

test('429 honors Retry-After for that origin and leaves other origins usable', async () => {
  const arrivals = [];
  const loader = create({ limit: 1, fetchAsset: async url => {
    arrivals.push([new URL(url).hostname, Date.now()]);
    return url.endsWith('/limited') ?
      new Response('', { status: 429, headers: { 'Retry-After': '1' } }) : new Response('ready');
  } });
  const denied = loader.download('https://example.test/limited');
  const blocked = loader.download('https://example.test/retry');
  const other = loader.download('https://example.org/start');
  await assert.rejects(denied, /429/);
  await Promise.all([blocked, other]);
  assert.deepEqual(arrivals.map(([host]) => host), ['example.test', 'example.org', 'example.test']);
  assert.ok(arrivals[2][1] - arrivals[0][1] >= 950);
});

test('the transfer ceiling also stops a response that sends bytes indefinitely', async () => {
  const loader = create({ idleMs: 250, maxTransferMs: 90, fetchAsset: async (url, { signal }) => {
    return new Response(new ReadableStream({ start(stream) {
      const tick = setInterval(() => stream.enqueue(new Uint8Array([1])), 15);
      signal.addEventListener('abort', () => {
        clearInterval(tick);
        stream.error(signal.reason);
      }, { once: true });
    } }));
  } });
  await assert.rejects(loader.download('https://example.test/feed'), /timeout/);
});

test('lossless copies are preferred only for explicitly verified PNGs, with original fallback', () => {
  const { candidates, lossless } = require('../assets/adventure/asset-loader.js');
  const path = 'assets/adventure/hero/hero_sword_attack_v2_01.png';
  const original = p => 'https://example.test/' + p;
  const list = candidates(path, [path, 'fallback.png'], original, 'test');
  assert.equal(list.length, 3);
  assert.equal(new URL(list[0].url).pathname, '/' + lossless[path]);
  assert.equal(list[0].lossless, true);
  assert.equal(new URL(list[1].url).pathname, '/' + path);
  assert.equal(new URL(list[2].url).pathname, '/fallback.png');
  assert.equal(candidates('unlisted.png', [], original, 'test').length, 1);
});
