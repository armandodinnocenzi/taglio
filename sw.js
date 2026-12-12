'use strict';
// Taglio per iPad: tutto in cache, così funziona anche senza internet (al campo, in pullman…)
const VERSION = 'taglio-v1';
const CORE = ['./', 'index.html', 'common.css', 'common.js', 'local.js', 'ai.js', 'draw.js', 'pitch.js', 'tactics.js',
  'manifest.webmanifest', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'ort/ort.webgpu.min.js', 'ort/ort-wasm-simd-threaded.jsep.mjs', 'ort/ort-wasm-simd-threaded.jsep.wasm'];
const BIG = ['models/yolov8s-seg.onnx'];   // il modello (47 MB) resta in cache tra un aggiornamento e l'altro
const MODEL_CACHE = 'taglio-models-v1';

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(CORE);
    const m = await caches.open(MODEL_CACHE);
    for (const u of BIG) if (!(await m.match(u))) { try { await m.add(u); } catch (err) {} }
  })());
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== MODEL_CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const hit = await caches.match(e.request, {ignoreSearch: true});
    if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok && u.pathname.endsWith('.onnx')) { const m = await caches.open(MODEL_CACHE); m.put(e.request, r.clone()); }
    return r;
  })());
});
