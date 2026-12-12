'use strict';
// Motore di disegno per la videoanalisi (lavagna sul fotogramma).
// Le forme usano coordinate normalizzate (0..1) rispetto al fotogramma, così valgono a qualsiasi risoluzione.

const PALETTE = [['#ffd60a', 'Giallo'], ['#ff3b30', 'Rosso'], ['#ffffff', 'Bianco'], ['#32ade6', 'Azzurro'], ['#34c759', 'Verde'], ['#111111', 'Nero']];
const WIDTHS = [0.0035, 0.006, 0.0105];
const TEXT_SIZES = [0.014, 0.019, 0.027];
const ICON = {
  pointer: '<path d="M5 3l13 7-6 1.5L9.5 18z" fill="currentColor" stroke="none"/>',
  pen: '<path d="M4 20c3-1 4-4 6-7s5-7 8-8c1 2-1 5-4 8s-6 5-10 7z"/>',
  arrow: '<path d="M4 20L19 5M10 5h9v9"/>',
  darrow: '<path d="M4 20l2.5-2.5M9 15l2.5-2.5M14 10l2-2M11 5h8v8"/>',
  carrow: '<path d="M4 19c1-8 6-12 14-12"/><path d="M14 3l4 4-4 4"/>',
  line: '<path d="M4 20L20 4"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>',
  spot: '<ellipse cx="12" cy="17" rx="8.5" ry="3.2"/><path d="M12 13V4"/><circle cx="12" cy="4" r="1.2" fill="currentColor"/>',
  rect: '<rect x="4" y="6" width="16" height="12" rx="1.5"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 8"/>',
  eraser: '<path d="M8 20h12M5.5 15.5l9-9a2 2 0 0 1 2.8 0l1.2 1.2a2 2 0 0 1 0 2.8L11 18H8z"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  ai: '<circle cx="9" cy="6" r="2.2"/><path d="M5.5 20l1.5-7 2-2 2.5 2 1.5 7"/><path d="M14 9h7M14 13h5M14 17h7"/>',
  players: '<circle cx="12" cy="4.6" r="2.2"/><path d="M12 7.5v6M8.3 10h7.4M12 13.5l-2.6 3.6M12 13.5l2.6 3.6"/><ellipse cx="12" cy="19.6" rx="7" ry="2.2"/>',
  goalglove: '<path d="M2.5 19V5.5h19V19"/><path d="M2.5 10h19M2.5 14.5h19M7.2 5.5V19M11.9 5.5V19M16.6 5.5V19" stroke-width="1" opacity=".45"/><path d="M9.3 18.5v-5.2a1.05 1.05 0 0 1 2.1 0v-1.1a1.05 1.05 0 0 1 2.1 0v.6a1.05 1.05 0 0 1 2.1 0v1.6l.7-.6a1 1 0 0 1 1.4 1.4l-1.9 2.4c-.6 1-1.6 1.6-2.9 1.6h-1.6c-1.1 0-2-.8-2-1.9z" fill="currentColor" stroke-width="1.2"/>',
  halfglove: '<rect x="2.5" y="2.5" width="19" height="19" rx="1"/><path d="M6.5 2.5v4.5h11V2.5M9.5 2.5v1.8h5V2.5" stroke-width="1.3"/><path d="M8 21.5a4 4 0 0 1 8 0" stroke-width="1.3"/><g transform="translate(1.6 -2.2) scale(.8)"><path d="M9.3 18.5v-5.2a1.05 1.05 0 0 1 2.1 0v-1.1a1.05 1.05 0 0 1 2.1 0v.6a1.05 1.05 0 0 1 2.1 0v1.6l.7-.6a1 1 0 0 1 1.4 1.4l-1.9 2.4c-.6 1-1.6 1.6-2.9 1.6h-1.6c-1.1 0-2-.8-2-1.9z" fill="currentColor" stroke-width="1.3"/></g>',
  ballspeed: '<circle cx="15" cy="12" r="6.2"/><path d="M15 8.2l2.6 1.9-1 3h-3.2l-1-3z" fill="currentColor" stroke-width="1"/><path d="M2 8.5h5M1 12h6M2 15.5h5"/>',
  clone: '<circle cx="7" cy="5" r="2"/><path d="M7 8v6M4.5 10.5h5M7 14l-2 4M7 14l2 4"/><g stroke-dasharray="2 2" opacity=".75"><circle cx="18" cy="5" r="2"/><path d="M18 8v6M15.5 10.5h5M18 14l-2 4M18 14l2 4"/></g><path d="M9 20.5h6" stroke-dasharray="1.6 1.8"/>',
  chain: '<ellipse cx="4.5" cy="17" rx="2.6" ry="1.2"/><ellipse cx="12" cy="13" rx="2.6" ry="1.2"/><ellipse cx="19.5" cy="17" rx="2.6" ry="1.2"/><path d="M6.8 16.3l2.9-2.4M14.3 13.7l2.9 2.4"/><path d="M4.5 15.5v-4M12 11.5v-4M19.5 15.5v-4" opacity=".6"/>',
  zone: '<path d="M3 8l6-2 6 2 6-2M3 18l6-2 6 2 6-2"/><path d="M3 8l6-2 6 2 6-2v10l-6 2-6-2-6 2z" fill="currentColor" opacity=".25" stroke="none"/>',
  light: '<path d="M9.5 2h5l4.5 16h-14z" fill="currentColor" opacity=".25" stroke="none"/><path d="M9.5 2L5 18M14.5 2L19 18"/><ellipse cx="12" cy="19" rx="7" ry="2.2"/>',
  gesture: '<circle cx="13" cy="4" r="2"/><path d="M12 7l-3 5 4 2-1 6M9 12l-4 1M13 14l5 1 2-4M11 7l5 1"/><path d="M2 20h4" opacity=".6"/>',
  follow: '<ellipse cx="6" cy="18" rx="3.4" ry="1.4" opacity=".45"/><ellipse cx="17" cy="18" rx="3.4" ry="1.4"/><path d="M9.5 18h3.5" stroke-dasharray="1.6 1.8"/><circle cx="17" cy="5" r="2"/><path d="M17 8v6M14.5 10.5h5"/>',
  clip: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/><path d="M7 10.5v3M7 12h5" stroke-width="1.6"/>',
  side: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16M13 12h5M16 9.5L18.5 12 16 14.5"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  clear: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
};
const TOOL_INFO = {
  pointer: ['Seleziona e sposta', 'V'], pen: ['Penna libera', '1'], arrow: ['Freccia (passaggio)', '2'],
  darrow: ['Freccia tratteggiata (movimento)', '3'], carrow: ['Freccia curva a mano', '4'], line: ['Linea', '5'],
  ellipse: ['Cerchio', '6'], spot: ['Evidenzia giocatore', '7'], rect: ['Zona', '8'], text: ['Testo', '9'],
  eraser: ['Gomma: clic su un disegno per toglierlo', 'X'],
  clone: ['Copia giocatore: clicca un giocatore e trascina la copia dove dovrebbe stare', 'D'],
  chain: ['Linea tra giocatori: clicca i giocatori uno dopo l\'altro, Invio o doppio clic per finire', 'U'],
  zone: ['Spazio tra due linee: clicca i giocatori della prima linea, Invio, poi quelli della seconda, Invio', 'Z'],
  light: ['Riflettore: luce dall\'alto sul giocatore cliccato', 'R'],
};
// Strumenti "speciali" (copia giocatore, linee collegate, riflettore…): la logica è in tactics.js
const SKETCH_PLUGINS = {};
const iconSvg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
const headLen = lw => Math.max(lw * 3.6, 13);
function arrowHead(ctx, from, tip, lw) {
  const L = headLen(lw), ang = Math.atan2(tip[1] - from[1], tip[0] - from[0]), w = 0.48;
  ctx.beginPath();
  ctx.moveTo(tip[0], tip[1]);
  ctx.lineTo(tip[0] - L * Math.cos(ang - w), tip[1] - L * Math.sin(ang - w));
  ctx.lineTo(tip[0] - L * 0.72 * Math.cos(ang), tip[1] - L * 0.72 * Math.sin(ang));
  ctx.lineTo(tip[0] - L * Math.cos(ang + w), tip[1] - L * Math.sin(ang + w));
  ctx.closePath(); ctx.fill();
}
function smoothPath(ctx, pts) {
  ctx.beginPath();
  if (!pts.length) return;
  ctx.moveTo(pts[0][0], pts[0][1]);
  if (pts.length < 3) { pts.slice(1).forEach(p => ctx.lineTo(p[0], p[1])); if (pts.length === 1) ctx.lineTo(pts[0][0] + .01, pts[0][1]); return; }
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]);
}
function trimEnd(pts, len) {
  // accorcia la polilinea di 'len' pixel dalla fine; restituisce [puntiAccorciati, base]
  let acc = 0;
  for (let i = pts.length - 1; i > 0; i--) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (acc + d >= len) {
      const k = (len - acc) / d, base = [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k];
      return [pts.slice(0, i).concat([base]), base];
    }
    acc += d;
  }
  return [[pts[0]], pts[0]];
}
const textFont = px => `700 ${px}px "Segoe UI Variable Display","Segoe UI",system-ui,sans-serif`;
let _measureCtx;
function textBox(s, W, H) {
  _measureCtx = _measureCtx || document.createElement('canvas').getContext('2d');
  const px = s.size * H; _measureCtx.font = textFont(px);
  const lines = String(s.s).split('\n');
  const tw = Math.max(...lines.map(l => _measureCtx.measureText(l).width));
  const pad = px * 0.32;
  return {x: s.p[0] * W, y: s.p[1] * H, w: tw + pad * 2, h: lines.length * px * 1.22 + pad * 1.2, px, pad, lines};
}

