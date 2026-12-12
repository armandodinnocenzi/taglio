'use strict';
// Strumenti tattici sul fotogramma: copia del giocatore, linea tra giocatori, spazio tra due linee, riflettore.
// Usano la maschera AI dei giocatori (sk.mask) per agganciare il clic ai piedi e ritagliare la sagoma.
// Callback richieste in sk.cb: video(), maskRect() (facoltativa), toField(q) (facoltativa: metri sul campo),
// upload(dataURL) -> id immagine.

const TAC = {
  // maschera dei giocatori in pixel ridotti (per trovare la sagoma cliccata)
  maskGrid(sk) {
    const m = sk.mask; if (!m || !m.complete || !m.naturalWidth) return null;
    const k = Math.min(1, 720 / sk.W), w = Math.max(8, Math.round(sk.W * k)), h = Math.max(8, Math.round(sk.H * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), r = sk.cb.maskRect ? sk.cb.maskRect() : [0, 0, sk.W, sk.H];
    g.drawImage(m, r[0] * k, r[1] * k, r[2] * k, r[3] * k);
    const d = g.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3];
    return {a, w, h};
  },
  // sagoma del giocatore più vicino al punto p (normalizzato): riquadro, piedi, raggio del cerchio
  component(G, p) {
    const {a, w, h} = G, px = Math.round(p[0] * w), py = Math.round(p[1] * h), R = Math.round(Math.max(w, h) * 0.03);
    let best = -1, bd = 1e9;
    for (let y = Math.max(0, py - R); y <= Math.min(h - 1, py + R); y++)
      for (let x = Math.max(0, px - R); x <= Math.min(w - 1, px + R); x++) {
        if (a[y * w + x] < 128) continue;
        const d = (x - px) ** 2 + (y - py) ** 2; if (d < bd) { bd = d; best = y * w + x; }
      }
    if (best < 0) return null;
    const seen = new Uint8Array(w * h), st = [best]; seen[best] = 1;
    let x0 = w, x1 = 0, y0 = h, y1 = 0, n = 0;
    while (st.length && n < w * h * 0.15) {
      const i = st.pop(), x = i % w, y = (i / w) | 0; n++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [i - 1, i + 1, i - w, i + w]) {
        if (j < 0 || j >= w * h || seen[j] || a[j] < 128) continue;
        if ((j === i - 1 && x === 0) || (j === i + 1 && x === w - 1)) continue;
        seen[j] = 1; st.push(j);
      }
    }
    if (n < 12 || (y1 - y0) > h * 0.75) return null;
    // piedi: centro dei pixel nelle ultime righe della sagoma
    let sx = 0, cnt = 0;
    for (let y = Math.max(y0, y1 - Math.max(2, Math.round((y1 - y0) * 0.08))); y <= y1; y++)
      for (let x = x0; x <= x1; x++) if (seen[y * w + x]) { sx += x; cnt++; }
    const fx = cnt ? sx / cnt : (x0 + x1) / 2;
    return {seen, x0, x1, y0, y1, w, h, foot: [(fx + .5) / w, (y1 + 1) / h], r: Math.max(0.011, (x1 - x0 + 1) / w * 0.6), top: y0 / h};
  },
  snap(sk, p) {
    const G = TAC.maskGrid(sk), c = G && TAC.component(G, p);
    if (!G && sk.cb.needMask) sk.cb.needMask();
    return c ? {p: c.foot, r: c.r, top: c.top, comp: c} : {p, r: 0.014, top: null, comp: null};
  },
  // ritaglio della sagoma (pixel veri del video) come PNG trasparente
  cutout(sk, comp) {
    const v = sk.cb.video && sk.cb.video(); if (!v || !v.videoWidth) return null;
    const r = sk.cb.maskRect ? sk.cb.maskRect() : [0, 0, sk.W, sk.H];
    const pad = 2, gx0 = Math.max(0, comp.x0 - pad), gy0 = Math.max(0, comp.y0 - pad), gx1 = Math.min(comp.w - 1, comp.x1 + pad), gy1 = Math.min(comp.h - 1, comp.y1 + pad);
    const bx = gx0 / comp.w, by = gy0 / comp.h, bw = (gx1 - gx0 + 1) / comp.w, bh = (gy1 - gy0 + 1) / comp.h;
    const sc = Math.min(3, Math.max(1, v.videoWidth / sk.W * (r[2] / sk.W)));                 // risoluzione piena del video
    const cw = Math.max(4, Math.round(bw * sk.W * sc)), ch = Math.max(4, Math.round(bh * sk.H * sc));
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    // il video e la maschera occupano lo stesso rettangolo r (zoom compreso)
    const X = q => (q - bx * sk.W) * sc, Y = q => (q - by * sk.H) * sc;
    g.drawImage(v, X(r[0]), Y(r[1]), r[2] * sc, r[3] * sc);
    // solo la sagoma cliccata: maschera AI (bordi morbidi) ∩ componente
    const mc = document.createElement('canvas'); mc.width = cw; mc.height = ch;
    const mg = mc.getContext('2d');
    mg.drawImage(sk.mask, X(r[0]), Y(r[1]), r[2] * sc, r[3] * sc);
    const sel = document.createElement('canvas'); sel.width = gx1 - gx0 + 1; sel.height = gy1 - gy0 + 1;
    const sg = sel.getContext('2d'), id = sg.createImageData(sel.width, sel.height);
    for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) {
      let on = comp.seen[y * comp.w + x];
      if (!on) for (const j of [-1, 1, -comp.w, comp.w]) if (comp.seen[y * comp.w + x + j]) { on = 1; break; }
      if (on) id.data[((y - gy0) * sel.width + (x - gx0)) * 4 + 3] = 255;
    }
    sg.putImageData(id, 0, 0);
    mg.globalCompositeOperation = 'destination-in'; mg.imageSmoothingEnabled = true; mg.drawImage(sel, 0, 0, cw, ch);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(mc, 0, 0);
    return {data: c.toDataURL('image/png'), box: [bx, by, bw, bh]};
  },
  field(sk, q) { const f = sk.cb.toField && sk.cb.toField(q); return f && isFinite(f[0]) && isFinite(f[1]) ? f : null; },
  meters(sk, a, b) { const A = TAC.field(sk, a), B = TAC.field(sk, b); return A && B ? Math.hypot(A[0] - B[0], A[1] - B[1]) : null; },
  fmt: m => (Math.round(m * 10) / 10).toFixed(1).replace('.', ',') + ' m',
  noMask(sk) {
    toast(sk.cb.noMaskMsg ? sk.cb.noMaskMsg() : 'Aspetta che l\'AI riconosca i giocatori (scritta in alto), poi riprova', 3500);
  },
  hintEl: null,
  hintShow(msg) {
    if (!TAC.hintEl) { TAC.hintEl = document.createElement('div'); TAC.hintEl.className = 'tac-hint'; document.body.appendChild(TAC.hintEl); }
    TAC.hintEl.innerHTML = msg; TAC.hintEl.classList.add('show');
  },
  hintHide() { TAC.hintEl && TAC.hintEl.classList.remove('show'); },
};

