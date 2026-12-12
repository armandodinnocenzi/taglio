'use strict';
// AI nel browser: YOLOv8s-seg (giocatori + palla) con ONNX Runtime Web.
// Sull'iPad gira sulla scheda grafica (WebGPU); se non c'è, sul processore (WebAssembly).
const AI = {
  IW: 1280, IH: 736, CONF: 0.25, IOU: 0.6,
  state: 'off', device: null, error: '', session: null, _loading: null,

  async load() {
    if (this.session) return;
    if (this._loading) return this._loading;
    this.state = 'loading';
    this._loading = (async () => {
      ort.env.wasm.wasmPaths = new URL('./ort/', location.href).href;
      ort.env.wasm.numThreads = 1;
      const url = './models/yolov8s-seg.onnx';
      const errs = [];
      const tries = navigator.gpu ? [['webgpu', 'GPU (WebGPU)'], ['wasm', 'processore']] : [['wasm', 'processore']];
      for (const [ep, name] of tries) {
        try {
          const s = await ort.InferenceSession.create(url, {executionProviders: [ep], graphOptimizationLevel: 'all'});
          // prova vera: alcune configurazioni si creano ma poi non girano
          const x = new ort.Tensor('float32', new Float32Array(3 * this.IH * this.IW), [1, 3, this.IH, this.IW]);
          await s.run({[s.inputNames[0]]: x});
          this.session = s; this.device = name; this.state = 'ready';
          return;
        } catch (e) { errs.push(ep + ': ' + (e.message || e)); }
      }
      this.state = 'error'; this.error = errs.join(' | ').slice(0, 300);
      throw new Error(this.error);
    })();
    try { await this._loading; } finally { this._loading = null; }
  },

  // letterbox → tensore CHW 0..1
  prep(src) {
    const W = src.width || src.videoWidth, H = src.height || src.videoHeight;
    const r = Math.min(this.IW / W, this.IH / H), nw = Math.round(W * r), nh = Math.round(H * r);
    const px = Math.floor((this.IW - nw) / 2), py = Math.floor((this.IH - nh) / 2);
    const c = document.createElement('canvas'); c.width = this.IW; c.height = this.IH;
    const g = c.getContext('2d', {willReadFrequently: true});
    g.fillStyle = 'rgb(114,114,114)'; g.fillRect(0, 0, this.IW, this.IH);
    g.drawImage(src, px, py, nw, nh);
    const d = g.getImageData(0, 0, this.IW, this.IH).data, N = this.IW * this.IH, x = new Float32Array(3 * N);
    for (let i = 0, j = 0; i < N; i++, j += 4) { x[i] = d[j] / 255; x[N + i] = d[j + 1] / 255; x[2 * N + i] = d[j + 2] / 255; }
    return {x, r, px, py, nw, nh, W, H};
  },

  nms(boxes, scores, thr) {
    const order = scores.map((s, i) => i).sort((a, b) => scores[b] - scores[a]), keep = [], dead = new Uint8Array(scores.length);
    for (const i of order) {
      if (dead[i]) continue; keep.push(i);
      const a = boxes[i], aa = (a[2] - a[0]) * (a[3] - a[1]);
      for (const j of order) {
        if (dead[j] || j === i) continue;
        const b = boxes[j], w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
        if (w <= 0 || h <= 0) continue;
        const inter = w * h, iou = inter / (aa + (b[2] - b[0]) * (b[3] - b[1]) - inter + 1e-6);
        if (iou >= thr) dead[j] = 1;
      }
    }
    return keep;
  },

  // rilevamento: riquadri delle persone (pixel immagine), maschere, palloni
  async detect(src) {
    await this.load();
    const t0 = performance.now();
    const P = this.prep(src);
    const s = this.session;
    const out = await s.run({[s.inputNames[0]]: new ort.Tensor('float32', P.x, [1, 3, this.IH, this.IW])});
    const o0 = out[s.outputNames[0]], o1 = out[s.outputNames[1]];
    const pred = o0.data, A = o0.dims[2];                 // 116 x A
    const protos = o1.data, ph = o1.dims[2], pw = o1.dims[3];
    const boxesM = [], scores = [], idx = [];
    for (let i = 0; i < A; i++) {
      const sc = pred[4 * A + i];
      if (sc <= this.CONF) continue;
      const cx = pred[i], cy = pred[A + i], w = pred[2 * A + i], h = pred[3 * A + i];
      boxesM.push([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]); scores.push(sc); idx.push(i);
    }
    const keep = this.nms(boxesM, scores, this.IOU);
    const sx = pw / this.IW, sy = ph / this.IH, PN = ph * pw;
    const masks = [];
    const union = new Float32Array(PN);
    for (const k of keep) {
      const i = idx[k], b = boxesM[k];
      const coef = new Float32Array(32); for (let c = 0; c < 32; c++) coef[c] = pred[(84 + c) * A + i];
      const x1 = Math.max(0, Math.floor(b[0] * sx) - 1), y1 = Math.max(0, Math.floor(b[1] * sy) - 1);
      const x2 = Math.min(pw, Math.ceil(b[2] * sx) + 1), y2 = Math.min(ph, Math.ceil(b[3] * sy) + 1);
      const m = {x1, y1, x2, y2, w: x2 - x1, data: new Float32Array(Math.max(0, (x2 - x1) * (y2 - y1)))};
      for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) {
        const p = y * pw + x; let v = 0;
        for (let c = 0; c < 32; c++) v += coef[c] * protos[c * PN + p];
        v = 1 / (1 + Math.exp(-v));
        m.data[(y - y1) * m.w + (x - x1)] = v;
        if (v > union[p]) union[p] = v;
      }
      masks.push(m);
    }
    const toImg = b => [(b[0] - P.px) / P.r, (b[1] - P.py) / P.r, (b[2] - P.px) / P.r, (b[3] - P.py) / P.r];
    // palloni (classe COCO 32)
    const bb = [], bs = [];
    for (let i = 0; i < A; i++) {
      const sc = pred[36 * A + i]; if (sc <= 0.12) continue;
      const cx = pred[i], cy = pred[A + i], w = pred[2 * A + i], h = pred[3 * A + i];
      bb.push([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]); bs.push(sc);
    }
    const balls = this.nms(bb, bs, 0.5).map(k => { const b = toImg(bb[k]); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.max(1, (b[3] - b[1]) / 2), bs[k]]; });
    return {P, boxes: keep.map(k => toImg(boxesM[k])), scores: keep.map(k => scores[k]), masks, union, ph, pw, sx, sy, balls, ms: Math.round(performance.now() - t0)};
  },

  // maschera (alfa) di tutti i giocatori alla dimensione ow x oh
  unionCanvas(d, ow, oh) {
    const {ph, pw, P} = d;
    const c0 = document.createElement('canvas'); c0.width = pw; c0.height = ph;
    const g0 = c0.getContext('2d'), id = g0.createImageData(pw, ph);
    for (let i = 0; i < pw * ph; i++) id.data[i * 4 + 3] = Math.round(d.union[i] * 255);
    g0.putImageData(id, 0, 0);
    const c = document.createElement('canvas'); c.width = ow; c.height = oh;
    const g = c.getContext('2d', {willReadFrequently: true}); g.imageSmoothingEnabled = true;
    // il riquadro dell'immagine dentro al letterbox, in coordinate delle maschere
    g.drawImage(c0, P.px * d.sx, P.py * d.sy, P.nw * d.sx, P.nh * d.sy, 0, 0, ow, oh);
    return c;
  },

  async segment(src) {
    const d = await this.detect(src);
    const W = d.P.W, H = d.P.H, k = Math.min(1, 1280 / W), ow = Math.round(W * k), oh = Math.round(H * k);
    const c = this.unionCanvas(d, ow, oh), g = c.getContext('2d', {willReadFrequently: true});
    const im = g.getImageData(0, 0, ow, oh), a = im.data;
    for (let i = 3; i < a.length; i += 4) a[i] = Math.max(0, Math.min(255, Math.round((a[i] / 255 - 0.38) / 0.22 * 255)));   // bordi morbidi
    g.putImageData(im, 0, 0);
    return {mask: c.toDataURL('image/png'), count: d.boxes.length, device: this.device, ms: d.ms};
  },

  // ------------------------------------------------ analisi del campo: giocatori col colore della maglia, palla
  async analyze(src) {
    const d = await this.detect(src);
    const W = d.P.W, H = d.P.H;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(src, 0, 0, W, H);
    const px = g.getImageData(0, 0, W, H).data;
    // erba (come OpenCV: H 28..95 su 0..180, S >= 35, V >= 30) su una griglia ridotta
    const gs = 4, GW = Math.ceil(W / gs), GH = Math.ceil(H / gs), grass = new Uint8Array(GW * GH);
    let gcount = 0;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const i = ((y * gs) * W + x * gs) * 4, hsv = rgb2hsv(px[i], px[i + 1], px[i + 2]);
      if (hsv[0] >= 28 && hsv[0] <= 95 && hsv[1] >= 35 && hsv[2] >= 30) { grass[y * GW + x] = 1; gcount++; }
    }
    const fieldOk = gcount > 0.12 * GW * GH;
    const onField = (x, y) => {
      if (!fieldOk) return true;
      const gx = Math.round(x / gs), gy = Math.round(y / gs), R = Math.max(3, Math.round(GW / 60));
      let n = 0, t = 0;
      for (let yy = Math.max(0, gy - R); yy <= Math.min(GH - 1, gy + R); yy++) for (let xx = Math.max(0, gx - R); xx <= Math.min(GW - 1, gx + R); xx++) { t++; n += grass[yy * GW + xx]; }
      return t && n / t > 0.15;
    };
    const players = [], labs = [];
    d.boxes.forEach((b, i) => {
      const [x1, y1, x2, y2] = b, fx = (x1 + x2) / 2, fy = y2;
      if (y2 - y1 < H * 0.025) return;
      if (!onField(fx, Math.min(H - 1, fy))) return;
      labs.push(jerseyLab(px, W, H, b, d, i));
      players.push({fx: fx / W, fy: fy / H, bw: (x2 - x1) / W, bh: (y2 - y1) / H, score: d.scores[i], role: 'player'});
    });
    // squadre: raggruppo i colori simili
    const valid = labs.map((l, k) => l ? k : -1).filter(k => k >= 0);
    if (valid.length >= 3) {
      const K = Math.min(3, valid.length), {lbl, cen} = kmeans(valid.map(k => labs[k]), K);
      valid.forEach((k, j) => {
        const cc = cen[lbl[j]];
        if (Math.hypot(labs[k][0] - cc[0], labs[k][1] - cc[1], labs[k][2] - cc[2]) < 28) labs[k] = cc;
        players[k].team = lbl[j];
      });
    }
    players.forEach((p, k) => { p.color = labs[k] ? labToHex(labs[k]) : '#ffffff'; });
    let ball = null;
    for (const [bx, by, br, bs] of d.balls.slice().sort((a, b) => b[3] - a[3])) {
      if (!onField(bx, by)) continue;
      ball = {x: bx / W, y: (by + br) / H, cx: bx / W, cy: by / H, r: br / H, score: Math.round(bs * 1000) / 1000};
      break;
    }
    return {players, ball, calib: null, field: fieldOk, size: [W, H], model: 'generico', device: this.device, ms: d.ms};
  },
};

