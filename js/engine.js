/* Snip render engine: timeline math, keyframes, layers, transitions, effects, green screen, background removal */
let P = null;                 // current project
const SRC = {}, ELS = {}, GAINS = {}, WORK = {}, BGC = {};
let W = 540, H = 960;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w || 2; c.height = h || 2; return c; };
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const HASF = 'filter' in ctx;
const bgSm = mk(32, 56), bgx = bgSm.getContext('2d');
const mainC = mk(), mx = mainC.getContext('2d'), prevC = mk(), px = prevC.getContext('2d'), curC = mk(), cx = curC.getContext('2d');
const fxC = mk(), fx2 = fxC.getContext('2d'), smC = mk(), smx = smC.getContext('2d');
const tR = mk(), tG = mk(), tB = mk();
const noiseC = (() => { const c = mk(200, 200), g = c.getContext('2d'), d = g.createImageData(200, 200); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return c; })();
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- timeline ---------- */
const cdur = c => Math.max(.05, (c.out - c.in) / c.speed);
function lay() { let s = 0; return P.clips.map((c, i) => { const d = cdur(c), o = { c, i, start: s, dur: d }; s += d; return o; }); }
function total() { const m = P.clips.reduce((a, c) => a + cdur(c), 0); const l = P.layers.reduce((a, x) => Math.max(a, x.end), 0); return Math.max(m, l, 0); }
function mainLen() { return P.clips.reduce((a, c) => a + cdur(c), 0); }
function at(t) { const L = lay(); for (const o of L) if (t < o.start + o.dur) return o; return null; }

/* ---------- keyframes ---------- */
const PROPS = ['x', 'y', 'scale', 'rot', 'opacity'];
const EASE = { lin: u => u, smooth: u => u * u * (3 - 2 * u), out: u => 1 - Math.pow(1 - u, 3), back: u => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); }, bounce: u => { const n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) return n * (u -= 1.5 / d) * u + .75; if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + .9375; return n * (u -= 2.625 / d) * u + .984375; } };
function kv(it, p, lt) {
  const k = it.kf && it.kf[p];
  if (!k || !k.length) return it.base[p];
  if (lt <= k[0].t) return k[0].v;
  const L = k[k.length - 1]; if (lt >= L.t) return L.v;
  for (let i = 0; i < k.length - 1; i++) { const a = k[i], b = k[i + 1]; if (lt < b.t) { const u = (EASE[a.e] || EASE.smooth)((lt - a.t) / (b.t - a.t)); return a.v + (b.v - a.v) * u; } }
  return it.base[p];
}
function setKey(it, p, lt, v, e) {
  it.kf = it.kf || {}; const k = it.kf[p] = it.kf[p] || [];
  const f = k.find(x => Math.abs(x.t - lt) < .06);
  if (f) { f.v = v; if (e) f.e = e; } else { k.push({ t: lt, v, e: e || P.kfEase || 'smooth' }); k.sort((a, b) => a.t - b.t); }
}
const hasKeys = (it, p) => !!(it.kf && it.kf[p] && it.kf[p].length);
function setProp(it, p, lt, v) { if (hasKeys(it, p)) setKey(it, p, lt, v); else it.base[p] = v; }
function itemStart(it) { if (it.kind) return it.start; const o = lay().find(o => o.c === it); return o ? o.start : 0; }
function itemDur(it) { return it.kind ? it.end - it.start : cdur(it); }

/* ---------- media ---------- */
// main-track clips that come from the same file share one player (less memory, no reloading on splits)
const elKey = it => it.kind ? it.id : 's:' + it.srcId;
function elFor(it) {
  const s = SRC[it.srcId]; if (!s) return null; if (s.kind === 'image') return s.img;
  const k = elKey(it);
  if (window.__ovr && window.__ovr[k]) return window.__ovr[k]; // fast export: decoded frame
  if (!ELS[k] || ELS[k]._src !== s.url) {
    const v = document.createElement('video'); v.src = s.url; v._src = s.url; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.disableRemotePlayback = true;
    v.addEventListener('seeked', () => { dirty = true; }); v.addEventListener('loadeddata', () => { dirty = true; });
    ELS[k] = v; wire(k);
  }
  return ELS[k];
}
function srcSize(it, el) { const s = SRC[it.srcId]; if (s.kind === 'image') return [s.img.naturalWidth || s.w, s.img.naturalHeight || s.h]; return [el.videoWidth || el.width || s.w, el.videoHeight || el.height || s.h]; }

/* ---------- audio ---------- */
let AC, master, outG, recDest, musicGain, musicNode;
function ac() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); outG = AC.createGain();
    // limiter: stops loud music + video sound from distorting
    const lim = AC.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12;
    master.connect(lim); lim.connect(outG); outG.connect(AC.destination);
    try { recDest = AC.createMediaStreamDestination(); lim.connect(recDest); } catch (e) { }
    musicGain = AC.createGain(); musicGain.connect(master);
    for (const id in ELS) wire(id);
  }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function wire(id) { if (!AC || GAINS[id] || !ELS[id]) return; try { const n = AC.createMediaElementSource(ELS[id]), g = AC.createGain(); n.connect(g); g.connect(master); GAINS[id] = g; } catch (e) { } }
let MUSICBUF = {};
function startMusic(t) {
  stopMusic(); const m = P.music; if (!AC || !m.id) return; const b = MUSICBUF[m.id]; if (!b) return;
  musicNode = AC.createBufferSource(); musicNode.buffer = b; musicNode.loop = m.id !== 'own' || !!m.loop; musicNode.connect(musicGain);
  let off = (m.offset || 0) + t; if (musicNode.loop) off = off % b.duration;
  if (off < b.duration) musicNode.start(0, off);
  musicNode._ac0 = AC.currentTime; musicNode._et0 = t;
}
// how far the music has drifted from the timeline (seconds)
function musicDrift(t) { return musicNode && musicNode._ac0 != null ? (AC.currentTime - musicNode._ac0) - (t - musicNode._et0) : 0; }
function stopMusic() { if (musicNode) { try { musicNode.stop(); } catch (e) { } musicNode.disconnect(); musicNode = null; } }

