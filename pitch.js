'use strict';
// Strumenti di analisi del campo (Visualizzatore ed Editor):
//  - giocatori: cerchi sottili ai piedi con il colore della maglia
//  - porta + guanto: palla -> centro porta e pali, distanze portiere
//  - metà campo + guanto: palla -> centro del limite dell'area piccola, distanze portiere
// Campo in metri: origine al centro della linea di porta, x lungo la linea di porta, y verso il campo.

// Misure ufficiali IFAB (metri): porta 7,32 · area di porta 18,32 x 5,5 · area di rigore 40,32 x 16,5 ·
// dischetto a 11 · semicerchio raggio 9,15 dal dischetto -> incrocia la linea dei 16,5 a ±7,31 dal centro
const PF = {GOAL: 3.66, GA: 9.16, GAD: 5.5, PA: 20.16, PAD: 16.5, PEN: 11, ARC: 9.15};
PF.ARCX = Math.sqrt(PF.ARC * PF.ARC - (PF.PAD - PF.PEN) * (PF.PAD - PF.PEN));   // 7,31 m

function hApply(H, x, y) {
  const X = H[0][0] * x + H[0][1] * y + H[0][2], Y = H[1][0] * x + H[1][1] * y + H[1][2], Z = H[2][0] * x + H[2][1] * y + H[2][2];
  return [X / Z, Y / Z];
}
function hInv(m) {
  const [a, b, c] = m[0], [d, e, f] = m[1], [g, h, i] = m[2];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
          [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
          [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
}
// Omografia (campo -> immagine) da 4 o più corrispondenze, minimi quadrati con h33 = 1
function homography(pairs) {
  // DLT con normalizzazione (Hartley): più stabile e preciso con tanti punti
  const norm = pts => {
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const d = pts.reduce((a, p) => a + Math.hypot(p[0] - cx, p[1] - cy), 0) / pts.length || 1, k = Math.SQRT2 / d;
    return {T: [[k, 0, -k * cx], [0, k, -k * cy], [0, 0, 1]], f: p => [(p[0] - cx) * k, (p[1] - cy) * k]};
  };
  const nm = norm(pairs.map(p => p[0])), ni = norm(pairs.map(p => p[1]));
  const M = Array.from({length: 8}, () => new Array(9).fill(0));
  for (const [m0, i0] of pairs) {
    const [x, y] = nm.f(m0), [u, v] = ni.f(i0);
    const r1 = [x, y, 1, 0, 0, 0, -u * x, -u * y, u], r2 = [0, 0, 0, x, y, 1, -v * x, -v * y, v];
    for (const r of [r1, r2]) for (let a = 0; a < 8; a++) { for (let b = 0; b < 8; b++) M[a][b] += r[a] * r[b]; M[a][8] += r[a] * r[8]; }
  }
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let j = c; j < 9; j++) M[r][j] -= k * M[c][j]; }
  }
  const h = M.map((r, a) => r[8] / r[a]);
  const Hn = [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
  const mul = (A, B) => A.map(r => B[0].map((_, j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const H = mul(mul(hInv(ni.T), Hn), nm.T);
  return H.map(r => r.map(v => v / H[2][2]));
}
const fmtM = m => (Math.round(m * 10) / 10).toFixed(1).replace('.', ',') + ' m';

const CALIB_POINTS = [
  {p: [-PF.GOAL, 0], t: 'Base del palo SINISTRO della porta (come lo vedi nell\'immagine)'},
  {p: [PF.GOAL, 0], t: 'Base del palo DESTRO della porta'},
  {p: [-PF.GA, 0], t: 'Area di porta: angolo SINISTRO sulla linea di porta'},
  {p: [PF.GA, 0], t: 'Area di porta: angolo DESTRO sulla linea di porta'},
  {p: [-PF.GA, PF.GAD], t: 'Area di porta: angolo SINISTRO verso il campo (a 5,5 m)'},
  {p: [PF.GA, PF.GAD], t: 'Area di porta: angolo DESTRO verso il campo (a 5,5 m)'},
  {p: [-PF.PA, 0], t: 'Area di rigore: angolo SINISTRO sulla linea di porta'},
  {p: [PF.PA, 0], t: 'Area di rigore: angolo DESTRO sulla linea di porta'},
  {p: [-PF.PA, PF.PAD], t: 'Area di rigore: angolo SINISTRO verso il campo (a 16,5 m)'},
  {p: [PF.PA, PF.PAD], t: 'Area di rigore: angolo DESTRO verso il campo (a 16,5 m)'},
  {p: [-PF.ARCX, PF.PAD], t: 'Incrocio SINISTRO tra la lunetta (semicerchio) e la linea dell\'area di rigore'},
  {p: [PF.ARCX, PF.PAD], t: 'Incrocio DESTRO tra la lunetta (semicerchio) e la linea dell\'area di rigore'},
];
// calcio d'angolo: bandierina e segni dei 9,15 m (a 9,15 m dall'arco d'angolo = 10,15 m dalla bandierina).
// La larghezza del campo W cambia da campo a campo: la stimo io dai punti cliccati.
const CORNER_D = 10.15;
const cornerPoints = side => [   // side: -1 sinistra, +1 destra (come la vedi nell'immagine)
  {f: W => [side * W / 2, 0], k: 'flag', t: 'Base della BANDIERINA del calcio d\'angolo'},
  {f: W => [side * (W / 2 - CORNER_D), 0], k: 'gl', t: 'Segno dei 9,15 m dietro la LINEA DI PORTA: il punto in cui il segno tocca (o prolunga) la linea di porta'},
  {f: W => [side * W / 2, CORNER_D], k: 'tl', t: 'Segno dei 9,15 m fuori dalla LINEA LATERALE: il punto in cui il segno tocca (o prolunga) la linea laterale'},
];
function miniCornerSVG(side, k) {
  const fx = side < 0 ? 14 : 106, dx = -side * 7.2, dy = 7.2;
  const pos = {flag: [fx, 14], gl: [fx + dx * 10.15 / 2.6, 14], tl: [fx, 14 + dy * 10.15 / 2.6]}[k];
  return `<svg viewBox="0 0 120 92" width="150" height="115" style="background:#2c6a35;border-radius:6px;flex:none">
    <g fill="none" stroke="#fff" stroke-width="1.2" opacity=".9">
      <line x1="0" y1="14" x2="120" y2="14"/><line x1="${fx}" y1="0" x2="${fx}" y2="92"/>
      <path d="M${fx + dx * 1.2} 14 A ${7.2 * 1.2} ${7.2 * 1.2} 0 0 ${side < 0 ? 0 : 1} ${fx} ${14 + 8.6}"/>
      <line x1="${fx + dx * 10.15 / 2.6}" y1="14" x2="${fx + dx * 10.15 / 2.6}" y2="7"/>
      <line x1="${fx}" y1="${14 + dy * 10.15 / 2.6}" x2="${fx - dx * 0.9}" y2="${14 + dy * 10.15 / 2.6}"/>
    </g><line x1="${fx}" y1="14" x2="${fx}" y2="3" stroke="#ffd60a" stroke-width="1.6"/><path d="M${fx} 3l${-side * 7} 2.5-${-side * 7} 2.5z" fill="#ffd60a"/>
    <circle cx="${pos[0]}" cy="${pos[1]}" r="5" fill="#ff3b30" stroke="#fff" stroke-width="1.5"/></svg>`;
}
function miniPitchSVG(hl) {
  const X = x => 60 + x * 2.4, Y = y => 8 + y * 4.2;
  const pt = hl ? `<circle cx="${X(hl[0])}" cy="${Y(hl[1])}" r="5" fill="#ff3b30" stroke="#fff" stroke-width="1.5"/>` : '';
  return `<svg viewBox="0 0 120 92" width="150" height="115" style="background:#2c6a35;border-radius:6px;flex:none">
    <g fill="none" stroke="#fff" stroke-width="1.2" opacity=".9">
      <line x1="0" y1="${Y(0)}" x2="120" y2="${Y(0)}"/>
      <rect x="${X(-PF.PA)}" y="${Y(0)}" width="${PF.PA * 4.8}" height="${PF.PAD * 4.2}"/>
      <rect x="${X(-PF.GA)}" y="${Y(0)}" width="${PF.GA * 4.8}" height="${PF.GAD * 4.2}"/>
      <path d="M${X(-7.3)} ${Y(16.5)} A ${9.15 * 2.4} ${9.15 * 4.2} 0 0 0 ${X(7.3)} ${Y(16.5)}"/>
      <rect x="${X(-PF.GOAL)}" y="${Y(0) - 5}" width="${PF.GOAL * 4.8}" height="5" stroke-width="2"/>
    </g><circle cx="${X(0)}" cy="${Y(11)}" r="1.4" fill="#fff"/>${pt}</svg>`;
}

class PitchTools {
  // o: {video, frame (elemento del fotogramma), sk, zoom(): {z,cx,cy}, canUse(): bool, pause(), before(), editable(create), after()}
  constructor(o) { this.o = o; this.cache = null; this.lastCalib = null; this.busy = false; this.picker = null; }

  Z(p) { const {z, cx, cy} = this.o.zoom(); return [(p[0] - cx) * z + .5, (p[1] - cy) * z + .5]; }
  unZ(q) { const {z, cx, cy} = this.o.zoom(); return [(q[0] - .5) / z + cx, (q[1] - .5) / z + cy]; }

  // punto del disegno (coordinate dello schermo) → metri sul campo, se il campo è calibrato su questo fotogramma
  toField(q) {
    const c = this.lastCalib; if (!c || c.key !== this.frameKey()) return null;
    const p = this.unZ(q), r = hApply(hInv(c.H), p[0], p[1]);
    return isFinite(r[0]) && isFinite(r[1]) ? r : null;
  }
  frameKey() { return (this.o.path ? this.o.path() : '') + '@' + this.o.video.currentTime.toFixed(3); }
  async analyze() {
    const v = this.o.video, key = this.frameKey();
    if (this.cache && this.cache.key === key) return this.cache.res;
    const k = Math.min(1, 1920 / v.videoWidth), c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    const res = await api('/api/analyze', {canvas: c});
    this.cache = {key, res};
    return res;
  }
  async ready() {
    if (this.busy) return false;
    if (!this.o.canUse()) { toast('Apri un video e mettilo in pausa'); return false; }
    if (this.o.aiReady && !this.o.aiReady()) { toast('L\'AI non è ancora pronta (o non è installata): riprova tra poco', 4000); return false; }
    this.o.pause();
    if (!this.o.video.videoWidth) return false;
    return true;
  }
  addShapes(list) {
    this.o.before();
    const arr = this.o.editable(true);
    if (!arr) return false;
    list.forEach(s => arr.push(s));
    this.o.after();
    return true;
  }
  status(msg) { const el = this.o.statusEl && this.o.statusEl(); if (el) { el.textContent = msg; el.classList.toggle('show', !!msg); } }

  // ------------------------------------------------ 1. giocatori con colore maglia
  async players() {
    if (!(await this.ready())) return;
    this.busy = true; this.status('AI: riconosco i giocatori in campo…');
    try {
      const a = await this.analyze();
      if (!a.players.length) { toast('Non trovo giocatori in campo in questo fotogramma'); return; }
      const shapes = a.players.filter(p => p.role !== 'referee').map(p => ({t: 'spot', fine: true, c: p.color, w: 0.0018,
        a: this.Z([p.fx, p.fy]), b: this.Z([p.fx + Math.max(p.bw * 0.62, 0.006), p.fy])}));
      if (this.addShapes(shapes)) toast(`Evidenziati ${shapes.length} giocatori con il colore della maglia`, 2500);
    } catch (e) { toast('AI: ' + e.message, 5000); }
    finally { this.busy = false; this.status(''); }
  }

  // ------------------------------------------------ 2/3. porta + guanto, metà campo + guanto
  async goal(mode, forceManual) {
    if (!(await this.ready())) return;
    this.busy = true; this.status('AI: riconosco campo, palla e portiere…');
    try {
      const a = await this.analyze();
      this.status('');
      let H = null, auto = false;
      if (!forceManual && this.lastCalib && this.lastCalib.key === this.frameKey()) H = this.lastCalib.H;
      else if (!forceManual && a.calib) {
        this.showGhost(a.calib.H, true);
        const ans = await this.ask('Ho riconosciuto le linee del campo (tratteggiate). Coincidono con l\'area di rigore e l\'area piccola vere?', [['si', 'Sì, calcola'], ['no', 'No, le indico io'], ['x', 'Annulla']]);
        this.hideGhost();
        if (ans === 'x' || ans === null) return;
        if (ans === 'si') { H = a.calib.H; auto = true; }
      }
      let manual = false;
      if (!H) {
        H = await this.calibrateManual();
        if (!H) return;
        manual = true;
        this.showGhost(H);
      }
      this.lastCalib = {key: this.frameKey(), H};
      const Hi = hInv(H);
      const toField = p => hApply(Hi, p[0], p[1]), toImg = m => hApply(H, m[0], m[1]);
      // palla
      // con la calibrazione a mano palla e portiere li indichi sempre tu
      let ball = !manual && a.ball && a.ball.score >= 0.25 ? [a.ball.x, a.ball.y] : null;
      if (!ball) { ball = await this.pick('Clicca sulla PALLA (il punto in cui tocca il terreno)'); if (!ball) return; }
      // portiere: il giocatore in campo più vicino al centro della porta, dentro l'area
      let gk = null, best = 1e9;
      // prima scelta: chi il modello riconosce come portiere, vicino a questa porta
      if (!manual) for (const p of a.players.filter(q => q.role === 'goalkeeper')) {
        const m = toField([p.fx, p.fy]);
        const d = Math.hypot(m[0], m[1]);
        if (m[1] > -3 && d < 30 && d < best) { best = d; gk = [p.fx, p.fy]; }
      }
      if (!manual && !gk) for (const p of a.players.filter(q => q.role !== 'referee')) {
        const m = toField([p.fx, p.fy]);
        if (m[1] < -3 || m[1] > PF.PAD + 2 || Math.abs(m[0]) > PF.PA + 2) continue;
        const d = Math.hypot(m[0], m[1]);
        if (d < best) { best = d; gk = [p.fx, p.fy]; }
      }
      if (!gk) { gk = await this.pick('Clicca sui PIEDI del portiere'); if (!gk) return; }
      const B = toField(ball), G = toField(gk);
      if (!isFinite(B[0]) || !isFinite(G[0])) { toast('Calibrazione non valida: riprova tenendo premuto Maiusc per farla a mano'); return; }
      const Zi = m => this.Z(toImg(m)), Zb = this.Z(ball), Zg = this.Z(gk);
      const lw = 0.0016, lw2 = 0.0024, yellow = '#ffd60a', white = '#ffffff';
      const shapes = [];
      const lines = [];
      if (mode === 'goal') {
        const L = [-PF.GOAL, 0], R = [PF.GOAL, 0], C = [0, 0];
        shapes.push({t: 'poly', c: yellow, alpha: .16, pts: [Zb, Zi(L), Zi(R)]});
        shapes.push({t: 'line', c: white, w: lw, a: Zb, b: Zi(L)});
        shapes.push({t: 'line', c: white, w: lw, a: Zb, b: Zi(R)});
        shapes.push({t: 'line', c: yellow, w: lw2, a: Zb, b: Zi(C)});
        const ang = Math.abs(Math.atan2(L[1] - B[1], L[0] - B[0]) - Math.atan2(R[1] - B[1], R[0] - B[0])) * 180 / Math.PI;
        // area di porta in 3 zone di profondità (0-2 / 2-4 / 4-6 yard): scrivo solo quella del portiere
        const ZB = [0, 1.83, 3.66, PF.GAD];
        if (G[1] >= -0.5 && G[1] <= PF.GAD && Math.abs(G[0]) <= PF.GA) {
          const k = G[1] < ZB[1] ? 0 : G[1] < ZB[2] ? 1 : 2;
          shapes.push({t: 'poly', c: '#ffd60a', alpha: .2, pts: [Zi([-PF.GA, ZB[k]]), Zi([PF.GA, ZB[k]]), Zi([PF.GA, ZB[k + 1]]), Zi([-PF.GA, ZB[k + 1]])]});
          const lc = Zi([G[0] > 0 ? -PF.GA * 0.6 : PF.GA * 0.6, (ZB[k] + ZB[k + 1]) / 2]);
          shapes.push({t: 'text', p: [lc[0] - 0.03, lc[1] - 0.012], s: `ZONA ${k + 1} AP`, c: '#ffffff', size: TEXT_SIZES[0], bg: true});
        }
        lines.push('Palla → centro porta: ' + fmtM(Math.hypot(B[0], B[1])));
        lines.push('Angolo di tiro: ' + Math.round(ang > 180 ? 360 - ang : ang) + '°');
      } else {
        const C = [0, PF.GAD];
        // linea mediana del campo: dal centro della porta in avanti (fin dove la telecamera la inquadra, max metà campo)
        let yEnd = 0;
        for (let y = 2; y <= 52.5; y += 0.5) {
          const Zc = H[2][1] * y + H[2][2], q = toImg([0, y]);
          if (Zc <= 0 || q[0] < -0.3 || q[0] > 1.3 || q[1] < -0.3 || q[1] > 1.3) break;
          yEnd = y;
        }
        if (yEnd > 2) shapes.push({t: 'line', dash: true, c: white, w: lw, a: Zi([0, 0]), b: Zi([0, yEnd])});
        shapes.push({t: 'line', c: yellow, w: lw2, a: Zb, b: Zi(C)});
        shapes.push({t: 'spot', fine: true, c: yellow, w: lw, a: Zi(C), b: this.Z(toImg([0.9, PF.GAD]))});
        lines.push('Palla → centro area piccola: ' + fmtM(Math.hypot(B[0] - C[0], B[1] - C[1])));
      }
      const gkBall = Math.hypot(G[0] - B[0], G[1] - B[1]), gkLine = Math.abs(G[1]);
      shapes.push({t: 'darrow', c: '#32ade6', w: lw, a: Zg, b: Zb});
      const gr = Math.max(0.012, Math.abs(this.Z(toImg([G[0] + 0.9, G[1]]))[0] - Zg[0]));
      shapes.push({t: 'spot', fine: true, c: '#32ade6', w: lw, a: Zg, b: [Zg[0] + gr, Zg[1]]});
      const br = Math.max(0.008, Math.abs(this.Z(toImg([B[0] + 0.5, B[1]]))[0] - Zb[0]));
      shapes.push({t: 'spot', fine: true, c: white, w: lw, a: Zb, b: [Zb[0] + br, Zb[1]]});
      lines.push('Portiere → palla: ' + fmtM(gkBall));
      lines.push('Portiere → linea di porta: ' + fmtM(gkLine));
      // etichetta vicino alla palla, dentro l'inquadratura
      const tx = clamp(Zb[0] + 0.02, 0.01, 0.72), ty = clamp(Zb[1] - 0.16, 0.02, 0.82);
      shapes.push({t: 'text', p: [tx, ty], s: lines.join('\n'), c: '#ffffff', size: TEXT_SIZES[1], bg: true});
      this.addShapes(shapes);
      const ci = manual && this.calibInfo;
      toast(ci ? `Misure calcolate con ${ci.used} punti del campo` + (ci.dropped.length ? `. Ho ignorato ${ci.dropped.length === 1 ? 'un punto che non tornava' : ci.dropped.length + ' punti che non tornavano'}: ${ci.dropped.join(' · ')}` : '')
               : 'Misure calcolate. Maiusc + clic sul tasto per calibrare a mano.', ci && ci.dropped.length ? 8000 : 3500);
    } catch (e) { toast('AI: ' + e.message, 5000); }
    finally { this.busy = false; this.status(''); }
  }

  showGhost(H, keep) {
    const sk = this.o.sk, g = [], Zi = m => this.Z(hApply(H, m[0], m[1]));
    const seg = (a, b) => g.push({t: 'line', dash: true, c: '#ff3bd4', w: 0.0018, a: Zi(a), b: Zi(b)});
    seg([-PF.PA - 6, 0], [PF.PA + 6, 0]);
    seg([-PF.PA, 0], [-PF.PA, PF.PAD]); seg([PF.PA, 0], [PF.PA, PF.PAD]); seg([-PF.PA, PF.PAD], [PF.PA, PF.PAD]);
    seg([-PF.GA, 0], [-PF.GA, PF.GAD]); seg([PF.GA, 0], [PF.GA, PF.GAD]); seg([-PF.GA, PF.GAD], [PF.GA, PF.GAD]);
    g.push({t: 'spot', fine: true, c: '#ff3bd4', w: 0.0018, a: Zi([0, PF.PEN]), b: Zi([0.4, PF.PEN])});
    const arc = []; const a0 = Math.atan2(PF.PAD - PF.PEN, PF.ARCX);
    for (let t = a0; t <= Math.PI - a0 + 1e-6; t += (Math.PI - 2 * a0) / 24) arc.push(Zi([PF.ARC * Math.cos(t), PF.PEN + PF.ARC * Math.sin(t)]));
    g.push({t: 'pen', c: '#ff3bd4', w: 0.0018, pts: arc});
    sk.ghost = g; sk.render();
    clearTimeout(this._gt); if (!keep) this._gt = setTimeout(() => this.hideGhost(), 3500);
  }
  hideGhost() { clearTimeout(this._gt); this.o.sk.ghost = null; this.o.sk.render(); }
  ask(msg, buttons) {
    return new Promise(res => {
      const bar = document.createElement('div'); bar.className = 'pick-bar';
      bar.innerHTML = '<div class="pick-t"></div><div class="pick-b"></div>';
      bar.querySelector('.pick-t').textContent = msg;
      const done = v => { bar.remove(); document.removeEventListener('keydown', esc, true); res(v); };
      const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
      document.addEventListener('keydown', esc, true);
      buttons.forEach(([k, l], i) => { const b = document.createElement('button'); b.textContent = l; if (i === 0) b.className = 'pri'; b.onclick = () => done(k); bar.querySelector('.pick-b').append(b); });
      document.body.appendChild(bar);
    });
  }

  // ------------------------------------------------ clic sul fotogramma
  pick(msg, svg, allowSkip, skipLabel) {
    return new Promise(res => {
      const host = this.o.frame, ov = document.createElement('div'), bar = document.createElement('div');
      ov.className = 'pick-ov'; bar.className = 'pick-bar';
      bar.innerHTML = (svg || '') + '<div class="pick-t"></div><div class="pick-b"></div>';
      bar.querySelector('.pick-t').textContent = msg;
      const bb = bar.querySelector('.pick-b');
      document.body.classList.add('picking');
      const done = v => { document.body.classList.remove('picking'); ov.remove(); bar.remove(); document.removeEventListener('keydown', esc, true); this.picker = null; res(v); };
      if (allowSkip) { const s = document.createElement('button'); s.textContent = skipLabel || 'Non si vede, salta'; if (skipLabel) s.className = 'pri'; s.onclick = () => done('skip'); bb.append(s); }
      const c = document.createElement('button'); c.textContent = 'Annulla'; c.onclick = () => done(null); bb.append(c);
      const mv = document.createElement('button'); mv.textContent = '⇅ Sposta questo riquadro'; mv.title = 'Se copre il punto da cliccare, spostalo in alto o in basso'; mv.onclick = () => bar.classList.toggle('low'); bb.append(mv);
      const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
      document.addEventListener('keydown', esc, true);
      ov.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        const r = ov.getBoundingClientRect();
        done(this.unZ([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]));
      });
      host.appendChild(ov); document.body.appendChild(bar);
      this.picker = done;
    });
  }
  async calibrateManual(opt = {}) {
    const got = [], N = CALIB_POINTS.length;
    for (let k = 0; k < N; k++) {
      const cp = CALIB_POINTS[k];
      const r = await this.pick(`Calibrazione — punto ${k + 1} di ${N} (${got.length} segnati): clicca ${cp.t.charAt(0).toLowerCase() + cp.t.slice(1)}. Se non si vede premi "salta". Puoi zoomare per essere più preciso.`, miniPitchSVG(cp.p), true);
      if (r === null) { this.marks([]); return null; }
      if (r === 'skip') continue;
      got.push([cp.p, r, cp.t]);
      this.marks(got.map(g => g[1]));
    }
    // calcio d'angolo (per la velocità palla: corner, cross dal fondo)
    if (opt.corner) {
      const side = await this.ask('Si vede una BANDIERINA del calcio d\'angolo (con i segni dei 9,15 m)? Aiuta a misurare corner e cross, e il programma stima da solo la larghezza del campo.',
        [['-1', 'Sì, a sinistra'], ['1', 'Sì, a destra'], ['no', 'No / salta']]);
      if (side === null) { this.marks([]); return null; }
      if (side !== 'no') {
        const cps = cornerPoints(+side);
        for (let i = 0; i < cps.length; i++) {
          const cp = cps[i];
          const r = await this.pick(`Calcio d'angolo — punto ${i + 1} di ${cps.length}: clicca ${cp.t.charAt(0).toLowerCase() + cp.t.slice(1)}. Se non si vede premi "salta".`, miniCornerSVG(+side, cp.k), true);
          if (r === null) { this.marks([]); return null; }
          if (r === 'skip') continue;
          got.push([null, r, cp.t, cp.f]);
          this.marks(got.map(g => g[1]));
        }
      }
    }
    this.marks([]);
    const hasW = got.some(g => g[3]);
    const at = (W, g) => g[3] ? g[3](W) : g[0];
    const pairs = (W, list) => list.map(g => [at(W, g), g[1]]);
    if (got.length < 4 || !this.goodSet(got.map(g => [at(68, g)]))) { toast('Servono almeno 4 punti non tutti sulla stessa linea: riprova', 4500); return null; }
    const asp = this.o.video.videoHeight / this.o.video.videoWidth || .5625;
    const err = (H, W, g) => { const P = at(W, g), q = hApply(H, P[0], P[1]); return Math.hypot(q[0] - g[1][0], (q[1] - g[1][1]) * asp); };
    // larghezza del campo sconosciuta: provo tutte quelle regolamentari (45–90 m) e tengo quella che torna meglio
    const solve = list => {
      if (!list.some(g => g[3])) return {W: null, H: homography(pairs(68, list))};
      let best = null;
      for (let W = 45; W <= 90.001; W += 0.25) {
        const H = homography(pairs(W, list)); if (!H) continue;
        const e = list.reduce((a, g) => a + err(H, W, g) ** 2, 0);
        if (!best || e < best.e) best = {W, H, e};
      }
      if (!best) return {W: null, H: null};
      for (let W = best.W - 0.25; W <= best.W + 0.25; W += 0.05) {    // rifinitura
        const H = homography(pairs(W, list)); if (!H) continue;
        const e = list.reduce((a, g) => a + err(H, W, g) ** 2, 0);
        if (e < best.e) best = {W, H, e};
      }
      return best;
    };
    // proporzioni: uso tutti i punti; se un clic è chiaramente fuori posto lo scarto
    let pts = got.slice(), sol = solve(pts), dropped = [];
    while (sol.H && pts.length > 5) {
      const e = pts.map(g => err(sol.H, sol.W || 68, g)), k = e.indexOf(Math.max(...e));
      if (e[k] < 0.02) break;                       // errore sotto il 2% della larghezza: va bene
      dropped.push(pts[k][2]); pts.splice(k, 1);
      sol = solve(pts);
    }
    if (!sol.H) { toast('Calibrazione non riuscita: riprova', 4000); return null; }
    const W = hasW && pts.some(g => g[3]) ? sol.W : null;
    this.calibInfo = {used: pts.length, total: got.length, dropped, W};
    if (W) toast(`Larghezza del campo stimata: ${Math.round(W)} m`, 3500);
    return sol.H;
  }
  marks(pts) {   // pallini sui punti già cliccati durante la calibrazione
    const sk = this.o.sk;
    sk.ghost = pts.length ? pts.map(p => { const q = this.Z(p); return {t: 'spot', fine: true, c: '#ff3bd4', w: 0.002, a: q, b: [q[0] + 0.006, q[1]]}; }) : null;
    sk.render();
  }
  goodSet(got) {
    // almeno 4 punti e non tutti sulla stessa linea
    if (got.length < 4) return false;
    const P = got.map(g => g[0]);
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      let off = 0;
      for (const q of P) { const cr = (P[j][0] - P[i][0]) * (q[1] - P[i][1]) - (P[j][1] - P[i][1]) * (q[0] - P[i][0]); if (Math.abs(cr) > 1) off++; }
      if (off < 2) return false;
    }
    return true;
  }
}

