/* Shared transport for the two active Adventure entries. */
(function (root) {
  'use strict';

  const Priority = Object.freeze({ INTERFACE: -1, REQUIRED: 0, SCENE: 1, BACKGROUND: 2 });
  const build = root.ADVENTURE_BUILD || Object.freeze({
    commit: root.location?.pathname.match(/\b[0-9a-f]{40}\b/i)?.[0] || null,
    preview: false
  });

  function create({ limit = 4, fetchAsset = root.fetch?.bind(root), idleMs = 12000 } = {}) {
    const queue = [];
    const cooldown = new Map();
    let active = 0;
    let background = 0;
    let visual = 0;
    let scheduled = false;
    let wake;
    let peak = 0;
    let cacheHits = 0;

    function pump() {
      clearTimeout(wake);
      const now = Date.now();
      for (const [origin, until] of cooldown) if (until <= now) cooldown.delete(origin);
      queue.sort((a, b) => a.priority() - b.priority());
      while (active < limit) {
        const index = queue.findIndex(job => {
          if (cooldown.has(job.origin)) return false;
          const priority = job.priority();
          if (priority === Priority.INTERFACE) return visual === 0;
          return priority < Priority.BACKGROUND || background === 0;
        });
        if (index < 0) break;
        const [job] = queue.splice(index, 1);
        const priority = job.priority();
        const isBackground = priority === Priority.BACKGROUND;
        const isVisual = priority === Priority.INTERFACE;
        active++;
        peak = Math.max(peak, active);
        if (isBackground) background++;
        if (isVisual) visual++;
        transfer(job.url, job.idleMs).then(job.resolve, job.reject).finally(() => {
          active--;
          if (isBackground) background--;
          if (isVisual) visual--;
          schedule();
        });
      }
      const next = Math.min(...queue.map(job => cooldown.get(job.origin) || Infinity));
      if (next < Infinity) wake = setTimeout(schedule, Math.max(1, next - Date.now()));
    }

    function schedule() {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => { scheduled = false; pump(); });
    }

    async function transfer(url, deadline) {
      const abort = new AbortController();
      let timer;
      let timedOut = false;
      const refresh = () => {
        clearTimeout(timer);
        timer = setTimeout(() => { timedOut = true; abort.abort(); }, deadline);
      };
      refresh();
      try {
        const response = await fetchAsset(url, { signal: abort.signal, credentials: 'same-origin' });
        if (response.status === 429) {
          const value = response.headers.get('Retry-After');
          const retryMs = value && (/^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now());
          const origin = new URL(url).origin;
          const delay = Math.min(30000, Math.max(750, retryMs || 2000));
          cooldown.set(origin, Math.max(cooldown.get(origin) || 0, Date.now() + delay));
        }
        if (!response.ok) {
          await response.body?.cancel();
          throw Object.assign(new Error('HTTP ' + response.status), { status: response.status });
        }
        const reader = response.body?.getReader();
        if (!reader) return await response.blob();
        const chunks = [];
        try {
          while (true) {
            refresh();
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
          }
        } finally {
          reader.releaseLock();
        }
        return new Blob(chunks, { type: response.headers.get('content-type') || '' });
      } catch (error) {
        if (timedOut) throw new Error('timeout');
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }

    function download(url, options = {}) {
      return new Promise((resolve, reject) => {
        const priority = typeof options.priority === 'function' ? options.priority :
          () => options.priority ?? Priority.SCENE;
        queue.push({ url, origin: new URL(url).origin, priority, idleMs: options.idleMs || idleMs, resolve, reject });
        schedule();
      });
    }

    return { download, reprioritize: schedule, noteCacheHit: () => { cacheHits++; },
      metrics: () => ({ active, queued: queue.length, peak, limit, cacheHits }) };
  }

  const transport = create();
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function imageFromBlob(blob, keepUrl) {
    const image = new Image();
    const url = URL.createObjectURL(blob);
    let succeeded = false;
    try {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error('decode'));
        image.src = url;
      });
      if (!image.naturalWidth) throw new Error('decode');
      succeeded = true;
      return image;
    } finally {
      if (!keepUrl || !succeeded) URL.revokeObjectURL(url);
    }
  }

  let cachePromise;
  function versionedCache(url) {
    if (!root.caches || url.origin !== root.location?.origin || !url.searchParams.has('v')) return null;
    // Retry URLs bypass cached failures; only decoded, successful bytes are written.
    cachePromise ||= root.caches.open('balloon-v-adventure-assets-v1').catch(() => null);
    return cachePromise;
  }

  async function load(candidates, options, consume, tried = []) {
    let error;
    for (const [index, source] of candidates.entries()) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const url = new URL(source.url, root.location?.href);
        const cacheKey = url.href;
        const cache = await versionedCache(url);
        if (options.retry) url.searchParams.set('retry', options.retry);
        if (attempt) url.searchParams.set('asset-attempt', attempt);
        try {
          const saved = !attempt && !options.retry && await cache?.match(cacheKey).catch(() => null);
          if (saved) transport.noteCacheHit();
          const blob = saved ? await saved.blob() : await transport.download(url.href, options);
          const value = await consume(blob);
          if (!saved && cache && blob.size) {
            const response = new Response(blob, { headers: { 'content-type': blob.type } });
            await cache.put(cacheKey, response).catch(() => {});
          }
          tried.push({ url: url.href, result: 'ok', ...(saved ? { cache: true } : {}) });
          return { value, url: url.href, source: source.src };
        } catch (reason) {
          error = reason;
          tried.push({ url: url.href, result: error.message });
          // A known alternate filename is a better first response to a definitive 404.
          if (error.status === 404 && index + 1 < candidates.length) break;
          if (attempt === 0) await wait(350);
        }
      }
    }
    throw error || new Error('no asset source');
  }

  function candidates(path, alternates, resolve, version) {
    return [...new Set([path, ...(alternates || [])])].map(p => {
      const url = new URL(resolve(p), root.location?.href);
      url.searchParams.set('v', build.commit || version);
      return { src: 'relative', url: url.href };
    });
  }

  async function media(element, sources) {
    try {
      await load(sources, { priority: Priority.SCENE }, blob => new Promise((resolve, reject) => {
        if (element.src.startsWith('blob:')) URL.revokeObjectURL(element.src);
        const url = URL.createObjectURL(blob);
        const finish = (ready) => {
          element.removeEventListener('canplay', onReady);
          element.removeEventListener('error', onError);
          if (ready) resolve();
          else {
            URL.revokeObjectURL(url);
            reject(new Error('audio decode'));
          }
        };
        const onReady = () => finish(true);
        const onError = () => finish(false);
        element.addEventListener('canplay', onReady);
        element.addEventListener('error', onError);
        element.src = url;
        element.load();
      }));
      return true;
    } catch (error) {
      console.warn('[AssetPreload] 音樂載入失敗', sources[0]?.url, error.message);
      return false;
    }
  }

  const api = Object.freeze({ Priority, build, create, transport, candidates, load, imageFromBlob, media });
  root.AdventureAssetLoader = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