let MASTER = null; // the playing main video drives the timeline clock, so it never has to jump to catch up
function syncMedia(t, playing) {
  const want = {}, pre = {}; MASTER = null;
  const o = at(t);
  if (o && SRC[o.c.srcId] && SRC[o.c.srcId].kind === 'video') want[elKey(o.c)] = { it: o.c, st: o.c.in + (t - o.start) * o.c.speed, rate: o.c.speed, lt: t - o.start, dur: o.dur, main: o };
  for (const l of P.layers) if (l.kind === 'media' && SRC[l.srcId] && SRC[l.srcId].kind === 'video') {
    if (t >= l.start && t < l.end) want[elKey(l)] = { it: l, st: Math.min(SRC[l.srcId].dur - .05, l.in + (t - l.start) * l.speed), rate: l.speed, lt: t - l.start, dur: l.end - l.start };
  }
  for (const x of lay()) if (x.start > t && x.start - t < 1.2 && SRC[x.c.srcId] && SRC[x.c.srcId].kind === 'video' && !want[elKey(x.c)]) pre[elKey(x.c)] = x.c.in;
  for (const l of P.layers) if (l.kind === 'media' && l.start > t && l.start - t < 1.2 && SRC[l.srcId] && SRC[l.srcId].kind === 'video') pre[elKey(l)] = l.in;
  for (const k in want) elFor(want[k].it);
  for (const k in ELS) {
    const v = ELS[k], w = want[k], g = GAINS[k];
    if (w) {
      const it = w.it; let vol = it.mute ? 0 : it.vol;
      if (it.fadeIn) vol *= clamp(w.lt / it.fadeIn, 0, 1);
      if (it.fadeOut) vol *= clamp((w.dur - w.lt) / it.fadeOut, 0, 1);
      if (g) g.gain.setTargetAtTime(vol, AC.currentTime, .015); else v.volume = clamp(vol, 0, 1);
      if (playing) {
        const diff = v.currentTime - w.st;
        if (v.paused) { if (Math.abs(diff) > .04) v.currentTime = w.st; v.playbackRate = w.rate; v.play().catch(() => { }); }
        else if (w.main) { if (Math.abs(diff) > .75 && !v.seeking) v.currentTime = w.st; v.playbackRate = w.rate; if (v.readyState >= 2 && !v.seeking) MASTER = { v, it, start: w.main.start }; }
        else if (Math.abs(diff) > 1 && !v.seeking) { v.currentTime = w.st; v.playbackRate = w.rate; }
        else v.playbackRate = Math.abs(diff) > .05 ? w.rate * (diff > 0 ? .94 : 1.06) : w.rate; // gentle catch-up, no audio jumps
      }
      else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - w.st) > .04 && !v.seeking) v.currentTime = w.st; }
    } else {
      if (!v.paused) v.pause();
      if (pre[k] != null && Math.abs(v.currentTime - pre[k]) > .05 && !v.seeking) v.currentTime = pre[k];
    }
  }
}
// time on the timeline according to the playing video (null if it can't be trusted right now)
function masterTime() {
  const m = MASTER; if (!m || m.v.paused || m.v.ended || m.v.seeking) return null;
  if (m.v.currentTime >= m.it.out - .06) return null;
  return m.start + (m.v.currentTime - m.it.in) / m.it.speed;
}

/* ---------- background removal (MediaPipe selfie segmentation, loaded from jsdelivr) ---------- */
const SEG_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/';
const SEG = {
  st: 'idle', masks: {}, busy: false, cov: {}, inC: mk(),
  load() {
    if (this.p) return this.p; this.st = 'loading';
    this.p = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = SEG_BASE + 'selfie_segmentation.js'; s.crossOrigin = 'anonymous';
      const fail = e => { this.st = 'error'; this.p = null; rej(e || new Error('blocked')); };
      s.onload = async () => {
        try {
          const m = new window.SelfieSegmentation({ locateFile: f => SEG_BASE + f });
          m.setOptions({ modelSelection: (typeof SET !== 'undefined' && SET.cutQ === 'accurate') ? 0 : 1, selfieMode: false }); m.onResults(r => this.res(r));
          const c = mk(64, 64); c.getContext('2d').fillRect(0, 0, 64, 64);
          await Promise.race([m.send({ image: c }), new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), 25000))]);
          this.m = m; this.st = 'ready'; res();
        } catch (e) { fail(e); }
      };
      s.onerror = () => fail(); document.head.appendChild(s);
    });
    return this.p;
  },
  // wait for the mask of exactly this frame (used by fast export)
  async now(id, el) {
    const c = this.inC, w = el.width || el.videoWidth, h = el.height || el.videoHeight, k = ((typeof SET !== 'undefined' && SET.cutQ === 'accurate') ? 320 : 192) / Math.max(w, h);
    c.width = Math.max(2, Math.round(w * k)); c.height = Math.max(2, Math.round(h * k)); c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
    while (this.busy) await new Promise(r => setTimeout(r, 5));
    this.busy = true; this.cur = id; try { await this.m.send({ image: c }); } catch (e) { } this.busy = false;
  },
  req(id, el, sw, sh) {
    if (this.st !== 'ready' || this.busy || this.hold) return;
    const c = this.inC, k = ((typeof SET !== 'undefined' && SET.cutQ === 'accurate') ? 320 : 192) / Math.max(sw, sh); c.width = Math.max(2, Math.round(sw * k)); c.height = Math.max(2, Math.round(sh * k));
    try { c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); } catch (e) { return; }
    this.busy = true; this.cur = id;
    this.m.send({ image: c }).catch(() => { }).finally(() => { this.busy = false; });
  },
  res(r) {
    const id = this.cur, m = r.segmentationMask; if (!id || !m) return;
    const c = this.masks[id] || (this.masks[id] = mk()); c.width = m.width; c.height = m.height;
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(m, 0, 0);
    if (!this.cov[id] || this.cov[id].n < 4) {
      const d = g.getImageData(0, 0, c.width, c.height).data; let on = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 128) on++;
      const st = this.cov[id] || (this.cov[id] = { n: 0, sum: 0 }); st.n++; st.sum += on / (d.length / 16);
    }
    dirty = true;
  }
};

