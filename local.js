'use strict';
// Gestori "locali" della versione web: sostituiscono il programma in background di Windows.
const FILES = new Map();          // id → {file, url}
let FILE_ORDER = [];
const LS_KEY = 'taglio.settings';
const loadSettings = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch (e) { return {}; } };

function dataURLtoBlob(d) {
  const [h, b] = d.split(','), mime = (h.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
  const bin = atob(b), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], {type: mime});
}
function imageFromDataURL(d) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('immagine non valida')); im.src = d; });
}
function addFiles(list) {
  const ids = [];
  for (const f of list) {
    if (!f.type.startsWith('video/') && !/\.(mp4|m4v|mov|qt|webm)$/i.test(f.name)) continue;
    const id = 'f' + Math.random().toString(36).slice(2, 9);
    FILES.set(id, {file: f, url: URL.createObjectURL(f)});
    ids.push(id);
  }
  if (ids.length) FILE_ORDER = ids;
  return ids;
}

const LOCAL = {
  '/api/info': async () => ({settings: loadSettings(), recent: []}),
  '/api/settings': async b => { const s = {...loadSettings(), ...b}; try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch (e) {} return {ok: true}; },
  // scelta dei video dall'app File (anche più di uno: poi si passa dall'uno all'altro)
  '/api/pick': b => new Promise(res => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'video/*,.mp4,.mov,.m4v'; inp.multiple = true;
    inp.style.display = 'none'; document.body.appendChild(inp);
    inp.onchange = () => { const ids = addFiles(inp.files); inp.remove(); res({files: ids}); };
    inp.addEventListener('cancel', () => { inp.remove(); res({files: []}); });
    inp.click();
  }),
  '/api/probe': async b => {
    const f = FILES.get(b.path); if (!f) throw new Error('file non trovato');
    return {path: b.path, name: f.file.name, size: f.file.size, url: f.url, fps: null, duration: null};
  },
  '/api/siblings': async () => ({files: FILE_ORDER.slice()}),
  '/api/thumbs': async () => ({ready: false, never: true}),
  '/api/asset/upload': async b => ({id: b.data}),
  '/api/ai/status': async b => {
    if (b.start && AI.state === 'off') AI.load().catch(() => {});
    return {state: AI.state, device: AI.device, error: AI.error};
  },
  '/api/segment': async b => AI.segment(b.canvas || await imageFromDataURL(b.data)),
  '/api/analyze': async b => AI.analyze(b.canvas || await imageFromDataURL(b.data)),
  // screenshot: sull'iPad si apre "Condividi" (Salva immagine → Foto, oppure File); altrove si scarica
  '/api/screenshot': async b => {
    const blob = dataURLtoBlob(b.data), name = (b.name || 'Taglio') + '.png';
    const file = new File([blob], name, {type: 'image/png'});
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      try { await navigator.share({files: [file]}); return {path: name, shared: true}; }
      catch (e) { if (e.name === 'AbortError') return {path: name, cancelled: true}; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return {path: name};
  },
};