// ---------------------------------------------------------------- etichette con le distanze
function tacLabels(sk, s) {
  if (s.t === 'clone') {
    const f = [s.p[0] + s.foot[0] * s.wN, s.p[1] + s.foot[1] * s.wN * s.kh];
    const m = TAC.meters(sk, s.o, f); s.lbl = m != null && m >= 0.3 ? TAC.fmt(m) : null; return;
  }
  if (s.t === 'chain') {
    s.lbls = [];
    for (let i = 1; i < s.pts.length; i++) {
      const a = s.pts[i - 1], b = s.pts[i], m = TAC.meters(sk, a, b);
      s.lbls.push(m != null ? {p: [(a[0] + b[0]) / 2 + .004, (a[1] + b[1]) / 2 + .008], s: TAC.fmt(m)} : null);
    }
    if (!s.lbls.some(Boolean)) delete s.lbls;
    return;
  }
  if (s.t === 'zone') {
    const A = s.pts.slice(0, s.n), B = s.pts.slice(s.n);
    const FA = A.map(q => TAC.field(sk, q)), FB = B.map(q => TAC.field(sk, q));
    s.lbls = [];
    if (FA.every(Boolean) && FB.every(Boolean) && FA.length && FB.length) {
      // distanza media tra le due linee (ogni giocatore → linea opposta), in metri sul campo
      const dseg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
      const dline = (p, L) => L.length === 1 ? Math.hypot(p[0] - L[0][0], p[1] - L[0][1]) : Math.min(...L.slice(1).map((q, i) => dseg(p, L[i], q)));
      const sort = L => L.slice().sort((a, b) => a[0] - b[0]);
      const SA = sort(FA), SB = sort(FB);
      const ds = FA.map(p => dline(p, SB)).concat(FB.map(p => dline(p, SA)));
      const avg = ds.reduce((x, y) => x + y, 0) / ds.length;
      const cx = s.pts.reduce((x, q) => x + q[0], 0) / s.pts.length, cy = s.pts.reduce((x, q) => x + q[1], 0) / s.pts.length;
      s.lbls.push({p: [cx - .03, cy - .012], s: 'Distanza tra le linee ≈ ' + TAC.fmt(avg)});
      // lunghezza di ciascuna linea (dal primo all'ultimo giocatore)
      [[SA, A], [SB, B]].forEach(([S, P]) => {
        if (S.length < 2) return;
        const len = Math.hypot(S[S.length - 1][0] - S[0][0], S[S.length - 1][1] - S[0][1]);
        const top = P.reduce((a, q) => q[1] < a[1] ? q : a, P[0]);
        s.lbls.push({p: [top[0] - .02, top[1] - .045], s: 'Ampiezza ' + TAC.fmt(len)});
      });
    }
    if (!s.lbls.length) delete s.lbls;
  }
}