/* ---------- per-item processing (green screen, cutout, masks, filter fallback) ---------- */
const adjOn = it => it.adj && Object.values(it.adj).some(v => v);
function filterCss(it) {
  const a = it.adj || {}, f = (FILTERS[it.filter] || FILTERS.none).css; let s = f || '';
  if (a.bright) s += ` brightness(${1 + a.bright})`;
  if (a.exposure) s += ` brightness(${1 + a.exposure * .6}) contrast(${1 + a.exposure * .2})`;
  if (a.contrast) s += ` contrast(${1 + a.contrast})`;
  if (a.sat) s += ` saturate(${1 + a.sat})`;
  if (a.temp > 0) s += ` sepia(${a.temp * .4}) saturate(${1 + a.temp * .3})`;
  if (a.temp < 0) s += ` hue-rotate(${a.temp * 18}deg) saturate(${1 - a.temp * .1})`;
  if (a.hue) s += ` hue-rotate(${a.hue * 180}deg)`;
  if (a.blur) s += ` blur(${a.blur * W * .02}px)`;
  return s.trim() || 'none';
}
function needWork(it) { return (it.key && it.key.on) || (it.rbg && it.rbg.on) || (it.mask && it.mask.type !== 'none') || (!HASF && (it.filter !== 'none' || adjOn(it))); }
function shapePath(g, type, cx0, cy0, r, w, h) {
  g.beginPath();
  if (type === 'circle') g.arc(cx0, cy0, r, 0, Math.PI * 2);
  else if (type === 'rect') g.rect(cx0 - r * (w / h > 1 ? 1.4 : 1), cy0 - r * (w / h > 1 ? 1 : 1.4), r * 2 * (w / h > 1 ? 1.4 : 1), r * 2 * (w / h > 1 ? 1 : 1.4));
  else if (type === 'round') { const rw = r * 1.3, rh = r * 1.3; if (g.roundRect) g.roundRect(cx0 - rw, cy0 - rh, rw * 2, rh * 2, r * .35); else g.rect(cx0 - rw, cy0 - rh, rw * 2, rh * 2); }
  else if (type === 'heart') { const s = r / 16; g.moveTo(cx0, cy0 + 14 * s); for (let a = 0; a <= Math.PI * 2; a += .05) { const x = 16 * Math.pow(Math.sin(a), 3), y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)); g.lineTo(cx0 + x * s, cy0 + y * s); } }
  else if (type === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; g.lineTo(cx0 + Math.cos(a) * rr, cy0 + Math.sin(a) * rr); } }
  else if (type === 'diamond') { g.moveTo(cx0, cy0 - r); g.lineTo(cx0 + r, cy0); g.lineTo(cx0, cy0 + r); g.lineTo(cx0 - r, cy0); }
  else if (type === 'split') g.rect(0, 0, cx0 + (r - Math.min(w, h) / 2) * 0 , h * 4);
  g.closePath();
}
function process(it, el, sw, sh) {
  const big = (it.key && it.key.on) || (it.rbg && it.rbg.on);
  const exp = typeof E !== 'undefined' && E.exporting, k = Math.min(1, (big ? (exp ? 720 : 480) : 1280) / Math.max(sw, sh)), w = Math.max(2, Math.round(sw * k)), h = Math.max(2, Math.round(sh * k));
  const c = WORK[it.id] || (WORK[it.id] = mk()); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d', { willReadFrequently: big }); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
  try { g.drawImage(el, 0, 0, w, h); } catch (e) { return null; }
  // remove background
  if (it.rbg && it.rbg.on) {
    let mode = it.rbg.mode || 'auto';
    const cov = SEG.cov[it.id];
    if (mode === 'auto' && (SEG.st === 'error' || (cov && cov.n >= 3 && cov.sum / cov.n < .02))) mode = 'color';
    if (mode === 'color') colorKey(it, g, w, h, null);
    else { SEG.req(it.id, el, sw, sh); const m = SEG.masks[it.id]; if (m) { g.globalCompositeOperation = 'destination-in'; g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, w, h); g.globalCompositeOperation = 'source-over'; } }
  }
  if (it.key && it.key.on) colorKey(it, g, w, h, it.key);
  // filter fallback (no ctx.filter, e.g. older Safari)
  if (!HASF && (it.filter !== 'none' || adjOn(it))) {
    const f = FILTERS[it.filter], a = it.adj || {};
    const tint = (mode, col, al) => { g.globalCompositeOperation = mode; g.globalAlpha = al; g.fillStyle = col; g.fillRect(0, 0, w, h); };
    g.save();
    if (f && f.ov) tint(f.ov[0], f.ov[1], f.ov[2]);
    if (a.bright || a.exposure) { const b = (a.bright || 0) + (a.exposure || 0) * .6; tint(b > 0 ? 'lighter' : 'multiply', b > 0 ? '#ffffff' : '#000000', Math.min(.6, Math.abs(b) * .5)); if (b < 0) tint('source-over', '#000', Math.min(.6, -b * .5)); }
    if (a.sat < 0) tint('saturation', '#808080', Math.min(1, -a.sat));
    if (a.temp) tint('soft-light', a.temp > 0 ? '#ff9a3c' : '#3c8cff', Math.abs(a.temp) * .6);
    g.restore(); g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-in'; try { g.drawImage(el, 0, 0, w, h); } catch (e) { } g.globalCompositeOperation = 'source-over';
  }
  // shape mask
  if (it.mask && it.mask.type !== 'none') {
    const m = it.mask, mc = WORK[it.id + 'm'] || (WORK[it.id + 'm'] = mk()); mc.width = w; mc.height = h; const mg = mc.getContext('2d');
    const r = Math.min(w, h) / 2 * (m.size || .8), fe = (m.feather || 0) * Math.min(w, h) * .15, off = w * 3;
    const mx0 = w / 2 + (m.x || 0) * w, my0 = h / 2 + (m.y || 0) * h;
    mg.save(); if (fe > 0) { mg.shadowColor = '#000'; mg.shadowBlur = fe; mg.shadowOffsetX = off; mg.translate(-off, 0); }
    mg.fillStyle = '#000';
    if (m.type === 'split') { mg.beginPath(); mg.rect(0, 0, mx0, h); } else shapePath(mg, m.type, mx0, my0, r, w, h);
    mg.fill(); mg.restore();
    g.globalCompositeOperation = m.invert ? 'destination-out' : 'destination-in'; g.drawImage(mc, 0, 0); g.globalCompositeOperation = 'source-over';
  }
  return c;
}
function colorKey(it, g, w, h, key) {
  const id = g.getImageData(0, 0, w, h), d = id.data;
  let kr, kg, kb, tol, soft, spill;
  if (key) { const n = parseInt(key.color.slice(1), 16); kr = n >> 16; kg = n >> 8 & 255; kb = n & 255; tol = 20 + key.strength * 110; soft = 4 + key.soft * 70; spill = key.spill !== false; }
  else {
    let bg = BGC[it.id];
    if (!bg) { let r = 0, gg = 0, b = 0, n = 0; const add = i => { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }; for (let x = 0; x < w; x += 4) { add(x * 4); add(((h - 1) * w + x) * 4); } for (let y = 0; y < h; y += 4) { add(y * w * 4); add((y * w + w - 1) * 4); } bg = BGC[it.id] = [r / n, gg / n, b / n]; }
    [kr, kg, kb] = bg; tol = 30 + (it.rbg.tol != null ? it.rbg.tol : .5) * 90; soft = 30; spill = false;
  }
  const kcb = -.169 * kr - .331 * kg + .5 * kb, kcr = .5 * kr - .419 * kg - .081 * kb, kY = .299 * kr + .587 * kg + .114 * kb;
  const greenish = kg > kr && kg > kb, blueish = kb > kr && kb > kg;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    const cb = -.169 * r - .331 * gg + .5 * b, cr = .5 * r - .419 * gg - .081 * b;
    let dist = Math.hypot(cb - kcb, cr - kcr);
    if (!key) dist = Math.hypot(r - kr, gg - kg, b - kb) * .6;
    else if (Math.abs(kcb) + Math.abs(kcr) < 25) dist = Math.hypot(dist, (.299 * r + .587 * gg + .114 * b - kY) * .5);
    const a = dist < tol ? 0 : dist < tol + soft ? (dist - tol) / soft : 1;
    d[i + 3] = d[i + 3] * a;
    if (spill && a > 0) { if (greenish && gg > Math.max(r, b)) d[i + 1] = Math.max(r, b); if (blueish && b > Math.max(r, gg)) d[i + 2] = Math.max(r, gg); }
  }
  g.putImageData(id, 0, 0);
}