function drawShapes(ctx, arr, W, H, sk) {
  for (const s of arr || []) {
    if (s._hidden) continue;
    ctx.save();
    const lw = Math.max(1, (s.w || 0.006) * H);
    ctx.lineWidth = lw; ctx.strokeStyle = s.c; ctx.fillStyle = s.c; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = lw * 1.4; ctx.shadowOffsetY = lw * 0.3;
    const P = q => [q[0] * W, q[1] * H];
    switch (s.t) {
      case 'pen': smoothPath(ctx, s.pts.map(P)); ctx.stroke(); break;
      case 'carrow': {
        const pts = s.pts.map(P); if (pts.length < 2) break;
        const tip = pts[pts.length - 1], [tr, base] = trimEnd(pts, headLen(lw) * 0.7);
        smoothPath(ctx, tr); ctx.stroke();
        const [, from] = trimEnd(pts, headLen(lw) * 1.6);
        arrowHead(ctx, from, tip, lw); break;
      }
      case 'arrow': case 'darrow': case 'line': {
        const a = P(s.a), b = P(s.b), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2) break;
        const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, cut = s.t === 'line' ? 0 : headLen(lw) * 0.7;
        if (s.t === 'darrow' || s.dash) ctx.setLineDash([lw * 2.2, lw * 2.1]);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0] - ux * cut, b[1] - uy * cut); ctx.stroke();
        ctx.setLineDash([]);
        if (s.t !== 'line') arrowHead(ctx, a, b, lw);
        break;
      }
      case 'ellipse': {
        const a = P(s.a), b = P(s.b);
        ctx.beginPath(); ctx.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(1, Math.abs(b[0] - a[0]) / 2), Math.max(1, Math.abs(b[1] - a[1]) / 2), 0, 0, Math.PI * 2); ctx.stroke(); break;
      }
      case 'rect': {
        const a = P(s.a), b = P(s.b), x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
        ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = rgba(s.c, .2); ctx.fillRect(x, y, w, h); ctx.restore();
        ctx.strokeRect(x, y, w, h); break;
      }
      case 'poly': {
        if (!s.pts || s.pts.length < 3) break;
        ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = rgba(s.c, s.alpha || .2);
        ctx.beginPath(); s.pts.map(P).forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.restore();
        break;
      }
      case 'spot': if (s.fine) {
        const a = P(s.a), b = P(s.b), rx = Math.max(6, Math.hypot(b[0] - a[0], b[1] - a[1])), ry = rx * 0.34;
        ctx.lineWidth = Math.max(1.4, lw * .75);
        ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = rgba(s.c, .16);
        ctx.beginPath(); ctx.ellipse(a[0], a[1], rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.ellipse(a[0], a[1], rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        break;
      } else {
        const a = P(s.a), b = P(s.b), rx = Math.max(8, Math.hypot(b[0] - a[0], b[1] - a[1])), ry = rx * 0.36;
        ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = rgba(s.c, .28);
        ctx.beginPath(); ctx.ellipse(a[0], a[1], rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.ellipse(a[0], a[1], rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.save(); ctx.globalAlpha = .55; ctx.lineWidth = lw * .6;
        ctx.beginPath(); ctx.ellipse(a[0], a[1], rx * 1.28, ry * 1.28, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        break;
      }
      case 'text': {
        const bx = textBox(s, W, H);
        ctx.shadowColor = 'transparent';
        if (s.bg !== false) {
          ctx.fillStyle = 'rgba(8,9,11,.72)';
          ctx.beginPath(); ctx.roundRect(bx.x, bx.y, bx.w, bx.h, bx.px * 0.22); ctx.fill();
        }
        ctx.fillStyle = s.c; ctx.font = textFont(bx.px); ctx.textBaseline = 'top';
        if (s.bg === false) { ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = bx.px * .15; }
        bx.lines.forEach((l, i) => ctx.fillText(l, bx.x + bx.pad, bx.y + bx.pad * 0.7 + i * bx.px * 1.22));
        break;
      }
      case 'cloneimg': {
        const im = sk && sk.img(s.id);
        ctx.shadowColor = 'transparent'; ctx.globalAlpha = .75;
        if (im && im.complete && im.naturalWidth) ctx.drawImage(im, s.p[0] * W, s.p[1] * H, s.wN * W, s.wN * W / s.ar);
        break;
      }
      case 'cloneline': {
        const o = P(s.o), f = P(s.f), rx = Math.max(6, s.r * W), ry = rx * 0.34;
        ctx.lineWidth = Math.max(1.4, lw * .7);
        ctx.setLineDash([lw * 1.8, lw * 1.8]); ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(f[0], f[1]); ctx.stroke(); ctx.setLineDash([]);
        ctx.save(); ctx.globalAlpha = .55; ctx.beginPath(); ctx.ellipse(o[0], o[1], rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = rgba(s.c, .18); ctx.beginPath(); ctx.ellipse(f[0], f[1], rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.ellipse(f[0], f[1], rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        break;
      }
      case 'chain': case 'zone': {
        const pts = s.pts.map(P), rs = s.rs || [], n = s.t === 'zone' ? (s.n || pts.length) : pts.length;
        const groups = s.t === 'zone' ? [pts.slice(0, n), pts.slice(n)] : [pts];
        const ord = g => g.slice().sort((a, b) => a[0] - b[0]);
        if (s.t === 'zone' && groups[1].length) {
          const A = ord(groups[0]), B = ord(groups[1]).reverse();
          ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = rgba(s.c, .2);
          ctx.beginPath(); A.concat(B).forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill(); ctx.restore();
        }
        ctx.lineWidth = Math.max(1.4, lw * .8);
        for (const g of groups) {
          const gg = s.t === 'zone' ? ord(g) : g;
          if (gg.length > 1) { ctx.beginPath(); gg.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); }
        }
        pts.forEach((q, i) => {
          const rx = Math.max(6, (rs[i] || 0.012) * W), ry = rx * 0.34;
          ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = rgba(s.c, .18); ctx.beginPath(); ctx.ellipse(q[0], q[1], rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          ctx.beginPath(); ctx.ellipse(q[0], q[1], rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        });
        break;
      }
      case 'skel': {   // scheletro (analisi del gesto): s.k = [[x,y,score]...] in coordinate normalizzate
        const K = s.k, ok = i => K[i] && K[i][2] > 0.3;
        ctx.lineWidth = Math.max(1.5, lw * .8); ctx.shadowBlur = 3;
        for (const [i, j, col] of SKEL_LINKS) if (ok(i) && ok(j)) { ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(K[i][0] * W, K[i][1] * H); ctx.lineTo(K[j][0] * W, K[j][1] * H); ctx.stroke(); }
        ctx.fillStyle = '#fff';
        K.forEach((q, i) => { if (ok(i) && i !== 17) { ctx.beginPath(); ctx.arc(q[0] * W, q[1] * H, Math.max(2, lw * .55), 0, Math.PI * 2); ctx.fill(); } });
        break;
      }
      case 'img': {
        const im = sk && sk.img(s.id);
        ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 12;
        if (im && im.complete && im.naturalWidth) ctx.drawImage(im, s.p[0] * W, s.p[1] * H, s.wN * W, s.wN * W / s.ar);
        break;
      }
    }
    ctx.restore();
  }
}

// collegamenti dello scheletro (Halpe 26 punti): sinistra azzurro, destra arancio, centro bianco
const SKEL_LINKS = [[17, 18, '#fff'], [18, 19, '#fff'], [18, 5, '#32ade6'], [18, 6, '#ff9f0a'], [5, 7, '#32ade6'], [7, 9, '#32ade6'], [6, 8, '#ff9f0a'], [8, 10, '#ff9f0a'],
  [19, 11, '#32ade6'], [19, 12, '#ff9f0a'], [11, 13, '#32ade6'], [13, 15, '#32ade6'], [12, 14, '#ff9f0a'], [14, 16, '#ff9f0a'],
  [15, 24, '#32ade6'], [15, 20, '#32ade6'], [20, 22, '#32ade6'], [16, 25, '#ff9f0a'], [16, 21, '#ff9f0a'], [21, 23, '#ff9f0a'], [0, 17, '#fff']];

// Riflettore: tutto un po' più scuro, tranne un cono di luce che scende dall'alto sul giocatore
function drawLights(ctx, lights, W, H) {
  if (!lights.length) return;
  const c = document.createElement('canvas'), k = ctx.getTransform().a || 1;
  c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k));
  const g = c.getContext('2d'); g.scale(k, k);
  g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, W, H);
  const cone = (gc, s) => {
    const x = s.a[0] * W, y = s.a[1] * H, rx = Math.max(10, Math.hypot((s.b[0] - s.a[0]) * W, (s.b[1] - s.a[1]) * H)), ry = rx * .34, w0 = rx * .45;
    gc.beginPath(); gc.moveTo(x - w0, 0); gc.lineTo(x + w0, 0); gc.lineTo(x + rx, y); gc.ellipse(x, y, rx, ry, 0, 0, Math.PI); gc.closePath();
    return {x, y, rx, ry};
  };
  g.globalCompositeOperation = 'destination-out';
  for (const s of lights) { cone(g, s); g.fillStyle = '#000'; g.fill(); }
  ctx.save(); ctx.drawImage(c, 0, 0, W, H);
  for (const s of lights) {
    const k = cone(ctx, s), gr = ctx.createLinearGradient(0, 0, 0, k.y);
    gr.addColorStop(0, 'rgba(255,252,235,.28)'); gr.addColorStop(1, 'rgba(255,252,235,.06)');
    ctx.fillStyle = gr; ctx.fill();
    ctx.fillStyle = 'rgba(255,252,235,.3)'; ctx.beginPath(); ctx.ellipse(k.x, k.y, k.rx, k.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = Math.max(1.4, (s.w || .006) * H * .6); ctx.strokeStyle = rgba(s.c || '#ffffff', .85); ctx.stroke();
  }
  ctx.restore();
}
// Una forma "composta" diventa più pezzi: quelli che passano dietro ai giocatori e quelli sempre sopra
function expandShapes(arr) {
  const out = [];
  for (const s of arr) {
    if (s._hidden) continue;
    if (s.t === 'clone') {
      const f = [s.p[0] + s.foot[0] * s.wN, s.p[1] + s.foot[1] * s.wN * s.kh];
      out.push({t: 'cloneline', o: s.o, f, r: s.r, c: s.c, w: s.w});
      out.push({t: 'cloneimg', id: s.id, p: s.p, wN: s.wN, ar: s.ar});
      if (s.lbl) out.push({t: 'text', p: [(s.o[0] + f[0]) / 2 + .006, (s.o[1] + f[1]) / 2 + .01], s: s.lbl, c: '#fff', size: TEXT_SIZES[0], bg: true});
    } else if ((s.t === 'chain' || s.t === 'zone') && s.lbls) {
      out.push(s);
      s.lbls.forEach(l => l && out.push({t: 'text', p: l.p, s: l.s, c: '#fff', size: TEXT_SIZES[0], bg: true}));
    } else out.push(s);
  }
  return out;
}
const isTop = s => s.t === 'text' || s.t === 'img' || s.t === 'cloneimg';
// Disegna tutti i livelli: riflettori sotto, poi linee (dietro ai giocatori con la maschera AI), poi testi e immagini
function paintLayers(c, layers, W, H, sk, mask, maskRect) {
  const all = [].concat(...layers.map(a => a || []));
  const lights = all.filter(s => s.t === 'light' && !s._hidden);
  const ex = expandShapes(all.filter(s => s.t !== 'light'));
  const hasMask = mask && mask.complete && mask.naturalWidth;
  // con il riflettore la maschera dei giocatori va applicata solo alle linee (non all'ombra del riflettore)
  let g = c, off = null;
  if (lights.length && hasMask) {
    off = document.createElement('canvas'); off.width = c.canvas.width; off.height = c.canvas.height;
    g = off.getContext('2d'); g.setTransform(c.getTransform());
  }
  drawLights(c, lights, W, H);
  drawShapes(g, ex.filter(s => !isTop(s)), W, H, sk);
  if (hasMask) {
    const r = maskRect || [0, 0, W, H];
    g.save(); g.globalCompositeOperation = 'destination-out'; g.drawImage(mask, r[0], r[1], r[2], r[3]); g.restore();
  }
  if (off) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(off, 0, 0); c.restore(); }
  drawShapes(c, ex.filter(isTop), W, H, sk);
}

function shapeBox(s, W, H) {
  // riquadro in pixel [x0,y0,x1,y1]
  const P = q => [q[0] * W, q[1] * H];
  const lw = (s.w || 0.006) * H;
  if (s.pts) { const ps = s.pts.map(P); const xs = ps.map(p => p[0]), ys = ps.map(p => p[1]); return [Math.min(...xs) - lw, Math.min(...ys) - lw, Math.max(...xs) + lw, Math.max(...ys) + lw]; }
  if (s.t === 'text') { const b = textBox(s, W, H); return [b.x, b.y, b.x + b.w, b.y + b.h]; }
  if (s.t === 'img' || s.t === 'clone') return [s.p[0] * W, s.p[1] * H, (s.p[0] + s.wN) * W, s.p[1] * H + s.wN * W / s.ar];
  if (s.t === 'skel') { const k = s.k.filter(q => q[2] > .3); const xs = k.map(q => q[0] * W), ys = k.map(q => q[1] * H); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
  if (s.t === 'spot' || s.t === 'light') { const a = P(s.a), b = P(s.b), rx = Math.max(8, Math.hypot(b[0] - a[0], b[1] - a[1])) * 1.28, ry = rx * 0.36; return [a[0] - rx, a[1] - ry, a[0] + rx, a[1] + ry]; }
  const a = P(s.a), b = P(s.b);
  return [Math.min(a[0], b[0]) - lw, Math.min(a[1], b[1]) - lw, Math.max(a[0], b[0]) + lw, Math.max(a[1], b[1]) + lw];
}
function distSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  let t = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0; t = clamp(t, 0, 1);
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function hitShape(s, p, W, H) {
  const P = q => [q[0] * W, q[1] * H], q = P(p), tol = 9 + (s.w || 0.006) * H;
  if (s.pts) { const ps = s.pts.map(P); for (let i = 1; i < ps.length; i++) if (distSeg(q, ps[i - 1], ps[i]) < tol) return true; return ps.length === 1 && Math.hypot(q[0] - ps[0][0], q[1] - ps[0][1]) < tol; }
  if (['arrow', 'darrow', 'line'].includes(s.t)) return distSeg(q, P(s.a), P(s.b)) < tol;
  const b = shapeBox(s, W, H);
  return q[0] >= b[0] - 4 && q[0] <= b[2] + 4 && q[1] >= b[1] - 4 && q[1] <= b[3] + 4;
}
function moveShape(s, o, dx, dy) {
  const m = q => [q[0] + dx, q[1] + dy];
  if (o.pts) s.pts = o.pts.map(m);
  if (o.a) s.a = m(o.a);
  if (o.b) s.b = m(o.b);
  if (o.p) s.p = m(o.p);
}

class Sketch {
  // cb: layers() -> array di liste da disegnare; editable(create) -> lista modificabile o null;
  //     canDraw() ; before() ; after() ; onClick(e) ; onEmpty(e, fase, mosso)
  constructor(canvas, cb) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.cb = cb;
    this.tool = 'pen'; this.color = PALETTE[0][0]; this.wi = 1;
    this.temp = null; this.sel = null; this.mode = null; this.start = null;
    this.imgs = new Map(); this.W = 10; this.H = 10; this.dpr = 1; this.textEl = null;
    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerup', e => this.up(e));
    canvas.addEventListener('pointercancel', e => this.up(e));
    canvas.addEventListener('dblclick', e => this.dbl(e));
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }
  setSize(w, h) {
    this.dpr = window.devicePixelRatio || 1; this.W = w; this.H = h;
    this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.render();
  }
  setTool(t) { this.commitText(); if (this.tool !== t && SKETCH_PLUGINS[this.tool] && SKETCH_PLUGINS[this.tool].cancel) SKETCH_PLUGINS[this.tool].cancel(this); this.tool = t; if (SKETCH_PLUGINS[t] && !this.mask && this.cb.needMask && this.cb.canDraw()) this.cb.needMask(); if (t !== 'pointer') this.sel = null; this.cv.dataset.tool = t; this.render(); this.onToolChange && this.onToolChange(); }
  img(id) {
    let im = this.imgs.get(id);
    if (!im) { im = new Image(); im.onload = () => this.render(); im.src = String(id).startsWith('data:') ? id : assetUrl(id); this.imgs.set(id, im); }
    return im;
  }
  loadImg(id) {
    const im = this.img(id);
    return im.complete && im.naturalWidth ? Promise.resolve(im) : new Promise(r => { im.addEventListener('load', () => r(im), {once: true}); im.addEventListener('error', () => r(im), {once: true}); });
  }
  pos(e) { const r = this.cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
  shape(tool, p) {
    const base = {c: this.color, w: WIDTHS[this.wi]};
    if (tool === 'pen' || tool === 'carrow') return {t: tool, pts: [p], ...base};
    return {t: tool, a: p, b: p, ...base};
  }
  // Disegna tutto su un contesto qualsiasi. Linee, frecce e cerchi passano "dietro" ai giocatori
  // (maschera AI); testi e immagini restano sempre sopra.
  renderTo(c, W, H, mask, maskRect, extra, only) {
    const layers = (only || this.cb.layers()).concat(extra ? [extra] : []);
    paintLayers(c, layers, W, H, this, mask, maskRect);
  }
  render() {
    const c = this.ctx; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.W, this.H);
    const mr = this.mask && this.cb.maskRect ? this.cb.maskRect() : null;
    this.renderTo(c, this.W, this.H, this.mask, mr, this.temp ? [this.temp] : null);
    if (this.ghost) { c.save(); c.globalAlpha = .9; drawShapes(c, this.ghost, this.W, this.H, this); c.restore(); }
    if (this.hint) this.hint(c);
    const ed = this.cb.editable(false);
    if (this.sel && ed && ed.includes(this.sel) && this.tool === 'pointer') {
      const b = shapeBox(this.sel, this.W, this.H);
      c.save(); c.setLineDash([5, 4]); c.lineWidth = 1.2; c.strokeStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 3;
      c.strokeRect(b[0] - 4, b[1] - 4, b[2] - b[0] + 8, b[3] - b[1] + 8); c.setLineDash([]);
      c.fillStyle = '#ffb547'; c.strokeStyle = '#1a1307'; c.lineWidth = 1.5; c.fillRect(b[2] - 3, b[3] - 3, 13, 13); c.strokeRect(b[2] - 3, b[3] - 3, 13, 13); c.restore();
    } else if (this.sel && !(ed && ed.includes(this.sel))) this.sel = null;
  }
  hitHandle(p) {
    if (!this.sel) return false;
    const b = shapeBox(this.sel, this.W, this.H), x = p[0] * this.W, y = p[1] * this.H;
    return Math.abs(x - (b[2] + 3)) < 14 && Math.abs(y - (b[3] + 3)) < 14;
  }
  topHit(arr, p) { for (let i = arr.length - 1; i >= 0; i--) if (hitShape(arr[i], p, this.W, this.H)) return arr[i]; return null; }
  down(e) {
    if (e.button !== 0) { this.cb.onOther && this.cb.onOther(e, 'down'); this.mode = 'other'; this.start = {x: e.clientX, y: e.clientY}; this.cv.setPointerCapture(e.pointerId); return; }
    if (this.textEl) { this.commitText(); this.mode = 'none'; this.start = {x: e.clientX, y: e.clientY}; return; }
    const p = this.pos(e);
    this.start = {x: e.clientX, y: e.clientY, p}; this.moved = false; this.touched = false;
    this.cv.setPointerCapture(e.pointerId);
    if (!this.cb.canDraw()) { this.mode = 'click'; return; }
    const t = this.tool;
    if (t === 'pointer') {
      const arr = this.cb.editable(false);
      if (this.sel && arr && arr.includes(this.sel) && this.hitHandle(p)) { this.mode = 'resize'; this.orig = JSON.parse(JSON.stringify(this.sel)); this.box0 = shapeBox(this.sel, this.W, this.H); return; }
      const h = arr && this.topHit(arr, p);
      if (h) { this.sel = h; this.mode = 'move'; this.orig = JSON.parse(JSON.stringify(h)); this.render(); return; }
      this.sel = null; this.render(); this.mode = 'empty'; this.cb.onEmpty && this.cb.onEmpty(e, 'down'); return;
    }
    if (t === 'eraser') { this.mode = 'erase'; this.eraseAt(p); return; }
    if (SKETCH_PLUGINS[t]) { this.mode = 'plugin'; SKETCH_PLUGINS[t].down(this, p, e); return; }
    if (t === 'text') { e.preventDefault(); this.mode = 'none'; this.openText(p); return; }
    this.mode = 'draw'; this.temp = this.shape(t, p);
  }
  move(e) {
    if (!this.start) return;
    if (!this.moved && Math.hypot(e.clientX - this.start.x, e.clientY - this.start.y) >= 4) this.moved = true;
    const p = this.pos(e);
    switch (this.mode) {
      case 'draw': {
        const s = this.temp;
        if (s.pts) { const l = s.pts[s.pts.length - 1]; if (Math.hypot((p[0] - l[0]) * this.W, (p[1] - l[1]) * this.H) > 2.5) s.pts.push(p); }
        else s.b = p;
        this.render(); break;
      }
      case 'move': if (this.moved) {
        if (!this.touched) { this.touched = true; this.cb.before(); }
        moveShape(this.sel, this.orig, p[0] - this.start.p[0], p[1] - this.start.p[1]); this.render();
      } break;
      case 'resize': {
        if (!this.touched) { this.touched = true; this.cb.before(); }
        const b = this.box0, s = this.sel, o = this.orig;
        const sx = Math.max(0.05, (p[0] * this.W - b[0]) / Math.max(4, b[2] - b[0]));
        const sy = Math.max(0.05, (p[1] * this.H - b[1]) / Math.max(4, b[3] - b[1]));
        const ox = b[0] / this.W, oy = b[1] / this.H, sc = q => [ox + (q[0] - ox) * sx, oy + (q[1] - oy) * sy];
        if (s.t === 'img' || s.t === 'clone') s.wN = Math.max(0.02, o.wN * sx);
        else if (s.t === 'text') s.size = clamp(o.size * sy, 0.012, 0.3);
        else { if (o.pts) s.pts = o.pts.map(sc); if (o.a) s.a = sc(o.a); if (o.b) s.b = sc(o.b); }
        this.render(); break;
      }
      case 'erase': this.eraseAt(p); break;
      case 'plugin': SKETCH_PLUGINS[this.tool] && SKETCH_PLUGINS[this.tool].move && SKETCH_PLUGINS[this.tool].move(this, p, e); break;
      case 'empty': this.cb.onEmpty && this.cb.onEmpty(e, 'move'); break;
      case 'other': this.cb.onOther && this.cb.onOther(e, 'move'); break;
    }
  }
  up(e) {
    const st = this.start; this.start = null; if (!st) return;
    const mode = this.mode; this.mode = null;
    switch (mode) {
      case 'click': this.cb.onClick && this.cb.onClick(e); break;
      case 'draw': {
        const s = this.temp; this.temp = null;
        const tiny = !this.moved && !(s.pts && s.pts.length > 2);
        if (tiny) { this.render(); this.cb.onClick && this.cb.onClick(e); break; }
        this.cb.before(); const arr = this.cb.editable(true); if (arr) arr.push(s); this.cb.after(); break;
      }
      case 'plugin': SKETCH_PLUGINS[this.tool] && SKETCH_PLUGINS[this.tool].up && SKETCH_PLUGINS[this.tool].up(this, this.pos(e), e); break;
      case 'move': case 'resize': if (this.touched) { this.onEdited && this.onEdited(this.sel); this.cb.after(); } this.render(); break;
      case 'erase': if (this.touched) this.cb.after(); break;
      case 'empty': this.cb.onEmpty && this.cb.onEmpty(e, 'up', this.moved); if (!this.moved) this.cb.onClick && this.cb.onClick(e); break;
      case 'other': this.cb.onOther && this.cb.onOther(e, 'up'); break;
    }
  }
  dbl(e) {
    if (!this.cb.canDraw()) { this.cb.onDbl && this.cb.onDbl(e); return; }
    if (SKETCH_PLUGINS[this.tool] && SKETCH_PLUGINS[this.tool].dbl) { SKETCH_PLUGINS[this.tool].dbl(this, e); return; }
    const arr = this.cb.editable(false), p = this.pos(e);
    const h = arr && this.topHit(arr, p);
    if (h && h.t === 'text') { this.openText(h.p, h); return; }
    this.cb.onDbl && this.cb.onDbl(e);
  }
  eraseAt(p) {
    const arr = this.cb.editable(false); if (!arr) return;
    const h = this.topHit(arr, p); if (!h) return;
    if (!this.touched) { this.touched = true; this.cb.before(); }
    arr.splice(arr.indexOf(h), 1); this.render();
  }
  deleteSelected() {
    const arr = this.cb.editable(false);
    if (!this.sel || !arr || !arr.includes(this.sel)) return false;
    this.cb.before(); arr.splice(arr.indexOf(this.sel), 1); this.sel = null; this.cb.after(); return true;
  }
  addImage(id) {
    return this.loadImg(id).then(im => {
      if (!im.naturalWidth) { toast('Immagine non leggibile'); return; }
      const ar = im.naturalWidth / im.naturalHeight;
      let wN = 0.3; if (wN * this.W / ar > 0.6 * this.H) wN = 0.6 * this.H * ar / this.W;
      const s = {t: 'img', id, ar, wN, p: [0.5 - wN / 2, 0.5 - (wN * this.W / ar / this.H) / 2]};
      this.cb.before(); const arr = this.cb.editable(true); if (!arr) return; arr.push(s); this.cb.after();
      this.setTool('pointer'); this.sel = s; this.render();
    });
  }
  openText(p, existing) {
    this.commitText();
    const host = this.cv.parentElement, ta = document.createElement('textarea');
    const size = existing ? existing.size : TEXT_SIZES[this.wi], px = size * this.H;
    ta.className = 'sk-text'; ta.value = existing ? existing.s : '';
    ta.placeholder = 'Scrivi…';
    Object.assign(ta.style, {left: (p[0] * this.W + this.cv.offsetLeft) + 'px', top: (p[1] * this.H + this.cv.offsetTop) + 'px', font: textFont(px), color: existing ? existing.c : this.color, padding: (px * .3) + 'px', lineHeight: '1.22'});
    host.appendChild(ta);
    const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; ta.style.width = 'auto'; ta.style.width = Math.max(px * 4, ta.scrollWidth + 4) + 'px'; };
    ta.addEventListener('input', fit); fit();
    ta.addEventListener('keydown', ev => {
      ev.stopPropagation();
      if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); this.commitText(); }
      if (ev.key === 'Escape') { this.textEl = null; ta.remove(); this.render(); }
    });
    ta.addEventListener('blur', () => setTimeout(() => this.commitText(), 0));
    this.textEl = {ta, p, existing};
    if (existing) { existing._hidden = true; }
    ta.focus(); setTimeout(() => ta.focus(), 0);
  }
  commitText() {
    const t = this.textEl; if (!t) return; this.textEl = null;
    const val = t.ta.value.replace(/\s+$/, ''); t.ta.remove();
    if (t.existing) {
      delete t.existing._hidden;
      if (val !== t.existing.s) { this.cb.before(); const arr = this.cb.editable(false); if (!val && arr) arr.splice(arr.indexOf(t.existing), 1); else t.existing.s = val; this.cb.after(); }
    } else if (val) {
      this.cb.before(); const arr = this.cb.editable(true);
      if (arr) arr.push({t: 'text', p: t.p, s: val, c: this.color, size: TEXT_SIZES[this.wi], bg: true});
      this.cb.after();
    }
    this.render();
  }
}

