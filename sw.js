/* Service worker: lets A Game Before Time run with no connection.
   - install: saves the site page and the game's core files (code, art, fonts)
   - everything else under /game/ is saved the first time it is fetched
   - "Play offline" on the page asks for the rest (the sounds) in one go
   offline-files.json (tools/make_offline_manifest.py) lists the files and
   stamps BUILD below; a new build gets a new cache, and files that did not
   change are copied over from the old one instead of downloaded again. */
const BUILD = 'dev';
const PREFIX = 'agbt-';
const CACHE = PREFIX + BUILD;
const SHELL = ['/', '/index.html', '/favicon.svg', '/manifest.webmanifest', '/offline.js',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png', '/offline-files.json'];
const CONCURRENCY = 6;

const abs = p => new URL('/' + p.replace(/^\//, ''), self.location).href;
const manifest = () => fetch('/offline-files.json', { cache: 'no-store' }).then(r => r.json());

async function put(cache, url, res) { if (res && res.ok) await cache.put(url, res.clone()); return res; }

async function pool(items, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (i < items.length) { const it = items[i++]; await fn(it); }
  }));
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const m = await manifest();
    const cache = await caches.open(CACHE);
    const olds = (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== CACHE);
    let oldHashes = {}, oldCache = null;
    if (olds.length) {
      oldCache = await caches.open(olds[olds.length - 1]);
      const r = await oldCache.match('/offline-files.json');
      if (r) for (const f of (await r.json()).files) oldHashes[f.p] = f.h;
    }
    const reuse = async f => {
      if (!oldCache || oldHashes[f.p] !== f.h) return false;
      const r = await oldCache.match(abs(f.p));
      if (!r) return false;
      await cache.put(abs(f.p), r); return true;
    };
    const core = m.files.filter(f => f.core);
    await pool(core, async f => { if (!(await reuse(f))) await put(cache, abs(f.p), await fetch(abs(f.p))); });
    for (const u of SHELL) await put(cache, u, await fetch(u, { cache: 'no-store' }));
    // files already downloaded by an older build and unchanged stay available
    if (oldCache) await pool(m.files.filter(f => !f.core), reuse);
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

const managed = p => p === '/' || SHELL.includes(p) || p.startsWith('/game/');

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || req.headers.has('range') || !managed(url.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    // pages: try the network first so a new build shows up, fall back to the copy
    if (req.mode === 'navigate' || url.pathname === '/offline-files.json') {
      try { return await put(cache, req.mode === 'navigate' ? new URL(url.pathname, url).href : req, await fetch(req)); }
      catch (err) { if (hit) return hit; throw err; }
    }
    if (hit) return hit;
    return put(cache, req, await fetch(req));
  })());
});

async function status() {
  const m = await manifest().catch(() => null);
  const cache = await caches.open(CACHE);
  if (!m) return { build: BUILD, total: 0, have: 0, bytesLeft: 0 };
  let have = 0, left = 0;
  for (const f of m.files) { if (await cache.match(abs(f.p))) have++; else left += f.s; }
  return { build: BUILD, total: m.files.length, have, bytesLeft: left };
}

self.addEventListener('message', e => {
  const port = e.ports[0], say = m => port ? port.postMessage(m) : e.source && e.source.postMessage(m);
  if (e.data === 'status') e.waitUntil(status().then(say));
  if (e.data === 'download-all') e.waitUntil((async () => {
    const m = await manifest();
    const cache = await caches.open(CACHE);
    const todo = [];
    for (const f of m.files) if (!(await cache.match(abs(f.p)))) todo.push(f);
    const total = todo.reduce((n, f) => n + f.s, 0);
    let done = 0, failed = 0;
    say({ type: 'progress', done, total, failed });
    await pool(todo, async f => {
      try { await put(cache, abs(f.p), await fetch(abs(f.p))); done += f.s; } catch (err) { failed++; }
      say({ type: 'progress', done, total, failed });
    });
    say({ type: 'done', failed, ...(await status()) });
  })());
});