// ---------------------------------------------------------------- copia del giocatore
SKETCH_PLUGINS.clone = {
  down(sk, p) {
    const G = TAC.maskGrid(sk); if (!G) { sk.cb.needMask && sk.cb.needMask(); TAC.noMask(sk); sk.mode = null; return; }
    const comp = TAC.component(G, p); if (!comp) { toast('Clicca sopra un giocatore (con l\'AI accesa i giocatori vengono riconosciuti)', 3200); sk.mode = null; return; }
    const cut = TAC.cutout(sk, comp); if (!cut) { sk.mode = null; return; }
    const [bx, by, bw, bh] = cut.box, ar = (bw * sk.W) / (bh * sk.H);
    const s = {t: 'clone', id: cut.data, o: comp.foot, p: [bx, by], wN: bw, ar, kh: bh / bw, foot: [(comp.foot[0] - bx) / bw, (comp.foot[1] - by) / bh], r: comp.r, c: sk.color, w: WIDTHS[sk.wi]};
    sk._tac = {s, p0: p, b0: [bx, by]};
    sk.temp = s; sk.render();
  },
  move(sk, p) {
    const t = sk._tac; if (!t) return;
    t.s.p = [t.b0[0] + p[0] - t.p0[0], t.b0[1] + p[1] - t.p0[1]];
    tacLabels(sk, t.s); sk.render();
  },
  async up(sk) {
    const t = sk._tac; sk._tac = null; if (!t) return;
    if (!sk.moved) { sk.temp = null; sk.render(); toast('Tieni premuto sul giocatore e trascina: la copia va dove dovrebbe stare', 3500); return; }
    const s = t.s;
    try { const id = await sk.cb.upload(s.id); sk.imgs.set(id, sk.img(s.id)); s.id = id; }
    catch (e) { /* resta come immagine incorporata */ }
    sk.temp = null; tacLabels(sk, s);
    sk.cb.before(); const arr = sk.cb.editable(true); if (arr) arr.push(s); sk.cb.after();
  },
};