// Disegna le forme su un'immagine PNG trasparente (per l'esportazione).
async function shapesToPNG(arr, W, H, sk) {
  for (const s of arr) if (s.t === 'img' || s.t === 'clone') await sk.loadImg(s.id);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  paintLayers(c.getContext('2d'), [arr], W, H, sk, null, null);
  return c.toDataURL('image/png');
}

// Barra degli strumenti
function buildToolbar(host, sk, opts = {}) {
  const tools = opts.tools || ['pen', 'arrow', 'darrow', 'carrow', 'line', 'ellipse', 'spot', 'rect', 'text', 'eraser'];
  host.innerHTML = '';
  const mk = (cls, html, title, fn) => { const b = document.createElement('button'); b.className = cls; b.innerHTML = html; b.title = title; b.onclick = fn; host.appendChild(b); return b; };
  const toolBtns = {};
  tools.forEach(t => {
    if (t === '|') { const d = document.createElement('div'); d.className = 'tb-sep'; host.appendChild(d); return; }
    if (t === 'image') { mk('tb-btn', iconSvg('image'), 'Inserisci immagine (I)', opts.onImage); return; }
    const [lbl, key] = TOOL_INFO[t];
    toolBtns[t] = mk('tb-btn', iconSvg(t), key ? `${lbl} (${key})` : lbl, () => sk.setTool(t));
  });
  const sep = () => { const d = document.createElement('div'); d.className = 'tb-sep'; host.appendChild(d); };
  sep();
  const colBtns = PALETTE.map(([c, n]) => { const b = mk('tb-color', '', n, () => { sk.color = c; if (sk.sel && sk.sel.c) { sk.cb.before(); sk.sel.c = c; sk.cb.after(); } upd(); }); b.style.setProperty('--c', c); b.dataset.c = c; return b; });
  sep();
  const wBtns = WIDTHS.map((w, i) => { const b = mk('tb-w', `<i style="width:${4 + i * 4}px;height:${4 + i * 4}px"></i>`, ['Sottile', 'Medio', 'Spesso'][i], () => { sk.wi = i; upd(); }); return b; });
  sep();
  if (opts.onUndo) mk('tb-btn', iconSvg('undo'), 'Annulla (Ctrl Z)', opts.onUndo);
  if (opts.onClear) mk('tb-btn', iconSvg('clear'), opts.clearTitle || 'Cancella tutti i disegni', opts.onClear);
  const extraBtns = {};
  (opts.extra || []).forEach(x => { if (x === '|') { sep(); return; } extraBtns[x.id] = mk('tb-btn', iconSvg(x.icon), x.title, x.onClick); extraBtns[x.id].id = x.id; });
  function upd() {
    Object.entries(toolBtns).forEach(([t, b]) => b.classList.toggle('on', sk.tool === t));
    colBtns.forEach(b => b.classList.toggle('on', b.dataset.c === sk.color));
    wBtns.forEach((b, i) => b.classList.toggle('on', sk.wi === i));
  }
  sk.onToolChange = upd; upd();
  return {update: upd, extra: extraBtns};
}
const TOOL_KEYS = {'d': 'clone', 'u': 'chain', 'z': 'zone', 'r': 'light', '1': 'pen', '2': 'arrow', '3': 'darrow', '4': 'carrow', '5': 'line', '6': 'ellipse', '7': 'spot', '8': 'rect', '9': 'text', 'x': 'eraser', 'v': 'pointer'};