/* ---------- drawing items ---------- */
let hits = [];
const blendOp = b => (BLENDS.find(x => x[0] === b) || BLENDS[0])[2];
function drawMedia(g, it, lt, isMain) {
  const el = elFor(it); if (!el) return;
  if (el.tagName === 'VIDEO' && el.readyState < 2) { if (isMain && !el._shown) { g.save(); g.fillStyle = '#111'; g.fillRect(0, 0, W, H); g.fillStyle = '#777'; g.font = `600 ${Math.round(W * .04)}px Outfit, sans-serif`; g.textAlign = 'center'; g.fillText('Loading video…', W / 2, H / 2); g.restore(); } if (!el._shown) return; }
  if (el.tagName === 'VIDEO' && el.readyState >= 2) el._shown = true;
  let [sw, sh] = srcSize(it, el); if (!sw || !sh) return;
  let src = el;
  if (needWork(it)) { const c = process(it, el, sw, sh); if (c) src = c; }
  const fill = isMain && it.fit !== 'fit';
  let bs = isMain ? (fill ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh)) : Math.min(W / sw, H / sh);
  if (SRC[it.srcId].kind === 'image' && it.kb) bs *= 1 + .08 * clamp(lt / Math.max(itemDur(it), .1), 0, 1);
  const x = kv(it, 'x', lt), y = kv(it, 'y', lt), sc = kv(it, 'scale', lt), rot = kv(it, 'rot', lt), op = kv(it, 'opacity', lt);
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.globalAlpha = clamp(op, 0, 1); if (!isMain) g.globalCompositeOperation = blendOp(it.blend);
  g.translate(W / 2 + x * W, H / 2 + y * H); g.rotate(rot * Math.PI / 180); g.scale(sc * (it.flipH ? -1 : 1), sc * (it.flipV ? -1 : 1));
  if (HASF) { const f = filterCss(it); if (f !== 'none') g.filter = f; }
  const dw = sw * bs, dh = sh * bs;
  try { g.drawImage(src, -dw / 2, -dh / 2, dw, dh); } catch (e) { }
  g.restore();
  hits.push({ id: it.id, cx: W / 2 + x * W, cy: H / 2 + y * H, hw: Math.min(dw * sc, isMain ? W * 3 : 1e9) / 2, hh: Math.min(dh * sc, isMain ? H * 3 : 1e9) / 2, rot: rot * Math.PI / 180 });
}
function drawBg(g, o, lt) {
  const b = P.bg || { type: 'black' };
  g.fillStyle = b.type === 'color' ? b.color : '#000'; g.fillRect(0, 0, W, H);
  if (b.type === 'grad') { const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, b.c1 || '#ff5a36'); gr.addColorStop(1, b.c2 || '#3a5bd8'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  if (b.type === 'blur' && o) {
    const el = elFor(o.c); if (!el) return; const [sw, sh] = srcSize(o.c, el); if (!sw) return;
    const bh = Math.max(2, Math.round(32 * H / W)); if (bgSm.height !== bh) bgSm.height = bh; const k = Math.max(32 / sw, bh / sh);
    try { bgx.drawImage(el, (32 - sw * k) / 2, (bh - sh * k) / 2, sw * k, sh * k); g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(bgSm, 0, 0, W, H); g.fillStyle = '#0003'; g.fillRect(0, 0, W, H); g.restore(); } catch (e) { }
  }
}
function pixelate(g, src, blocks) { smC.width = Math.max(1, Math.round(W / blocks)); smC.height = Math.max(1, Math.round(H / blocks)); smx.drawImage(src, 0, 0, smC.width, smC.height); g.save(); g.imageSmoothingEnabled = false; g.drawImage(smC, 0, 0, W, H); g.restore(); }
function trans(g, ty, p, A, B) {
  const e = p * p * (3 - 2 * p), q = 1 - Math.abs(p - .5) * 2;
  g.save();
  const d = (c, x = 0, y = 0, sx = 1, sy = sx) => g.drawImage(c, x + W * (1 - sx) / 2, y + H * (1 - sy) / 2, W * sx, H * sy);
  const clipB = path => { d(A); g.beginPath(); path(); g.clip(); d(B); };
  switch (ty) {
    case 'fade': d(A); g.globalAlpha = e; d(B); break;
    case 'black': case 'white': d(p < .5 ? A : B); g.fillStyle = ty === 'black' ? '#000' : '#fff'; g.globalAlpha = ty === 'black' ? q : (p < .3 ? p / .3 : 1 - (p - .3) / .7); g.fillRect(0, 0, W, H); break;
    case 'slideL': d(A); d(B, (1 - e) * W); break;
    case 'slideR': d(A); d(B, (e - 1) * W); break;
    case 'slideU': d(A); d(B, 0, (1 - e) * H); break;
    case 'slideD': d(A); d(B, 0, (e - 1) * H); break;
    case 'pushL': d(A, -e * W); d(B, (1 - e) * W); break;
    case 'pushR': d(A, e * W); d(B, (e - 1) * W); break;
    case 'zoomIn': g.globalAlpha = 1 - e; d(A, 0, 0, 1 + e * .8); g.globalAlpha = e; d(B, 0, 0, 1.3 - .3 * e); break;
    case 'zoomOut': d(B, 0, 0, .6 + .4 * e); g.globalAlpha = 1 - e; d(A, 0, 0, 1 - .5 * e); break;
    case 'spin': d(A); g.translate(W / 2, H / 2); g.rotate((1 - e) * -Math.PI); g.scale(e, e); g.drawImage(B, -W / 2, -H / 2); break;
    case 'wipeL': clipB(() => g.rect(W * (1 - e), 0, W * e, H)); break;
    case 'wipeR': clipB(() => g.rect(0, 0, W * e, H)); break;
    case 'wipeU': clipB(() => g.rect(0, H * (1 - e), W, H * e)); break;
    case 'wipeD': clipB(() => g.rect(0, 0, W, H * e)); break;
    case 'circle': clipB(() => g.arc(W / 2, H / 2, e * Math.hypot(W, H) / 2, 0, 7)); break;
    case 'heart': d(A); shapePath(g, 'heart', W / 2, H / 2, e * Math.max(W, H) * 1.1, W, H); g.clip(); d(B); break;
    case 'diamond': d(A); shapePath(g, 'diamond', W / 2, H / 2, e * (W + H) / 1.6, W, H); g.clip(); d(B); break;
    case 'blinds': clipB(() => { for (let i = 0; i < 10; i++) g.rect(0, i * H / 10, W, H / 10 * e); }); break;
    case 'clock': clipB(() => { g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, Math.hypot(W, H), -Math.PI / 2, -Math.PI / 2 + e * Math.PI * 2); }); break;
    case 'pixel': pixelate(g, p < .5 ? A : B, 2 + q * 40); break;
    case 'glitch': { const S = p < .5 ? A : B; d(S); for (let i = 0; i < 8; i++) { const y = hash(i + Math.floor(p * 20)) * H, h = H * .03 + hash(i * 3) * H * .08, dx = (hash(i * 7 + Math.floor(p * 30)) - .5) * W * .3 * q; g.drawImage(S, 0, y, W, h, dx, y, W, h); } break; }
    case 'blur': if (HASF) { g.filter = `blur(${q * W * .03}px)`; } d(A); g.globalAlpha = e; d(B); break;
    case 'flip': { const s = Math.abs(Math.cos(p * Math.PI)); g.translate(W / 2, 0); g.scale(Math.max(.01, s), 1); g.drawImage(p < .5 ? A : B, -W / 2, 0); break; }
    case 'doors': d(B); g.drawImage(A, 0, 0, W / 2, H, -e * W / 2, 0, W / 2, H); g.drawImage(A, W / 2, 0, W / 2, H, W / 2 + e * W / 2, 0, W / 2, H); break;
    case 'shake': { const a = q * W * .06; d(A, (hash(p * 99) - .5) * a, (hash(p * 77) - .5) * a); g.globalAlpha = e; d(B, (hash(p * 55) - .5) * a, (hash(p * 33) - .5) * a); break; }
    case 'stretch': g.globalAlpha = 1 - e; d(A, 0, 0, 1 + e * 2, 1); g.globalAlpha = e; d(B, 0, 0, 3 - 2 * e, 1); break;
    default: d(B);
  }
  g.restore();
}

