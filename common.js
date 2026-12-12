'use strict';
// Funzioni condivise tra Visualizzatore ed Editor.
const Q = new URLSearchParams(location.search);
const T = Q.get('t') || '';
const $ = id => document.getElementById(id);

// Versione web (iPad): niente server, tutto succede nel browser. Le "chiamate" vanno ai gestori locali (local.js).
const WID = Math.random().toString(36).slice(2, 10);
async function api(path, body) {
  const h = LOCAL[path];
  if (!h) throw new Error('Funzione non disponibile su iPad');
  return h(body || {});
}
async function apiGet(path) { return api(path.split('?')[0], {}); }
const assetUrl = id => id;
const thumbsUrl = () => '';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function fmt(t, frac = true) {
  if (!isFinite(t)) t = 0;
  const neg = t < 0; t = Math.abs(t);
  const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t % 60), cs = Math.floor((t % 1) * 100);
  const p = n => String(n).padStart(2, '0');
  return (neg ? '-' : '') + (h ? h + ':' + p(m) : p(m)) + ':' + p(s) + (frac ? '.' + p(cs) : '');
}
function fmtSize(b) {
  if (b >= 1e9) return (b / 1e9).toFixed(2).replace('.', ',') + ' GB';
  if (b >= 1e6) return Math.round(b / 1e6) + ' MB';
  return Math.max(1, Math.round(b / 1e3)) + ' KB';
}
const fmtSec = s => (Math.round(s * 10) / 10).toFixed(1).replace('.', ',') + ' s';
const baseName = p => p.split(/[\\/]/).pop();
const dirName = p => p.replace(/[\\/][^\\/]*$/, '');

let _toastT;
function toast(msg, ms = 2600) {
  let el = $('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
  el.innerHTML = msg; el.classList.add('show');
  clearTimeout(_toastT); _toastT = setTimeout(() => el.classList.remove('show'), ms);
}
const isTyping = () => {
  const a = document.activeElement; if (!a) return false;
  if (a.isContentEditable) return true;
  return ['INPUT', 'SELECT', 'TEXTAREA'].includes(a.tagName) && !['checkbox', 'range', 'button'].includes(a.type);
};

// Rotella / trackpad. Restituisce lo spostamento e se arriva da una rotella del mouse a scatti.
function wheelInfo(e, invert) {
  const mult = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
  const dx = e.deltaX * mult, dy = e.deltaY * mult;
  const horiz = Math.abs(dx) > Math.abs(dy);
  const notch = !horiz && e.deltaX === 0 && (e.deltaMode !== 0 || (e.wheelDeltaY && Math.abs(e.wheelDeltaY) % 120 === 0 && Math.abs(dy) >= 50));
  let d = horiz ? dx : dy;
  if (invert) d = -d;
  return {d, notch, horiz};
}

// Ricerca nel video senza accodare decine di richieste: tiene solo l'ultima.
class Seeker {
  constructor(video) {
    this.v = video; this.pending = null;
    video.addEventListener('seeked', () => this._go());
  }
  seek(t) { this.pending = t; if (!this.v.seeking) this._go(); }
  _go() {
    if (this.pending == null || !this.v.src) return;
    const t = this.pending; this.pending = null;
    try { this.v.currentTime = t; } catch (e) {}
  }
  get busy() { return this.v.seeking || this.pending != null; }
}

// Il video si apre direttamente dal file scelto (Safari usa il motore video dell'iPad)
function attachSrc(video, url, timeout = 15000) {
  return new Promise((res, rej) => {
    let done = false;
    const ok = () => { if (done) return; if (!video.videoWidth) { fail(); return; } done = true; clean(); res(); };
    const fail = () => { if (done) return; done = true; clean(); rej(new Error('formato non supportato da Safari: usa MP4 o MOV (H.264 / HEVC)')); };
    const clean = () => { video.removeEventListener('loadeddata', ok); video.removeEventListener('error', fail); clearTimeout(tm); };
    video.addEventListener('loadeddata', ok); video.addEventListener('error', fail);
    const tm = setTimeout(fail, timeout);
    video.src = url; video.load();
  });
}
async function loadVideo(video, info) { await attachSrc(video, info.url); return {mode: 'direct'}; }
const prepLabel = () => '';
function keepAlive() {}

// Niente zoom della pagina con Ctrl+rotella / pizzico / Ctrl +-
window.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, {passive: false});
window.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) e.preventDefault(); });
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => e.preventDefault());