// ---------------------------------------------------------------- linea tra giocatori / spazio tra due linee
function multiPick(kind) {
  return {
    down(sk, p) {
      const g = TAC.snap(sk, p);
      if (!sk._multi) sk._multi = {pts: [], rs: [], n: null};
      const M = sk._multi; M.pts.push(g.p); M.rs.push(g.r);
      sk.temp = {t: kind, pts: M.pts.slice(), rs: M.rs.slice(), n: M.n || M.pts.length, c: sk.color, w: WIDTHS[sk.wi]};
      if (kind === 'zone' && M.n == null) sk.temp.n = M.pts.length;
      sk.render(); this.hint(sk);
    },
    hint(sk) {
      const M = sk._multi, n = M ? M.pts.length : 0;
      if (kind === 'chain') TAC.hintShow(`<b>Linea tra giocatori</b> — ${n} cliccati. Clicca il prossimo; <b>Invio</b> o doppio clic per finire, <b>Esc</b> per annullare.`);
      else if (!M || M.n == null) TAC.hintShow(`<b>Spazio tra due linee</b> — PRIMA linea: ${n} giocatori. Clicca i giocatori, poi <b>Invio</b>.`);
      else TAC.hintShow(`<b>Spazio tra due linee</b> — SECONDA linea: ${n - M.n} giocatori. Clicca i giocatori, poi <b>Invio</b> per finire.`);
    },
    dbl(sk) { this.finish(sk); },
    finish(sk) {
      const M = sk._multi; if (!M) return;
      if (kind === 'zone' && M.n == null) { if (M.pts.length < 1) return; M.n = M.pts.length; this.hint(sk); return; }
      sk._multi = null; TAC.hintHide();
      const s = sk.temp; sk.temp = null;
      const ok = kind === 'chain' ? M.pts.length >= 2 : (M.n >= 1 && M.pts.length - M.n >= 1);
      if (!ok) { sk.render(); toast(kind === 'chain' ? 'Servono almeno 2 giocatori' : 'Servono giocatori in entrambe le linee', 3000); return; }
      s.pts = M.pts; s.rs = M.rs; if (kind === 'zone') s.n = M.n;
      tacLabels(sk, s);
      sk.cb.before(); const arr = sk.cb.editable(true); if (arr) arr.push(s); sk.cb.after();
      if (!s.lbls && sk.cb.toField && !sk.cb.toField([.5, .5]) && !TAC.tipped) TAC.tipped = toast('Per avere anche le distanze in metri calibra prima il campo con "Difesa porta" o "Difesa spazio"', 4500) || true;
    },
    cancel(sk) { if (sk._multi) { sk._multi = null; sk.temp = null; TAC.hintHide(); sk.render(); } },
  };
}
SKETCH_PLUGINS.chain = multiPick('chain');
SKETCH_PLUGINS.zone = multiPick('zone');

// ---------------------------------------------------------------- riflettore
SKETCH_PLUGINS.light = {
  down(sk, p) {
    const g = TAC.snap(sk, p);
    const s = {t: 'light', a: g.p, b: [g.p[0] + g.r * 1.15, g.p[1]], c: sk.color === '#111111' ? '#ffffff' : sk.color, w: WIDTHS[sk.wi]};
    sk.cb.before(); const arr = sk.cb.editable(true); if (arr) arr.push(s); sk.cb.after();
    if (!g.comp) toast('Riflettore messo dove hai cliccato (con l\'AI accesa si aggancia da solo ai piedi del giocatore)', 3500);
  },
};

// Invio / Esc per gli strumenti a più clic
document.addEventListener('keydown', e => {
  const sk = window.__sk; if (!sk || !sk._multi) return;
  if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); SKETCH_PLUGINS[sk.tool] && SKETCH_PLUGINS[sk.tool].finish(sk); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); SKETCH_PLUGINS[sk.tool] && SKETCH_PLUGINS[sk.tool].cancel(sk); }
}, true);

// spostando una copia o una linea, le distanze si aggiornano
function tacAttach(sk) {
  window.__sk = sk;
  sk.onEdited = s => { if (s && ['clone', 'chain', 'zone'].includes(s.t)) tacLabels(sk, s); };
}