/* ---------- effects (whole frame) ---------- */
function copyFrame() { fx2.globalCompositeOperation = 'source-over'; fx2.clearRect(0, 0, W, H); fx2.drawImage(cv, 0, 0); return fxC; }
function particles(g, n, t, amt, draw) { for (let i = 0; i < n * amt; i++) draw(i, hash(i), hash(i + 31), hash(i + 77)); }
function applyFx(g, f, lt, t, amt, dur) {
  g.save();
  const beat = (P.music && P.music.bpm) ? 60 / P.music.bpm : .5;
  switch (f) {
    case 'glitch': { const S = copyFrame(), on = hash(Math.floor(t * 12)) < .55 * amt + .1; if (on) { for (let i = 0; i < 7; i++) { const y = hash(i + Math.floor(t * 24)) * H, h = H * (.02 + hash(i * 5 + Math.floor(t * 9)) * .08), dx = (hash(i * 13 + Math.floor(t * 30)) - .5) * W * .25 * amt; g.drawImage(S, 0, y, W, h, dx, y, W, h); } g.globalCompositeOperation = 'screen'; g.globalAlpha = .35 * amt; g.drawImage(S, W * .015 * amt, 0); } break; }
    case 'rgb': { const S = copyFrame(), off = W * .012 * amt * (1 + Math.sin(t * 7)); for (const [c, col] of [[tR, '#ff0000'], [tG, '#00ff00'], [tB, '#0000ff']]) { if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); x.drawImage(S, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, W, H); } g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.drawImage(tR, -off, 0); g.drawImage(tG, 0, 0); g.drawImage(tB, off, 0); break; }
    case 'shake': { const S = copyFrame(), a = W * .03 * amt; g.translate((hash(Math.floor(t * 30)) - .5) * a, (hash(Math.floor(t * 30) + 9) - .5) * a); g.drawImage(S, -W * .03, -H * .03, W * 1.06, H * 1.06); break; }
    case 'pulse': { const S = copyFrame(), ph = (t % beat) / beat, k = 1 + .1 * amt * Math.pow(1 - ph, 3); g.drawImage(S, W * (1 - k) / 2, H * (1 - k) / 2, W * k, H * k); break; }
    case 'zoomblur': { const S = copyFrame(); for (let i = 1; i <= 5; i++) { const k = 1 + i * .025 * amt; g.globalAlpha = .18; g.drawImage(S, W * (1 - k) / 2, H * (1 - k) / 2, W * k, H * k); } break; }
    case 'strobe': if ((t % beat) / beat < .15) { g.fillStyle = '#fff'; g.globalAlpha = .7 * amt; g.fillRect(0, 0, W, H); } break;
    case 'vhs': case 'scan': { g.fillStyle = '#0003'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.5); if (f === 'scan') break; g.globalCompositeOperation = 'overlay'; g.globalAlpha = .12 * amt; g.fillStyle = g.createPattern(noiseC, 'repeat'); g.translate(hash(t) * 200, hash(t + 1) * 200); g.fillRect(-200, -200, W + 400, H + 400); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; const fs = W * .045; g.font = `700 ${fs}px "Space Mono",monospace`; g.fillStyle = '#fff'; g.shadowColor = '#f0f'; g.shadowOffsetX = 2; g.textAlign = 'left'; g.fillText('PLAY ▶', W * .06, H * .06 + fs); g.textAlign = 'right'; g.fillText(fmt(t).replace('.', ':'), W * .94, H * .94); const y = (t * .3 % 1) * H; g.globalAlpha = .15; g.fillStyle = '#fff'; g.fillRect(0, y, W, H * .02); break; }
    case 'grain': g.globalCompositeOperation = 'overlay'; g.globalAlpha = .18 * amt; g.fillStyle = g.createPattern(noiseC, 'repeat'); g.translate(hash(t) * 200, hash(t + 2) * 200); g.fillRect(-200, -200, W + 400, H + 400); break;
    case 'oldfilm': { g.globalCompositeOperation = 'color'; g.globalAlpha = .6 * amt; g.fillStyle = '#a0783c'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = .5 * amt; g.strokeStyle = '#fff'; for (let i = 0; i < 3; i++) if (hash(Math.floor(t * 8) + i) > .5) { const x = hash(Math.floor(t * 8) * 3 + i) * W; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 3, H); g.stroke(); } g.globalAlpha = .12 * amt * hash(Math.floor(t * 20)); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .7); v.addColorStop(0, '#0000'); v.addColorStop(1, '#000c'); g.globalAlpha = amt; g.fillStyle = v; g.fillRect(0, 0, W, H); break; }
    case 'pixel': pixelate(g, copyFrame(), 4 + amt * 40); break;
    case 'bwflash': if (Math.floor(t / beat) % 2 === 0) { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.globalAlpha = amt; g.fillRect(0, 0, W, H); } break;
    case 'leak': { g.globalCompositeOperation = 'screen'; const x = W * (.3 + .4 * Math.sin(t * .7)), y = H * (.25 + .15 * Math.cos(t * .5)), r = g.createRadialGradient(x, y, 0, x, y, Math.max(W, H) * .6); r.addColorStop(0, '#ff8a3c99'); r.addColorStop(.5, '#ff3c8a44'); r.addColorStop(1, '#0000'); g.globalAlpha = amt; g.fillStyle = r; g.fillRect(0, 0, W, H); break; }
    case 'glow': { const S = copyFrame(); smC.width = Math.round(W / 8); smC.height = Math.round(H / 8); smx.drawImage(S, 0, 0, smC.width, smC.height); g.globalCompositeOperation = 'screen'; g.globalAlpha = .5 * amt; g.imageSmoothingQuality = 'high'; g.drawImage(smC, 0, 0, W, H); break; }
    case 'spot': { const x = W * (.5 + .3 * Math.sin(t * .9)), y = H * (.45 + .2 * Math.cos(t * .7)), r = g.createRadialGradient(x, y, Math.min(W, H) * .1, x, y, Math.min(W, H) * .6); r.addColorStop(0, '#0000'); r.addColorStop(1, '#000e'); g.globalAlpha = amt; g.fillStyle = r; g.fillRect(0, 0, W, H); break; }
    case 'vignette': { const r = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75); r.addColorStop(0, '#0000'); r.addColorStop(1, '#000b'); g.globalAlpha = amt; g.fillStyle = r; g.fillRect(0, 0, W, H); break; }
    case 'rainbow': g.globalCompositeOperation = 'hue'; g.globalAlpha = .5 * amt; g.fillStyle = `hsl(${(t * 120) % 360},90%,50%)`; g.fillRect(0, 0, W, H); break;
    case 'duotone': { g.globalCompositeOperation = 'color'; const r = g.createLinearGradient(0, 0, W, H); r.addColorStop(0, '#ff4fd8'); r.addColorStop(1, '#3ad0ff'); g.globalAlpha = .8 * amt; g.fillStyle = r; g.fillRect(0, 0, W, H); break; }
    case 'snow': g.fillStyle = '#fff'; particles(g, 120, t, amt, (i, a, b, c) => { const s = 1 + c * W * .006; const y = ((b + t * (.05 + c * .1)) % 1) * H, x = (a * W + Math.sin(t + i) * W * .02); g.globalAlpha = .5 + c * .5; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }); break;
    case 'rain': g.strokeStyle = '#cfe8ff'; g.lineWidth = Math.max(1, W * .002); particles(g, 160, t, amt, (i, a, b, c) => { const y = ((b + t * (.8 + c)) % 1) * H, x = a * W; g.globalAlpha = .3 + c * .4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - W * .01, y + H * .04); g.stroke(); }); g.globalAlpha = .15 * amt; g.fillStyle = '#123'; g.fillRect(0, 0, W, H); break;
    case 'confetti': { const cols = ['#ff5a36', '#ffe14d', '#3ad0ff', '#ff4fd8', '#9cff57']; particles(g, 90, t, amt, (i, a, b, c) => { const y = ((b + t * (.15 + c * .2)) % 1) * H, x = a * W + Math.sin(t * 2 + i) * W * .03; g.save(); g.translate(x, y); g.rotate(t * 3 + i); g.fillStyle = cols[i % 5]; g.fillRect(-W * .008, -W * .004, W * .016, W * .008); g.restore(); }); break; }
    case 'hearts': case 'bubbles': case 'sparkle': particles(g, f === 'sparkle' ? 50 : 30, t, amt, (i, a, b, c) => {
      const y = (1 - ((b + t * (.05 + c * .08)) % 1)) * H, x = a * W + Math.sin(t + i) * W * .03, s = W * (.015 + c * .03);
      g.save(); g.translate(x, y);
      if (f === 'hearts') { g.fillStyle = '#ff4f7b'; g.globalAlpha = .8; shapePath(g, 'heart', 0, 0, s, 1, 1); g.fill(); }
      else if (f === 'bubbles') { g.strokeStyle = '#ffffffaa'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, s, 0, 7); g.stroke(); }
      else { const tw = .5 + .5 * Math.sin(t * 6 + i); g.globalAlpha = tw; g.fillStyle = '#fff6c2'; shapePath(g, 'star', 0, 0, s * .8, 1, 1); g.fill(); }
      g.restore();
    }); break;
    case 'mirror': { const S = copyFrame(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(S, 0, 0, W / 2, H, 0, 0, W / 2, H); break; }
    case 'kaleido': { const S = copyFrame(); g.drawImage(S, 0, 0, W / 2, H / 2, 0, 0, W / 2, H / 2); g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(S, 0, 0, W / 2, H / 2, 0, 0, W / 2, H / 2); g.restore(); g.translate(0, H); g.scale(1, -1); g.drawImage(S, 0, 0, W / 2, H / 2, 0, 0, W / 2, H / 2); g.translate(W, 0); g.scale(-1, 1); g.drawImage(S, 0, 0, W / 2, H / 2, 0, 0, W / 2, H / 2); break; }
    case 'split4': { const S = copyFrame(); for (let i = 0; i < 4; i++) g.drawImage(S, (i % 2) * W / 2, Math.floor(i / 2) * H / 2, W / 2, H / 2); break; }
    case 'split3': { const S = copyFrame(); for (let i = 0; i < 3; i++) g.drawImage(S, 0, H / 3, W, H / 3, 0, i * H / 3, W, H / 3); break; }
    case 'blur': { const S = copyFrame(); if (HASF) { g.filter = `blur(${amt * W * .02}px)`; g.drawImage(S, 0, 0); } else { smC.width = Math.round(W / (2 + amt * 10)); smC.height = Math.round(H / (2 + amt * 10)); smx.drawImage(S, 0, 0, smC.width, smC.height); g.drawImage(smC, 0, 0, W, H); } break; }
    case 'invert': g.globalCompositeOperation = 'difference'; g.globalAlpha = amt; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); break;
    case 'fisheye': { const S = copyFrame(), r = Math.min(W, H) * .4, k = 1 + .5 * amt; g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.clip(); g.drawImage(S, W / 2 - r / k, H / 2 - r / k, 2 * r / k, 2 * r / k, W / 2 - r, H / 2 - r, 2 * r, 2 * r); break; }
    case 'bars': { const h = H * .11 * amt * clamp(lt / .4, 0, 1); g.fillStyle = '#000'; g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h); break; }
  }
  g.restore();
}