// ------------------------------------------------ velocità media della palla tra due fotogrammi
PitchTools.prototype.calibFor = async function (a, forceManual) {
  // calibrazione del fotogramma corrente: automatica (con conferma) oppure a mano
  if (!forceManual && a.calib) {
    this.showGhost(a.calib.H, true);
    const ans = await this.ask('Ho riconosciuto le linee del campo (tratteggiate). Coincidono con l\'area di rigore e l\'area piccola vere?', [['si', 'Sì'], ['no', 'No, le indico io'], ['x', 'Annulla']]);
    this.hideGhost();
    if (ans === 'x' || ans === null) return null;
    if (ans === 'si') { this.lastCalib = {key: this.frameKey(), H: a.calib.H}; return {H: a.calib.H, manual: false}; }
  }
  const H = await this.calibrateManual({corner: true});
  if (!H) return null;
  this.showGhost(H);
  this.lastCalib = {key: this.frameKey(), H};
  return {H, manual: true};
};
PitchTools.prototype.speedBar = function (html, buttons) {
  if (this._sb) this._sb.remove();
  if (!html) { this._sb = null; return; }
  const bar = document.createElement('div'); bar.className = 'pick-bar speed-bar';
  bar.innerHTML = '<div class="pick-t"></div><div class="pick-b"></div>';
  bar.querySelector('.pick-t').innerHTML = html;
  buttons.forEach(([l, fn, pri]) => { const b = document.createElement('button'); b.textContent = l; if (pri) b.className = 'pri'; b.onclick = fn; bar.querySelector('.pick-b').append(b); });
  const mv = document.createElement('button'); mv.textContent = '⇅ Sposta'; mv.onclick = () => bar.classList.toggle('low'); bar.querySelector('.pick-b').append(mv);
  document.body.appendChild(bar); this._sb = bar;
};
PitchTools.prototype.speedStart = async function (forceManual) {
  if (this.spd) { toast('Hai già segnato la partenza: vai al fotogramma di arrivo e premi "Segna arrivo"'); return; }
  if (!(await this.ready())) return;
  this.busy = true; this.status('AI: riconosco il campo…');
  try {
    const a = await this.analyze(); this.status('');
    const c = await this.calibFor(a, forceManual); if (!c) return;
    const ball = await this.pick('PARTENZA: clicca sulla PALLA, nel punto in cui tocca il terreno (se è in aria, clicca il punto a terra sotto la palla)');
    if (!ball) return;
    const B = hApply(hInv(c.H), ball[0], ball[1]);
    if (!isFinite(B[0])) { toast('Calibrazione non valida: riprova'); return; }
    this.spd = {t1: this.o.video.currentTime, B1: B, H1: c.H, path: this.o.path ? this.o.path() : ''};
    this.speedWait();
  } catch (e) { toast('AI: ' + e.message, 5000); }
  finally { this.busy = false; this.status(''); }
};
PitchTools.prototype.speedWait = function () {
  const t = fmt(this.spd.t1);
  this.speedBar(`<b>Velocità palla</b> — partenza segnata a <b>${t}</b>. Ora vai al fotogramma di ARRIVO (scorri col trackpad o con le frecce), poi premi <b>Segna arrivo</b>.`,
    [['Segna arrivo', () => this.speedEnd(false), true],
     ['Arrivo con la stessa calibrazione (telecamera ferma)', () => this.speedEnd(true)],
     ['Annulla', () => { this.spd = null; this.speedBar(null); }]]);
};
PitchTools.prototype.speedEnd = async function (sameCalib) {
  const sp = this.spd; if (!sp) return;
  if (this.o.path && this.o.path() !== sp.path) { toast('Hai cambiato video: rifai la misura'); this.spd = null; this.speedBar(null); return; }
  if (!(await this.ready())) return;
  const t2 = this.o.video.currentTime, dt = Math.abs(t2 - sp.t1);
  if (dt < 0.04) { toast('Il fotogramma di arrivo è lo stesso della partenza: vai avanti nel video'); return; }
  this.speedBar(null);
  this.busy = true;
  try {
    let H2;
    if (sameCalib) H2 = sp.H1;
    else {
      this.status('AI: riconosco il campo…');
      const a = await this.analyze(); this.status('');
      const c = await this.calibFor(a, false); if (!c) { this.speedWait(); return; }
      H2 = c.H;
    }
    const ball = await this.pick('ARRIVO: clicca sulla PALLA, nel punto in cui tocca il terreno (o il punto a terra sotto la palla)');
    if (!ball) { this.speedWait(); return; }
    const B2 = hApply(hInv(H2), ball[0], ball[1]);
    if (!isFinite(B2[0])) { toast('Calibrazione non valida: riprova'); this.speedWait(); return; }
    const d = Math.hypot(B2[0] - sp.B1[0], B2[1] - sp.B1[1]), ms = d / dt, kmh = ms * 3.6;
    const fps = (this.o.fps && this.o.fps()) || 25, prec = Math.round(100 * (1 / fps) / dt);
    const Zs = this.Z(hApply(H2, sp.B1[0], sp.B1[1])), Ze = this.Z(ball);
    const lw = 0.0022, yellow = '#ffd60a';
    const shapes = [
      {t: 'darrow', c: yellow, w: lw, a: Zs, b: Ze},
      {t: 'spot', fine: true, c: '#ffffff', w: 0.0016, a: Zs, b: [Zs[0] + 0.008, Zs[1]]},
      {t: 'spot', fine: true, c: yellow, w: 0.0016, a: Ze, b: [Ze[0] + 0.008, Ze[1]]},
    ];
    const lines = [`Velocità media palla: ${Math.round(kmh)} km/h`,
      `${(Math.round(ms * 10) / 10).toFixed(1).replace('.', ',')} m/s · ${fmtM(d)} in ${(Math.round(dt * 100) / 100).toFixed(2).replace('.', ',')} s` + (prec > 0 ? ` (±${Math.max(1, prec)}%)` : '')];
    const tx = clamp(Ze[0] + 0.02, 0.01, 0.72), ty = clamp(Ze[1] - 0.1, 0.02, 0.85);
    shapes.push({t: 'text', p: [tx, ty], s: lines.join('\n'), c: '#ffffff', size: TEXT_SIZES[1], bg: true});
    this.addShapes(shapes);
    toast(`Velocità media: ${Math.round(kmh)} km/h su ${fmtM(d)}`, 4000);
    this.spd = null;
  } catch (e) { toast('AI: ' + e.message, 5000); this.speedWait(); }
  finally { this.busy = false; this.status(''); }
};

function buildPitchToolbar(host, pt) {
  host.innerHTML = '';
  const mk = (icon, title, fn) => { const b = document.createElement('button'); b.className = 'tb-btn'; b.innerHTML = iconSvg(icon); b.title = title; b.onclick = fn; host.appendChild(b); return b; };
  mk('players', 'Evidenzia i giocatori in campo con il colore della maglia (AI)', () => pt.players());
  mk('goalglove', 'Difesa porta — palla → porta e pali, distanze del portiere (AI). Maiusc + clic: calibra il campo a mano', e => pt.goal('goal', e.shiftKey));
  mk('halfglove', 'Difesa spazio — palla → centro dell\'area piccola e linea mediana, distanze del portiere (AI). Maiusc + clic: calibra il campo a mano', e => pt.goal('half', e.shiftKey));
  mk('ballspeed', 'Velocità palla — velocità media tra due fotogrammi (partenza e arrivo), anche per corner e cross. Maiusc + clic: calibra il campo a mano', e => pt.speedStart(e.shiftKey));
}