// --- colori (stesse scale di OpenCV a 8 bit)
function rgb2hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  if (h < 0) h += 360;
  return [h / 2, mx ? d / mx * 255 : 0, mx];
}
function hsv2rgb(h, s, v) {
  h *= 2; s /= 255; v /= 255;
  const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
function rgb2lab(r, g, b) {
  const f = u => { u /= 255; return u > 0.04045 ? ((u + 0.055) / 1.055) ** 2.4 : u / 12.92; };
  const R = f(r), G = f(g), B = f(b);
  let X = (0.412453 * R + 0.357580 * G + 0.180423 * B) / 0.950456, Y = 0.212671 * R + 0.715160 * G + 0.072169 * B, Z = (0.019334 * R + 0.119193 * G + 0.950227 * B) / 1.088754;
  const t = u => u > 0.008856 ? Math.cbrt(u) : 7.787 * u + 16 / 116;
  const L = Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y;
  return [L * 255 / 100, 500 * (t(X) - t(Y)) + 128, 200 * (t(Y) - t(Z)) + 128];
}
function lab2rgb(L, a, b) {
  L = L * 100 / 255; a -= 128; b -= 128;
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = t => t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787;
  const X = inv(fx) * 0.950456, Y = L > 8 ? fy ** 3 : L / 903.3, Z = inv(fz) * 1.088754;
  const R = 3.240479 * X - 1.537150 * Y - 0.498535 * Z, G = -0.969256 * X + 1.875992 * Y + 0.041556 * Z, B = 0.055648 * X - 0.204043 * Y + 1.057311 * Z;
  const g = u => 255 * clamp(u > 0.0031308 ? 1.055 * u ** (1 / 2.4) - 0.055 : 12.92 * u, 0, 1);
  return [g(R), g(G), g(B)];
}
function labToHex(lab) {
  const [r, g, b] = lab2rgb(...lab), hsv = rgb2hsv(r, g, b);
  hsv[1] = Math.min(255, hsv[1] * 1.25); hsv[2] = Math.max(125, Math.min(255, hsv[2] * 1.2));   // più vivo sul prato
  return '#' + hsv2rgb(...hsv).map(u => Math.round(clamp(u, 0, 255)).toString(16).padStart(2, '0')).join('');
}
// colore della maglia: mediana Lab del busto, senza erba, solo dentro la sagoma
function jerseyLab(px, W, H, box, d, i) {
  const [x1, y1, x2, y2] = box, bw = x2 - x1, bh = y2 - y1;
  const rx1 = Math.max(0, Math.floor(x1 + bw * .22)), rx2 = Math.min(W, Math.max(rx1 + 1, Math.floor(x2 - bw * .22)));
  const ry1 = Math.max(0, Math.floor(y1 + bh * .17)), ry2 = Math.min(H, Math.max(ry1 + 1, Math.floor(y1 + bh * .47)));
  const m = d.masks[i], P = d.P, Ls = [], As = [], Bs = [];
  const step = Math.max(1, Math.round(Math.sqrt((rx2 - rx1) * (ry2 - ry1) / 900)));
  for (let y = ry1; y < ry2; y += step) for (let x = rx1; x < rx2; x += step) {
    const k = (y * W + x) * 4, r = px[k], g = px[k + 1], b = px[k + 2], hsv = rgb2hsv(r, g, b);
    if (hsv[0] >= 28 && hsv[0] <= 95 && hsv[1] >= 35) continue;          // erba
    if (m) {
      const mx = Math.floor((x * P.r + P.px) * d.sx) - m.x1, my = Math.floor((y * P.r + P.py) * d.sy) - m.y1;
      if (mx < 0 || my < 0 || mx >= m.w || my >= m.y2 - m.y1 || m.data[my * m.w + mx] <= 0.5) continue;
    }
    const l = rgb2lab(r, g, b); Ls.push(l[0]); As.push(l[1]); Bs.push(l[2]);
  }
  if (Ls.length < 6) return null;
  const med = a => { a.sort((p, q) => p - q); return a[a.length >> 1]; };
  return [med(Ls), med(As), med(Bs)];
}
function kmeans(X, K) {
  // kmeans++ deterministico (punto più lontano), 30 iterazioni
  const cen = [X[0].slice()];
  while (cen.length < K) {
    let best = 0, bd = -1;
    X.forEach((x, i) => { const dd = Math.min(...cen.map(c => (x[0] - c[0]) ** 2 + (x[1] - c[1]) ** 2 + (x[2] - c[2]) ** 2)); if (dd > bd) { bd = dd; best = i; } });
    cen.push(X[best].slice());
  }
  let lbl = new Array(X.length).fill(0);
  for (let it = 0; it < 30; it++) {
    lbl = X.map(x => { let b = 0, bd = 1e18; cen.forEach((c, k) => { const dd = (x[0] - c[0]) ** 2 + (x[1] - c[1]) ** 2 + (x[2] - c[2]) ** 2; if (dd < bd) { bd = dd; b = k; } }); return b; });
    cen.forEach((c, k) => { const m = X.filter((x, i) => lbl[i] === k); if (m.length) for (let j = 0; j < 3; j++) c[j] = m.reduce((a, x) => a + x[j], 0) / m.length; });
  }
  return {lbl, cen};
}