/* ---------- text & stickers ---------- */
function fontStr(name, px) { return `${fontW(name)} ${px}px "${name}", Outfit, sans-serif`; }
function lum(h) { const n = parseInt((h || '#fff').slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255; }
function drawText(g, tx, lt, t) {
  let text = tx.up ? tx.text.toUpperCase() : tx.text; if (!text.trim()) return;
  const dur = tx.end - tx.start, fs = W * tx.size / 100;
  g.save(); g.font = fontStr(tx.font, fs); g.textBaseline = 'middle';
  const ls = (tx.ls || 0) * fs / 100;
  const mw = s => g.measureText(s).width + ls * Math.max(0, s.length - 1);
  const lines = []; for (const para of text.split('\n')) { let ln = ''; for (const w of para.split(/\s+/)) { const tr = ln ? ln + ' ' + w : w; if (mw(tr) > W * .88 && ln) { lines.push(ln); ln = w; } else ln = tr; } lines.push(ln); }
  const lh = fs * (tx.lh || 1.2), bw = Math.max(...lines.map(mw)), bh = lh * lines.length;
  const ia = clamp(lt / (tx.inD || .5), 0, 1), oa = clamp((dur - lt) / (tx.outD || .4), 0, 1);
  let sc = 1, al = 1, dx = 0, dy = 0, rot = 0, chars = Infinity, col = tx.color, blur = 0;
  const eo = u => 1 - Math.pow(1 - u, 3);
  switch (tx.in) {
    case 'fade': al *= ia; break; case 'pop': sc *= ia < 1 ? EASE.back(ia) : 1; al *= Math.min(1, ia * 3); break;
    case 'zoom': sc *= .3 + .7 * eo(ia); al *= ia; break; case 'slideU': dy += (1 - eo(ia)) * H * .08; al *= ia; break;
    case 'slideD': dy -= (1 - eo(ia)) * H * .08; al *= ia; break; case 'slideL': dx += (1 - eo(ia)) * W * .5; al *= ia; break;
    case 'slideR': dx -= (1 - eo(ia)) * W * .5; al *= ia; break; case 'type': chars = Math.floor(lt * 20); break;
    case 'bounce': sc *= ia < 1 ? EASE.bounce(ia) : 1; break; case 'spin': rot += (1 - eo(ia)) * -360; sc *= eo(ia); break;
    case 'drop': dy -= (1 - EASE.bounce(ia)) * H * .3; break; case 'blur': al *= ia; blur = (1 - ia) * fs * .3; break;
  }
  if (tx.out && tx.out !== 'none' && oa < 1) switch (tx.out) {
    case 'fade': al *= oa; break; case 'pop': sc *= .6 + .4 * oa; al *= oa; break; case 'zoom': sc *= 1 + (1 - oa); al *= oa; break;
    case 'slideU': dy -= (1 - oa) * H * .08; al *= oa; break; case 'slideD': dy += (1 - oa) * H * .08; al *= oa; break; case 'spin': rot += (1 - oa) * 360; sc *= oa; break;
  }
  switch (tx.loop) {
    case 'pulse': sc *= 1 + .06 * Math.sin(t * 6); break; case 'wiggle': rot += Math.sin(t * 8) * 4; break;
    case 'float': dy += Math.sin(t * 2) * H * .01; break; case 'shake': dx += (hash(Math.floor(t * 25)) - .5) * fs * .15; dy += (hash(Math.floor(t * 25) + 3) - .5) * fs * .15; break;
    case 'rainbow': col = `hsl(${(t * 140) % 360},95%,60%)`; break; case 'flicker': al *= hash(Math.floor(t * 14)) > .15 ? 1 : .15; break;
  }
  const X = W / 2 + kv(tx, 'x', lt) * W, Y = H / 2 + kv(tx, 'y', lt) * H, S = kv(tx, 'scale', lt), R = kv(tx, 'rot', lt), O = kv(tx, 'opacity', lt);
  hits.push({ id: tx.id, cx: X, cy: Y, hw: (bw / 2 + fs * .3) * S, hh: (bh / 2 + fs * .2) * S, rot: R * Math.PI / 180 });
  g.globalAlpha = clamp(al * O, 0, 1); g.translate(X + dx, Y + dy); g.rotate((R + rot) * Math.PI / 180); g.scale(Math.max(.01, sc * S), Math.max(.01, sc * S));
  if (blur && HASF) g.filter = `blur(${blur}px)`;
  const align = tx.align || 'center';
  const perChar = !!ls || tx.loop === 'wave';
  let shown = 0;
  lines.forEach((l, i) => {
    let s = l; if (chars !== Infinity) { s = l.slice(0, Math.max(0, chars - shown)); shown += l.length + 1; }
    const y = (i - (lines.length - 1) / 2) * lh, lw = mw(l);
    const x0 = align === 'left' ? -bw / 2 : align === 'right' ? bw / 2 - lw : -lw / 2;
    if (tx.box) { const pad = fs * .3; g.save(); g.globalAlpha *= tx.boxOp == null ? 1 : tx.boxOp; g.fillStyle = tx.boxCol || '#000'; g.beginPath(); if (g.roundRect) g.roundRect(x0 - pad, y - lh / 2, lw + pad * 2, lh, fs * (tx.boxR == null ? .25 : tx.boxR)); else g.rect(x0 - pad, y - lh / 2, lw + pad * 2, lh); g.fill(); g.restore(); }
    if (!s) return;
    const paint = (str, x, yy) => {
      g.textAlign = 'left';
      if (tx.glow) { g.shadowColor = col; g.shadowBlur = fs * .5; g.fillStyle = col; g.fillText(str, x, yy); g.shadowBlur = fs * .15; g.fillStyle = '#fff'; g.fillText(str, x, yy); g.shadowBlur = 0; return; }
      if (tx.shadow) { g.shadowColor = '#000b'; g.shadowBlur = fs * .25; g.shadowOffsetY = fs * .06; }
      if (tx.stroke && tx.sw) { g.lineJoin = 'round'; g.lineWidth = fs * tx.sw / 100; g.strokeStyle = tx.stroke; g.strokeText(str, x, yy); g.shadowColor = 'transparent'; }
      g.fillStyle = col; g.fillText(str, x, yy); g.shadowColor = 'transparent';
    };
    if (perChar) { let x = x0; [...s].forEach((ch, k) => { const wy = tx.loop === 'wave' ? Math.sin(t * 6 + k * .6) * fs * .15 : 0; paint(ch, x, y + wy); x += g.measureText(ch).width + ls; }); }
    else paint(s, x0, y);
  });
  g.restore();
}
function drawSticker(g, st, lt, t) {
  const dur = st.end - st.start, ia = clamp(lt / .35, 0, 1), oa = clamp((dur - lt) / .3, 0, 1);
  const X = W / 2 + kv(st, 'x', lt) * W, Y = H / 2 + kv(st, 'y', lt) * H, S = kv(st, 'scale', lt) * (st.in === 'none' ? 1 : EASE.back(ia)), R = kv(st, 'rot', lt), O = kv(st, 'opacity', lt) * oa;
  let r = W * .12; const bob = st.loop === 'pulse' ? 1 + .06 * Math.sin(t * 6) : 1;
  hits.push({ id: st.id, cx: X, cy: Y, hw: r * 1.1 * Math.abs(S), hh: r * 1.1 * Math.abs(S), rot: R * Math.PI / 180 });
  g.save(); g.globalAlpha = clamp(O, 0, 1); g.translate(X, Y); g.rotate(R * Math.PI / 180); g.scale(S * bob, S * bob);
  const c = st.color || '#ff2b2b';
  if (st.emoji) { g.font = `${r * 1.6}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(st.emoji, 0, r * .08); g.restore(); return; }
  g.lineJoin = 'round'; g.lineCap = 'round';
  const pill = (label, bg, fg, icon) => { g.font = `800 ${r * .42}px Outfit,sans-serif`; const w = g.measureText(label).width + r * (icon ? 1.1 : .7); g.fillStyle = bg; g.beginPath(); g.roundRect ? g.roundRect(-w / 2, -r * .38, w, r * .76, r * .2) : g.rect(-w / 2, -r * .38, w, r * .76); g.fill(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, icon ? r * .2 : 0, r * .02); if (icon) icon(-w / 2 + r * .45); };
  switch (st.shape) {
    case 'arrow': g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = r * .06; g.beginPath(); g.moveTo(-r, -r * .18); g.lineTo(r * .2, -r * .18); g.lineTo(r * .2, -r * .5); g.lineTo(r, 0); g.lineTo(r * .2, r * .5); g.lineTo(r * .2, r * .18); g.lineTo(-r, r * .18); g.closePath(); g.stroke(); g.fill(); break;
    case 'ring': g.strokeStyle = c; g.lineWidth = r * .14; g.beginPath(); g.ellipse(0, 0, r, r * .8, 0, 0, 7); g.stroke(); break;
    case 'star': g.fillStyle = c; shapePath(g, 'star', 0, 0, r, 1, 1); g.fill(); break;
    case 'heart': g.fillStyle = c; shapePath(g, 'heart', 0, 0, r, 1, 1); g.fill(); break;
    case 'burst': g.fillStyle = c; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, rr = i % 2 ? r * .7 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.fill(); break;
    case 'subscribe': pill('SUBSCRIBE', '#e62117', '#fff'); break;
    case 'like': pill('LIKE', '#ffffff', '#111', x => { g.fillStyle = '#3ad0ff'; g.font = `${r * .4}px sans-serif`; g.fillText('\u{1F44D}', x, 0); }); break;
    case 'bell': g.fillStyle = c === '#ff2b2b' ? '#ffd23f' : c; g.beginPath(); g.moveTo(-r * .6, r * .4); g.quadraticCurveTo(-r * .6, -r * .7, 0, -r * .7); g.quadraticCurveTo(r * .6, -r * .7, r * .6, r * .4); g.closePath(); g.fill(); g.beginPath(); g.arc(0, r * .55, r * .15, 0, 7); g.fill(); break;
    case 'check': g.strokeStyle = c === '#ff2b2b' ? '#14b89c' : c; g.lineWidth = r * .22; g.beginPath(); g.moveTo(-r * .6, 0); g.lineTo(-r * .15, r * .45); g.lineTo(r * .7, -r * .5); g.stroke(); break;
    case 'cross': g.strokeStyle = c; g.lineWidth = r * .22; g.beginPath(); g.moveTo(-r * .55, -r * .55); g.lineTo(r * .55, r * .55); g.moveTo(r * .55, -r * .55); g.lineTo(-r * .55, r * .55); g.stroke(); break;
    case 'speech': g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, -r * .1, r, r * .6, 0, 0, 7); g.moveTo(-r * .3, r * .4); g.lineTo(-r * .55, r * .8); g.lineTo(0, r * .45); g.fill(); break;
    case 'underline': g.strokeStyle = c; g.lineWidth = r * .14; g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, r * .25, r, -r * .05); g.stroke(); break;
  }
  g.restore();
}

/* ---------- full frame ---------- */
let dirty = true;
function render(t, opts = {}) {
  hits = [];
  if (!P) return;
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  const o = at(t);
  // main track
  if (o) {
    const lt = t - o.start, inT = o.i > 0 && o.c.tr && o.c.tr.type !== 'none' && lt < (o.c.tr.dur || .5);
    if (inT) {
      if (prevC._for !== o.c.id) { const pc = P.clips[o.i - 1], pd = cdur(pc); drawBg(px, { c: pc }, pd - .02); drawMedia(px, pc, pd - .02, true); prevC._for = o.c.id; }
      drawBg(cx, o, lt); drawMedia(cx, o.c, lt, true); trans(ctx, o.c.tr.type, lt / (o.c.tr.dur || .5), prevC, curC); }
    else {
      // fast path: draw straight to the screen; keep a copy only when the next clip transitions in soon
      drawBg(ctx, o, lt); drawMedia(ctx, o.c, lt, true);
      const nx = P.clips[o.i + 1];
      if (nx && nx.tr && nx.tr.type !== 'none' && o.dur - lt < .8) { px.drawImage(cv, 0, 0); prevC._for = nx.id; }
    }
  } else { drawBg(ctx, null, 0); }
  // overlays
  for (const l of P.layers) if (l.kind === 'media' && t >= l.start && t < l.end) drawMedia(ctx, l, t - l.start, false);
  // effects
  for (const f of P.fx) if (t >= f.start && t < f.end) applyFx(ctx, f.fx, t - f.start, t, f.amt == null ? 1 : f.amt, f.end - f.start);
  // stickers + text
  for (const l of P.layers) if (t >= l.start && t < l.end) { if (l.kind === 'sticker') drawSticker(ctx, l, t - l.start, t); else if (l.kind === 'text') drawText(ctx, l, t - l.start, t); }
  if (!P.clips.length && !P.layers.length) { ctx.fillStyle = '#888'; ctx.font = `600 ${W * .045}px Outfit`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Tap + Add to start', W / 2, H / 2); }
  // selection handles
  if (opts.sel && !opts.exporting) {
    const h = hits.filter(x => x.id === opts.sel).pop();
    if (h) {
      ctx.save(); ctx.translate(h.cx, h.cy); ctx.rotate(h.rot); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, W * .004); ctx.setLineDash([W * .015, W * .01]);
      const hw = Math.min(h.hw, W), hh = Math.min(h.hh, H); ctx.strokeRect(-hw, -hh, hw * 2, hh * 2); ctx.setLineDash([]);
      ctx.fillStyle = '#ff5a36'; ctx.beginPath(); ctx.arc(hw, hh, W * .025, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore(); h.handle = { hw, hh };
    }
  }
}
function setRes(short) {
  const [a, b] = P.aspect.split(':').map(Number), pq = (typeof SET !== 'undefined' && SET.pq) || 720; short = short || (a === b ? Math.round(pq * 1.18) : pq);
  if (a < b) { W = short; H = Math.round(short * b / a); } else if (a > b) { H = short; W = Math.round(short * a / b); } else { W = H = short; }
  W += W % 2; H += H % 2;
  for (const c of [cv, mainC, prevC, curC, fxC]) { c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; }
  prevC._for = null;
  dirty = true;
}
const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
