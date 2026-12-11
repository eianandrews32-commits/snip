/* Snip app: home menu, projects, editor UI, timeline, panels, music browser, export, settings */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); }
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAnd = /Android/i.test(navigator.userAgent);

/* ---------- settings ---------- */
const SET_DEF = { aspect: '9:16', quality: 1080, fps: 30, autosave: true, trDur: .5, snap: true, tips: true, kfEase: 'smooth', theme: 'auto', pq: 720, photoDur: 3, autoZoom: true, font: 'Outfit', musicVol: .6, safe: false, loop: false, cutQ: 'fast', haptics: true, wake: true, wm: false };
let SET = { ...SET_DEF }; try { Object.assign(SET, JSON.parse(localStorage.getItem('snip.settings') || '{}')); } catch (e) { }
if (![480, 720, 1080].includes(SET.pq)) SET.pq = 720; // older versions used a blurrier preview
const saveSet = () => { try { localStorage.setItem('snip.settings', JSON.stringify(SET)); } catch (e) { } };

/* ---------- storage (IndexedDB) ---------- */
const DB = {
  open() { return this.p || (this.p = new Promise((res, rej) => { let r; try { r = indexedDB.open('snip', 1); } catch (e) { return rej(e); } r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('projects', { keyPath: 'id' }); d.createObjectStore('media', { keyPath: 'id' }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async tx(store, mode, fn) { const d = await this.open(); return new Promise((res, rej) => { const t = d.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); },
  put(s, v) { return this.tx(s, 'readwrite', st => st.put(v)); }, get(s, k) { return this.tx(s, 'readonly', st => st.get(k)); },
  all(s) { return this.tx(s, 'readonly', st => st.getAll()); }, del(s, k) { return this.tx(s, 'readwrite', st => st.delete(k)); }
};

/* ---------- editor state ---------- */
const E = { t: 0, playing: false, sel: null, tab: 'templates', pps: 40, hist: [], fut: [], exporting: false, mq: '', mg: 'all', mlim: 40 };
const BASE = () => ({ x: 0, y: 0, scale: 1, rot: 0, opacity: 1 });
function newClip(srcId, dur) { const img = SRC[srcId] && SRC[srcId].kind === 'image' && SET.autoZoom; return { id: uid(), srcId, in: 0, out: dur, speed: 1, vol: 1, mute: false, fadeIn: 0, fadeOut: 0, filter: 'none', adj: {}, tr: { type: 'none', dur: SET.trDur }, fit: 'fill', flipH: false, flipV: false, base: BASE(), kf: {}, mask: { type: 'none', size: .8, feather: .2, x: 0, y: 0, invert: false }, key: { on: false, color: '#00ff00', strength: .5, soft: .3, spill: true }, rbg: { on: false, mode: 'auto', tol: .5 }, kb: img }; }
function newProject(aspect) { return { id: uid(), name: 'Project ' + new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), aspect: aspect || SET.aspect, bg: { type: 'black', color: '#111111', c1: '#ff5a36', c2: '#3a5bd8' }, clips: [], layers: [], fx: [], music: { id: null, vol: SET.musicVol, fadeIn: 0, fadeOut: 1, offset: 0 }, kfEase: SET.kfEase, created: Date.now(), updated: Date.now() }; }
function find(id) {
  if (!id || !P) return null;
  let it = P.clips.find(c => c.id === id); if (it) return { type: 'clip', it };
  it = P.layers.find(l => l.id === id); if (it) return { type: it.kind, it };
  it = P.fx.find(f => f.id === id); if (it) return { type: 'fx', it };
  return null;
}
const selIt = () => { const f = find(E.sel); return f && f.it; };
const ltOf = it => E.t - itemStart(it);

/* ---------- history + autosave ---------- */
let saveT;
function snap() { E.hist.push(JSON.stringify(P)); if (E.hist.length > 80) E.hist.shift(); E.fut = []; changed(); }
function changed() { clearTimeout(saveT); saveT = setTimeout(saveProject, 1200); }
function restore(json) { const keep = { id: P.id }; P = JSON.parse(json); P.id = keep.id; setRes(); ensureMusic(); if (!find(E.sel)) E.sel = null; renderAll(); changed(); }
function undo() { const h = E.hist.pop(); if (!h) return toast('Nothing to undo'); E.fut.push(JSON.stringify(P)); restore(h); }
function redo() { const h = E.fut.pop(); if (!h) return toast('Nothing to redo'); E.hist.push(JSON.stringify(P)); restore(h); }
function thumbData() { try { const c = mk(240, Math.round(240 * H / W)); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .6); } catch (e) { return ''; } }
async function saveProject() {
  if (!P || !SET.autosave) return; P.updated = Date.now();
  try { await DB.put('projects', { id: P.id, name: P.name, updated: P.updated, dur: total(), aspect: P.aspect, thumb: thumbData(), data: JSON.stringify(P) }); } catch (e) { }
}

/* ---------- media ---------- */
function probe(url) {
  // fast: resolves as soon as the duration is known (thumbnail comes later)
  return new Promise(res => {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.src = url; let done = false;
    const fin = () => { if (done) return; done = true; res({ dur: isFinite(v.duration) && v.duration > 0 ? v.duration : 10, w: v.videoWidth || 1080, h: v.videoHeight || 1920 }); };
    v.onloadedmetadata = fin; v.onerror = fin; setTimeout(fin, 1200);
  });
}
function videoThumb(id) {
  const s = SRC[id]; if (!s) return;
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = s.url;
  const fix = () => { if (!isFinite(s.dur) || s.dur === 10) { if (isFinite(v.duration) && v.duration > 0) { s.dur = v.duration; } } s.w = v.videoWidth || s.w; s.h = v.videoHeight || s.h; };
  v.onloadedmetadata = () => { fix(); v.currentTime = Math.min(.5, (v.duration || 1) / 3); };
  v.onseeked = () => { try { const c = mk(Math.round(90 * (v.videoWidth / v.videoHeight || .56)), 90); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); s.thumb = c.toDataURL('image/jpeg', .6); } catch (e) { } v.removeAttribute('src'); v.load();
    if (SET.autosave) DB.get('media', id).then(r => { if (r) { r.thumb = s.thumb; r.dur = s.dur; r.w = s.w; r.h = s.h; DB.put('media', r); } }).catch(() => { });
    if (P && !$('#editor').hidden) renderTL(); };
}
async function fastImage(blob) {
  try {
    const b0 = await createImageBitmap(blob), w = b0.width, h = b0.height, k = Math.min(1, 1920 / Math.max(w, h));
    if (k < 1) { const b = await createImageBitmap(blob, { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'high' }); b0.close && b0.close(); return { img: b, w, h }; }
    return { img: b0, w, h };
  } catch (e) { const img = new Image(); img.src = URL.createObjectURL(blob); await img.decode().catch(() => { }); return { img, w: img.naturalWidth || 1080, h: img.naturalHeight || 1080 }; }
}
function smallThumb(img, w, h) { const k = 120 / Math.max(w, h), c = mk(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .6); }
async function addMedia(blob, name) {
  const id = uid(), url = URL.createObjectURL(blob), kind = (blob.type || '').startsWith('image') || /\.(jpe?g|png|webp|gif|heic)$/i.test(name || '') ? 'image' : 'video';
  if (kind === 'image') { const f = await fastImage(blob); SRC[id] = { kind, img: f.img, url, w: f.w, h: f.h, dur: 3600, thumb: smallThumb(f.img, f.w, f.h), name, blob }; }
  else { const i = await probe(url); SRC[id] = { kind, url, w: i.w, h: i.h, dur: i.dur, thumb: '', name, blob }; }
  const s = SRC[id], pid = P ? P.id : null;
  // saving big videos to the device happens a moment later, so the editor stays smooth while you start editing
  if (SET.autosave) setTimeout(() => DB.put('media', { id, pid, kind, blob, name, w: s.w, h: s.h, dur: s.dur, thumb: s.thumb }).catch(() => { }), kind === 'video' ? 2500 : 300);
  if (kind === 'video') setTimeout(() => videoThumb(id), 50);
  return id;
}
async function loadMedia(ids) {
  await Promise.all(ids.map(async id => {
    if (!id || SRC[id]) return;
    try {
      const r = await DB.get('media', id); if (!r) return;
      const url = URL.createObjectURL(r.blob);
      if (r.kind === 'image') { const f = await fastImage(r.blob); SRC[id] = { kind: 'image', img: f.img, url, w: f.w, h: f.h, dur: 3600, thumb: r.thumb, name: r.name, blob: r.blob }; }
      else { SRC[id] = { kind: 'video', url, w: r.w, h: r.h, dur: r.dur, thumb: r.thumb, name: r.name, blob: r.blob }; if (!r.thumb) setTimeout(() => videoThumb(id), 100); }
    } catch (e) { }
  }));
}
const usedIds = p => [...new Set([...p.clips.map(c => c.srcId), ...p.layers.filter(l => l.kind === 'media').map(l => l.srcId), p.music && p.music.srcId].filter(Boolean))];
function demoBlob(kind) {
  const c = mk(720, 1280), g = c.getContext('2d'); let gr;
  if (kind === 0) { gr = g.createLinearGradient(0, 0, 0, 1280); gr.addColorStop(0, '#2b1055'); gr.addColorStop(.45, '#d6457a'); gr.addColorStop(.7, '#ffb36b'); g.fillStyle = gr; g.fillRect(0, 0, 720, 1280); g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(360, 780, 150, 0, 7); g.fill(); [['#5a1f4f', 860], ['#3a1238', 960], ['#200a22', 1080]].forEach(([col, y], k) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, 1280); for (let x = 0; x <= 720; x += 20) g.lineTo(x, y + Math.sin(x / 90 + k * 2) * 50); g.lineTo(720, 1280); g.fill(); }); }
  if (kind === 1) { gr = g.createLinearGradient(0, 0, 0, 1280); gr.addColorStop(0, '#050a24'); gr.addColorStop(1, '#1d3a7a'); g.fillStyle = gr; g.fillRect(0, 0, 720, 1280); for (let i = 0; i < 60; i++) { g.fillStyle = '#fff8'; g.fillRect((i * 137) % 720, (i * 89) % 500, 2, 2); } let x = 0, s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280; while (x < 720) { const w = 60 + rnd() * 90, h = 380 + rnd() * 560; g.fillStyle = `hsl(225,40%,${8 + rnd() * 10}%)`; g.fillRect(x, 1280 - h, w, h); for (let yy = 1280 - h + 20; yy < 1260; yy += 28) for (let xx = x + 10; xx < x + w - 12; xx += 20) if (rnd() > .45) { g.fillStyle = rnd() > .5 ? '#ffd36b' : '#7fd7ff'; g.fillRect(xx, yy, 10, 14); } x += w + 6; } }
  if (kind === 2) { gr = g.createLinearGradient(0, 0, 0, 1280); gr.addColorStop(0, '#7fd0ff'); gr.addColorStop(.5, '#c9ecff'); g.fillStyle = gr; g.fillRect(0, 0, 720, 1280); g.fillStyle = '#fff'; g.beginPath(); g.arc(560, 220, 70, 0, 7); g.fill(); gr = g.createLinearGradient(0, 640, 0, 940); gr.addColorStop(0, '#0e7fb8'); gr.addColorStop(1, '#33c3c9'); g.fillStyle = gr; g.fillRect(0, 640, 720, 300); g.fillStyle = '#f3d9a4'; g.beginPath(); g.moveTo(0, 900); for (let x = 0; x <= 720; x += 20) g.lineTo(x, 900 + Math.sin(x / 70) * 18); g.lineTo(720, 1280); g.lineTo(0, 1280); g.fill(); g.fillStyle = '#ff5a36'; g.beginPath(); g.moveTo(180, 1120); g.quadraticCurveTo(300, 960, 420, 1120); g.fill(); g.fillStyle = '#6b4a2a'; g.fillRect(296, 1040, 8, 180); }
  return new Promise(r => c.toBlob(b => r(b), 'image/jpeg', .85));
}
function solidBlob(color) { const c = mk(720, 1280), g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 720, 1280); return new Promise(r => c.toBlob(b => r(b), 'image/png')); }

/* ---------- screens ---------- */
function show(name) {
  for (const s of ['home', 'editor', 'thumb', 'post']) $('#' + s).hidden = s !== name;
  if (name !== 'editor' && E.playing) pause();
  if (name === 'home') renderHome();
  if (name === 'thumb' && window.TH) TH.open();
  if (name === 'post' && typeof POST !== 'undefined') { pause(); POST.open(); }
  window.scrollTo(0, 0);
}
async function openProject(p, firstTab) {
  P = p; E.t = 0; E.sel = null; E.tpl = null; delete MUSICBUF.own; E.hist = []; E.fut = []; E.tab = firstTab || (p.clips.length ? 'templates' : 'media');
  P.layers = P.layers || []; P.fx = P.fx || []; P.bg = P.bg || { type: 'black', color: '#111111' };
  show('editor'); $('#pName').value = P.name;
  await loadMedia(usedIds(P)); setRes(); ensureMusic(); renderAll();
  if (P.demo) badge('Demo clips: tap + Add to use your own'); else badge('');
  saveProject();
}
async function createProject(opts = {}) {
  const p = newProject(opts.aspect || homeAspect); P = p;
  if (opts.files) { const ids = await Promise.all([...opts.files].map(f => addMedia(f, f.name))); for (const id of ids) p.clips.push(newClip(id, SRC[id].kind === 'image' ? SET.photoDur : SRC[id].dur)); }
  if (opts.demo) { for (let k = 0; k < 3; k++) { const id = await addMedia(await demoBlob(k), ['Sunset', 'City night', 'Beach'][k]); const c = newClip(id, 2.5); p.clips.push(c); } p.demo = true; }
  if (opts.slides) { p.clips.forEach((c, i) => { c.tr = { type: i ? 'fade' : 'none', dur: .6 }; c.kb = true; }); const tr = MUSIC.LIB.find(t => t.g === 'lofi'); setMusicTrack(tr, true); }
  await openProject(p, opts.tab);
  if (opts.tpl != null) applyTemplate(opts.tpl);
  if (opts.music) setMusicTrack(opts.music);
}
function badge(t) { const b = $('#badge'); b.textContent = t; b.hidden = !t; }

/* ---------- home ---------- */
let homeAspect = SET.aspect;
const tplTile = (t, i, attr) => `<button class="tpl" ${attr}="${i}"><div class="th" style="background:${t.bg};font:${t.font};color:${t.fc || '#fff'}"><em>FREE</em>${esc(t.t.text)}</div><div class="nm">${esc(t.n)}<small>${esc(t.d)}</small></div></button>`;
async function renderHome() {
  $$('#hAsp button').forEach(b => b.classList.toggle('on', b.dataset.a === homeAspect));
  $('#hTpl').innerHTML = TEMPLATES.map((t, i) => tplTile(t, i, 'data-htpl')).join('');
  let list = []; try { list = (await DB.all('projects')).sort((a, b) => b.updated - a.updated); } catch (e) { }
  $('#pCount').textContent = list.length ? list.length + ' saved' : '';
  $('#projs').innerHTML = list.length ? list.map(p => `<div class="pc"><button data-open="${esc(p.id)}" style="text-align:left"><div class="im" style="background-image:url('${esc(p.thumb || '')}')"><span>${fmt(p.dur || 0)}</span></div><div class="nm">${esc(p.name)}</div></button><div class="mt">${esc(p.aspect)} · ${new Date(p.updated).toLocaleDateString()}<button data-pmenu="${esc(p.id)}" aria-label="Project options">⋯</button></div></div>`).join('')
    : `<div class="empty" style="grid-column:1/-1">No projects yet. Tap <b>+ New project</b> or <b>Add videos & photos</b> to start one.</div>`;
}
$('#hAsp').onclick = e => { const a = e.target.closest('[data-a]'); if (a) { homeAspect = a.dataset.a; renderHome(); } };
$('#newBtn').onclick = () => createProject({ tab: 'media' });
for (const id of ['#hFiles', '#hFiles2']) $(id).onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) createProject({ files: f }); };
$('#hSlides').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) createProject({ files: f, slides: true }); };
$('#home').addEventListener('click', async e => {
  const g = e.target.closest('[data-go]'), o = e.target.closest('[data-open]'), m = e.target.closest('[data-pmenu]'), t = e.target.closest('[data-htpl]');
  if (g) { const v = g.dataset.go; if (v === 'templates') $('#tplSec').scrollIntoView({ behavior: 'smooth' }); if (v === 'thumb') show('thumb'); if (v === 'settings') settingsModal(); if (v === 'music') musicModal(); if (v === 'post') { const all = (await DB.all('projects').catch(() => [])).sort((a, b) => b.updated - a.updated); if (!all.length) toast('Make a video first, then tap Post.'); else { await openProject(JSON.parse(all[0].data)); show('post'); } } }
  if (t) createProject({ demo: true, tpl: +t.dataset.htpl, aspect: TEMPLATES[+t.dataset.htpl].a });
  if (o) { const r = await DB.get('projects', o.dataset.open); if (r) openProject(JSON.parse(r.data)); }
  if (m) projectMenu(m.dataset.pmenu);
});
async function projectMenu(id) {
  const r = await DB.get('projects', id); if (!r) return;
  modal(`<h2>${esc(r.name)}</h2><label class="hint">Name</label><input type="text" id="rnIn" value="${esc(r.name)}"><div class="acts" style="margin-top:14px"><button class="btn pri" id="rnOk">Save name</button><button class="btn" id="dpOk">Duplicate</button><button class="btn" id="dlOk" style="color:var(--acc)">Delete</button><div class="sp"></div><button class="btn" data-close>Close</button></div>`);
  $('#rnOk').onclick = async () => { const d = JSON.parse(r.data); d.name = r.name = $('#rnIn').value.trim() || r.name; r.data = JSON.stringify(d); await DB.put('projects', r); closeModal(); renderHome(); };
  $('#dpOk').onclick = async () => { const d = JSON.parse(r.data); d.id = uid(); d.name = r.name + ' copy'; d.updated = Date.now(); await DB.put('projects', { ...r, id: d.id, name: d.name, updated: d.updated, data: JSON.stringify(d) }); closeModal(); renderHome(); toast('Duplicated'); };
  $('#dlOk').onclick = () => confirmBox(`Delete “${esc(r.name)}”? This can't be undone.`, 'Delete', async () => { await deleteProject(id); renderHome(); toast('Project deleted'); });
}
async function deleteProject(id) {
  const all = await DB.all('projects'), r = all.find(p => p.id === id); if (!r) return;
  const mine = usedIds(JSON.parse(r.data)), others = all.filter(p => p.id !== id).map(p => p.data).join(' ');
  for (const m of mine) if (!others.includes(m)) await DB.del('media', m).catch(() => { });
  await DB.del('projects', id);
}

/* ---------- modal helpers ---------- */
function modal(html) { $('#mCard').innerHTML = html; $('#modal').classList.add('on'); }
function closeModal() { $('#modal').classList.remove('on'); if (prevNode) stopPreview(); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && !E.exporting) closeModal(); if (e.target.closest('[data-close]')) closeModal(); });
function confirmBox(msg, ok, fn) { modal(`<h2>Are you sure?</h2><p>${msg}</p><div class="acts" style="justify-content:flex-end"><button class="btn" data-close>Cancel</button><button class="btn pri" id="cfOk">${esc(ok)}</button></div>`); $('#cfOk').onclick = async () => { closeModal(); await fn(); }; }

/* ---------- settings ---------- */
function settingsModal() {
  const ch = (k, opts) => `<div class="chips">${opts.map(([v, n]) => `<button class="c ${SET[k] === v ? 'on' : ''}" data-sk="${k}" data-sv='${JSON.stringify(v)}'>${n}</button>`).join('')}</div>`;
  const tg = (k, n, s) => `<button class="tg ${SET[k] ? 'on' : ''}" data-st="${k}"><span>${n}<small>${s}</small></span><i></i></button>`;
  const h3 = t => `<h3 style="margin:16px 0 6px">${t}</h3>`;
  modal(`<h2>Settings</h2>
  ${h3('Look')}<label class="hint">Theme</label>${ch('theme', [['auto', 'Match device'], ['dark', 'Dark'], ['light', 'Light']])}
  ${h3('Speed')}<label class="hint">Preview quality (lower = faster editing on older phones)</label>${ch('pq', [[480, 'Fast'], [720, 'Normal'], [1080, 'Sharp']])}
  <label class="hint">Cut-out AI</label>${ch('cutQ', [['fast', 'Fast'], ['accurate', 'Accurate']])}
  ${h3('New projects')}<label class="hint">Default shape</label>${ch('aspect', [['9:16', '9:16'], ['1:1', '1:1'], ['4:5', '4:5'], ['16:9', '16:9']])}
  <label class="hint">Photo length</label>${ch('photoDur', [[2, '2s'], [3, '3s'], [5, '5s'], [8, '8s']])}
  <label class="hint">Default text font</label>${ch('font', [['Outfit', 'Outfit'], ['Montserrat', 'Montserrat'], ['Poppins', 'Poppins'], ['Anton', 'Anton'], ['Bebas Neue', 'Bebas']])}
  <label class="hint">Default music volume</label>${ch('musicVol', [[.3, 'Quiet'], [.6, 'Normal'], [.9, 'Loud']])}
  <label class="hint">Default transition length</label>${ch('trDur', [[.3, 'Short'], [.5, 'Normal'], [.9, 'Long']])}
  <label class="hint">Keyframe motion</label>${ch('kfEase', [['lin', 'Linear'], ['smooth', 'Smooth'], ['bounce', 'Bounce'], ['back', 'Overshoot']])}
  ${tg('autoZoom', 'Auto zoom on photos', 'Slow zoom on photos in the main video (overlays never auto zoom)')}
  ${h3('Export')}<label class="hint">Quality</label>${ch('quality', [[720, '720p fast'], [1080, '1080p HD'], [1440, '1440p 2K']])}
  <label class="hint">Frame rate</label>${ch('fps', [[24, '24 fps film'], [30, '30 fps'], [60, '60 fps smooth']])}
  ${tg('wake', 'Keep screen on while exporting', 'Stops the phone sleeping mid-export, where allowed')}
  ${tg('wm', 'Add “Made with Snip” watermark', 'Small text in the corner')}
  ${h3('Editing')}${tg('safe', 'Safe-zone guides', 'Shows where TikTok, Reels and Shorts buttons cover your video')}
  ${tg('loop', 'Loop playback', 'Preview starts again at the end')}
  ${tg('snap', 'Snap to playhead', 'Timeline items stick to the playhead when you drag them')}
  ${tg('haptics', 'Vibrate on actions', 'Small buzz on split, delete and add (Android)')}
  ${tg('tips', 'Show tips', 'Helpful hints in the tool panels')}
  ${tg('autosave', 'Autosave projects', 'Keeps projects and clips on this device')}
  <hr><button class="btn" id="clrAll" style="color:var(--acc)">Delete all saved projects</button>
  <div class="acts" style="justify-content:flex-end;margin-top:14px"><button class="btn pri" data-close>Done</button></div>`);
  $('#mCard').onclick = e => {
    const c = e.target.closest('[data-sk]'), t = e.target.closest('[data-st]');
    if (c || t) { const sc = $('#mCard').scrollTop; if (c) SET[c.dataset.sk] = JSON.parse(c.dataset.sv); else SET[t.dataset.st] = !SET[t.dataset.st]; saveSet(); applySettings(); settingsModal(); $('#mCard').scrollTop = sc; }
    if (e.target.id === 'clrAll') confirmBox('Delete every saved project and its clips from this device?', 'Delete all', async () => { const all = await DB.all('projects').catch(() => []); for (const p of all) await DB.del('projects', p.id); const m = await DB.all('media').catch(() => []); for (const x of m) await DB.del('media', x.id); renderHome(); toast('All projects deleted'); });
  };
}
function applySettings() {
  if (SET.theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = SET.theme;
  if (P && !E.exporting) { setRes(); }
  if (SEG.m) try { SEG.m.setOptions({ modelSelection: SET.cutQ === 'accurate' ? 0 : 1, selfieMode: false }); } catch (e) { }
  dirty = true;
}
const buzz = () => { if (SET.haptics && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) try { navigator.vibrate(8); } catch (e) { } };
function drawGuides() {
  if (SET.safe && P.aspect !== '16:9') {
    ctx.save(); ctx.fillStyle = 'rgba(255,90,54,.18)'; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.setLineDash([8, 6]); ctx.lineWidth = 2;
    const z = [[0, 0, W, H * .09, 'Top bar'], [W * .86, H * .38, W * .14, H * .45, 'Buttons'], [0, H * .8, W * .84, H * .2, 'Caption & name']];
    ctx.font = `600 ${Math.round(W * .028)}px Outfit`; ctx.textBaseline = 'top';
    for (const [x, y, w, h, n] of z) { ctx.fillRect(x, y, w, h); ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); ctx.fillStyle = '#fff'; ctx.fillText(n, x + 8, y + 6); ctx.fillStyle = 'rgba(255,90,54,.18)'; }
    ctx.restore();
  }
}
function drawWatermark() { if (!SET.wm) return; ctx.save(); const fs = Math.round(W * .03); ctx.font = `800 ${fs}px Outfit`; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.globalAlpha = .75; ctx.fillStyle = '#fff'; ctx.shadowColor = '#000a'; ctx.shadowBlur = 6; ctx.fillText('Made with Snip', W - fs * .8, H - fs * .8); ctx.restore(); }
let wakeLock = null;
async function wake(on) { try { if (on && SET.wake && navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; } } catch (e) { } }

/* ---------- playback ---------- */
let last = performance.now(), onExportEnd = null;
function tick(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (P && !$('#editor').hidden) {
    const T = total();
    if (E.playing) {
      const mt = masterTime();
      E.t = mt != null && Math.abs(mt - (E.t + dt)) < .5 ? mt : E.t + dt;
      if (musicGain) { const m = P.music; let v = m.vol; if (m.fadeIn) v *= clamp(E.t / m.fadeIn, 0, 1); if (m.fadeOut) v *= clamp((T - E.t) / m.fadeOut, 0, 1); musicGain.gain.value = v; }
      if (musicNode && Math.abs(musicDrift(E.t)) > .2) startMusic(E.t); // keep music locked to the video
      if (E.previewUntil && E.t >= E.previewUntil) { E.previewUntil = 0; pause(); }
      if (E.t >= T) { if (SET.loop && !E.exporting && !E.previewUntil) { E.t = 0; startMusic(0); } else { E.t = T; pause(); if (E.exporting && onExportEnd) onExportEnd(); } }
      dirty = true;
    }
    if (dirty) { syncMedia(E.t, E.playing); render(E.t, { sel: E.sel, exporting: E.exporting }); drawWatermark(); if (!E.exporting) drawGuides(); dirty = E.playing; updPH(); }
  }
  requestAnimationFrame(tick);
}
function play() {
  if (!P || !total()) return; ac();
  for (const it of [...P.clips, ...P.layers.filter(l => l.kind === 'media')]) { const v = elFor(it); if (v && v.tagName === 'VIDEO' && !v._ok) { v._ok = 1; const p = v.play(); p && p.then(() => { if (!E.playing) v.pause(); }).catch(() => { }); } }
  if (E.t >= total() - .05) E.t = 0; E.playing = true; last = performance.now(); startMusic(E.t); setPlayIco();
}
function pause() { E.playing = false; stopMusic(); for (const id in ELS) ELS[id].pause(); setPlayIco(); dirty = true; }
function setPlayIco() { $('#playIco').innerHTML = E.playing ? '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>' : '<path d="M8 5v14l11-7z"/>'; }
function seek(t) { E.t = clamp(t, 0, total()); if (E.playing) startMusic(E.t); dirty = true; updPH(); }
function previewRange(a, b) { seek(a); E.previewUntil = b; play(); }
async function ensureMusic() { const m = P.music; if (!m || !m.id || MUSICBUF[m.id]) return; if (m.id === 'own') { await loadMedia([m.srcId]); const s = SRC[m.srcId]; if (s && s.blob) { ac(); try { MUSICBUF.own = await AC.decodeAudioData(await s.blob.arrayBuffer()); } catch (e) { } } return; } const tr = MUSIC.byId(m.id); if (tr) { MUSICBUF[m.id] = await MUSIC.render(tr); if (E.playing) startMusic(E.t); } }

/* ---------- edits ---------- */
function split() {
  const f = find(E.sel); let it = f && f.it, type = f && f.type;
  if (!it || type === 'clip') { const o = at(E.t); if (!o) return; it = o.c; type = 'clip'; }
  const st = itemStart(it), lt = E.t - st, d = itemDur(it);
  if (lt < .1 || d - lt < .1) return toast('Move the playhead inside the item to split');
  snap();
  if (type === 'clip') { const cut = it.in + lt * it.speed, n = JSON.parse(JSON.stringify(it)); n.id = uid(); n.in = cut; n.tr = { type: 'none', dur: SET.trDur }; it.out = cut; shiftKeys(n, lt); P.clips.splice(P.clips.indexOf(it) + 1, 0, n); E.sel = n.id; }
  else { const n = JSON.parse(JSON.stringify(it)); n.id = uid(); n.start = E.t; it.end = E.t; if (n.kind === 'media') n.in = it.in + lt * it.speed; shiftKeys(n, lt); (type === 'fx' ? P.fx : P.layers).push(n); E.sel = n.id; }
  renderAll(); toast('Split'); buzz();
}
function shiftKeys(it, dt) { if (!it.kf) return; for (const p in it.kf) it.kf[p] = it.kf[p].map(k => ({ ...k, t: k.t - dt })).filter(k => k.t >= -0.01); }
function delSel() {
  const f = find(E.sel); if (!f) return toast('Select something first'); snap();
  if (f.type === 'clip') P.clips.splice(P.clips.indexOf(f.it), 1); else if (f.type === 'fx') P.fx.splice(P.fx.indexOf(f.it), 1); else P.layers.splice(P.layers.indexOf(f.it), 1);
  E.sel = null; seek(E.t); renderAll(); buzz();
}
function dupSel() {
  const f = find(E.sel); if (!f) return toast('Select something first'); snap();
  const n = JSON.parse(JSON.stringify(f.it)); n.id = uid();
  if (f.type === 'clip') P.clips.splice(P.clips.indexOf(f.it) + 1, 0, n);
  else { const d = n.end - n.start; n.start = f.it.end; n.end = n.start + d; (f.type === 'fx' ? P.fx : P.layers).push(n); }
  E.sel = n.id; renderAll();
}
function moveClip(d) { const i = P.clips.findIndex(c => c.id === E.sel), j = i + d; if (i < 0 || j < 0 || j >= P.clips.length) return; snap(); [P.clips[i], P.clips[j]] = [P.clips[j], P.clips[i]]; renderAll(); }
async function freeze() {
  const o = at(E.t); if (!o || SRC[o.c.srcId].kind !== 'video') return toast('Put the playhead on a video clip');
  const v = elFor(o.c), c = mk(v.videoWidth || 720, v.videoHeight || 1280); try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); } catch (e) { return; }
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)); const id = await addMedia(b, 'Freeze frame');
  snap(); const lt = E.t - o.start, it = o.c, n = newClip(id, 2); n.filter = it.filter; n.adj = { ...it.adj }; n.kb = false;
  if (lt > .1 && o.dur - lt > .1) { const cut = it.in + lt * it.speed, rest = JSON.parse(JSON.stringify(it)); rest.id = uid(); rest.in = cut; rest.tr = { type: 'none', dur: SET.trDur }; it.out = cut; P.clips.splice(o.i + 1, 0, n, rest); } else P.clips.splice(o.i + 1, 0, n);
  E.sel = n.id; renderAll(); toast('Freeze frame added (2s)');
}
async function addFiles(files, asOverlay) {
  const list = [...files]; if (!list.length) return;
  if (P.demo && !asOverlay) { snap(); P.clips = []; P.demo = false; badge(''); } else snap();
  const t0 = performance.now(); badge('Adding ' + list.length + ' item' + (list.length > 1 ? 's' : '') + '…');
  const ids = await Promise.all(list.map(f => addMedia(f, f.name)));
  for (const id of ids) {
    const s = SRC[id];
    if (asOverlay) { const d = s.kind === 'image' ? SET.photoDur : Math.min(s.dur, 10); const l = Object.assign(newClip(id, d), { kind: 'media', start: E.t, end: E.t + d, blend: 'normal', kb: false }); l.base.scale = .5; P.layers.push(l); E.sel = l.id; }
    else { const c = newClip(id, s.kind === 'image' ? SET.photoDur : s.dur); if (E.tpl != null) applyTplToClip(c, P.clips.length); P.clips.push(c); E.sel = c.id; }
  }
  badge(''); buzz();
  E.tab = null; renderAll(); toast((asOverlay ? 'Overlay added' : 'Added') + ' in ' + ((performance.now() - t0) / 1000).toFixed(1) + 's. ' + (asOverlay ? 'Drag it on the video to move it.' : 'Tap a clip to edit it.'));
}
function addText(preset) {
  snap(); const T = total() || 3, st = Math.min(E.t, Math.max(0, T - .5));
  const tx = Object.assign({ id: uid(), kind: 'text', start: st, end: Math.min(Math.max(T, st + .5), st + 3), text: 'Your text', font: SET.font, size: 10, color: '#ffffff', stroke: '#000000', sw: 0, shadow: false, glow: false, box: false, boxCol: '#000000', boxOp: .7, boxR: .25, ls: 0, lh: 1.2, align: 'center', up: false, in: 'pop', out: 'fade', loop: 'none', inD: .5, outD: .4, base: BASE(), kf: {} }, styleProps(preset && preset.style || 'bold'), preset || {});
  if (tx.y != null) { tx.base.y = tx.y; delete tx.y; }
  P.layers.push(tx); E.sel = tx.id; E.tab = 'tedit'; loadFont(tx.font); renderAll(); return tx;
}
function styleProps(k) { const s = TSTYLES[k] || TSTYLES.bold; return { style: k, font: s.font, color: s.color, stroke: s.stroke || '#000000', sw: s.sw || 0, shadow: !!s.shadow, glow: !!s.glow, box: !!s.box, boxCol: s.boxCol || '#000000', boxOp: s.boxOp == null ? .7 : s.boxOp, up: !!s.up }; }
function addSticker(o) { snap(); const T = total() || 3, st = Math.min(E.t, Math.max(0, T - .5)); const s = Object.assign({ id: uid(), kind: 'sticker', start: st, end: Math.min(Math.max(T, st + .5), st + 3), color: '#ff2b2b', in: 'pop', loop: 'none', base: BASE(), kf: {} }, o); s.base.y = -.2; P.layers.push(s); E.sel = s.id; E.tab = 'sticker'; renderAll(); }
function addFx(fx) { snap(); const T = total() || 3, st = Math.min(E.t, Math.max(0, T - .5)); const f = { id: uid(), fx, start: st, end: Math.min(T, st + 2.5), amt: 1 }; if (f.end - f.start < .5) f.end = f.start + 2; P.fx.push(f); E.sel = f.id; E.tab = 'effect'; renderAll(); previewRange(f.start, f.end); }
const loadFont = n => { try { document.fonts.load(`${fontW(n) || '400'} 40px "${n}"`).then(() => { dirty = true; }); } catch (e) { } };
function motionPreset(it, m) {
  const d = itemDur(it); it.kf = {}; const K = (p, arr, e) => arr.forEach(([t, v]) => setKey(it, p, t, v, e));
  switch (m) {
    case 'zoomIn': K('scale', [[0, 1], [d, 1.25]], 'lin'); break;
    case 'zoomOut': K('scale', [[0, 1.25], [d, 1]], 'lin'); break;
    case 'panL': it.base.scale = Math.max(it.base.scale, 1.2); K('scale', [[0, 1.2]]); K('x', [[0, .08], [d, -.08]], 'lin'); break;
    case 'panR': K('scale', [[0, 1.2]]); K('x', [[0, -.08], [d, .08]], 'lin'); break;
    case 'popIn': K('scale', [[0, .2 * it.base.scale], [.35, it.base.scale]], 'back'); K('opacity', [[0, 0], [.2, 1]]); break;
    case 'shake': for (let i = 0; i <= 10; i++) setKey(it, 'x', i * .05, it.base.x + (i % 2 ? .02 : -.02) * (i < 10 ? 1 : 0), 'lin'); break;
    case 'spinIn': K('rot', [[0, -180], [.5, 0]], 'out'); K('scale', [[0, 0], [.5, it.base.scale]], 'out'); break;
    case 'slideIn': K('x', [[0, -1], [.5, it.base.x]], 'out'); break;
    case 'bounce': K('y', [[0, -.6], [.8, it.base.y]], 'bounce'); break;
    case 'swing': for (let i = 0; i <= 8; i++) setKey(it, 'rot', i * d / 8, i % 2 ? 6 : -6, 'smooth'); break;
  }
}
function applyTplToClip(c, i) { const T = TEMPLATES[E.tpl]; c.filter = T.f; c.tr = { type: i ? T.tr : 'none', dur: SET.trDur }; }
function applyTemplate(i) {
  const T = TEMPLATES[i]; snap(); E.tpl = i; if (P.aspect !== T.a) { P.aspect = T.a; setRes(); }
  const tr = MUSIC.LIB.find(t => t.g === T.g);
  P.clips.forEach((c, k) => { applyTplToClip(c, k); const s = SRC[c.srcId]; if (T.beats && tr && s) { c.speed = 1; c.out = Math.min(s.dur, c.in + T.beats * 60 / tr.bpm * (s.kind === 'image' ? 1.5 : 1)); } if (T.motion && s && s.kind === 'image') { c.kb = false; motionPreset(c, T.motion); } });
  P.layers = P.layers.filter(l => !l.fromTpl); P.fx = P.fx.filter(f => !f.fromTpl);
  const tot = Math.max(mainLen(), 2);
  for (const fx of T.fx) P.fx.push({ id: uid(), fx, start: 0, end: tot, amt: fx === 'shake' ? .5 : 1, fromTpl: 1 });
  const tx = addText({ style: T.t.style, text: T.t.text, in: T.t.in, loop: T.t.loop || 'none', size: T.t.size, start: 0, end: Math.min(tot, Math.max(2.5, tot * .5)), y: T.t.y, fromTpl: 1 });
  if (T.fc) tx.color = T.fc; E.sel = null; E.tab = 'templates';
  if (tr) setMusicTrack(tr, true);
  E.t = 0; renderAll(); toast(T.n + ' applied'); play();
}
function captionsFromScript(text, per, style) {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean); if (!words.length) return toast('Type or paste your script first');
  snap(); const T = total() || words.length * .4, chunks = [];
  for (let i = 0; i < words.length; i += per) chunks.push(words.slice(i, i + per).join(' '));
  let t = 0; const step = T / words.length;
  P.layers = P.layers.filter(l => !l.caption);
  for (const c of chunks) { const n = c.split(' ').length, d = n * step; const tx = addText({ style, text: c, start: t, end: t + d, in: 'pop', out: 'none', size: 8, y: .28, caption: 1 }); t += d; }
  E.sel = null; E.tab = 'captions'; renderAll(); toast(chunks.length + ' captions added');
}
function beatCut(beats) { const tr = P.music.id && MUSIC.byId(P.music.id); if (!tr) return toast('Pick a song from the library first'); snap(); const len = beats * 60 / tr.bpm; P.clips.forEach(c => { const s = SRC[c.srcId]; c.out = Math.min(s.dur, c.in + len * c.speed); }); renderAll(); toast('Clips cut to the beat'); }
async function setMusicTrack(tr, quiet) {
  if (!tr) return; P.music = { ...P.music, id: tr.id, name: tr.name, bpm: tr.bpm }; delete P.music.srcId; renderAll(); changed();
  try { ac(); MUSICBUF[tr.id] = await MUSIC.render(tr); } catch (e) { return toast('Could not make that track'); }
  if (E.playing) startMusic(E.t); if (!quiet) toast('Music added: ' + tr.name);
}

/* ---------- music browser ---------- */
let prevNode = null, prevId = null;
function stopPreview() { if (prevNode) { try { prevNode.stop(); } catch (e) { } prevNode = null; } prevId = null; }
async function previewTrack(id) {
  ac(); const was = prevId; stopPreview(); if (was === id) return refreshMusic();
  if (E.playing) pause(); prevId = id; refreshMusic();
  const buf = await MUSIC.render(MUSIC.byId(id)); if (prevId !== id) return;
  const n = AC.createBufferSource(); n.buffer = buf; n.loop = true; n.connect(AC.destination); n.start(); prevNode = n;
}
const GCOL = { lofi: '#c46a4a', pop: '#ff5a36', hiphop: '#6d4c41', trap: '#26262e', drill: '#37474f', phonk: '#5e2750', house: '#00897b', edm: '#3949ab', synth: '#3a5bd8', chip: '#43a047', cine: '#7a4b1d', ambient: '#5a7d9a', funk: '#f57c00', reggaeton: '#c2185b', afro: '#e8a613', kpop: '#ec407a', jazz: '#795548', rock: '#b71c1c', kids: '#29b6f6', horror: '#1b0000', sad: '#546e7a', dub: '#311b92', upbeat: '#14b89c', hymns: '#8d6e63', worship: '#5c6bc0', gospel: '#c99a2e' };
const GMOOD = Object.fromEntries(MUSIC.GENRES.map(g => [g.id, g.moods.join(" ")]));
function musicResults() {
  const q = E.mq.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return MUSIC.LIB.filter(t => (E.mg === 'all' || t.g === E.mg || (E.mg === 'bible' && MUSIC.BIBLE.includes(t.g))) && q.every(w => (t.name + ' ' + t.gn + ' ' + t.mood + ' ' + GMOOD[t.g] + ' ' + t.bpm + 'bpm').toLowerCase().includes(w)));
}
function musicList(mode) {
  const r = musicResults(), cur = P && P.music && P.music.id;
  return `<p class="hint">${r.length.toLocaleString()} of ${MUSIC.LIB.length.toLocaleString()} tracks</p>` + r.slice(0, E.mlim).map(t => `<div class="trk ${cur === t.id ? 'on' : ''}"><button class="cov" style="background:${GCOL[t.g]}" data-prev="${t.id}" aria-label="Preview ${esc(t.name)}"><svg viewBox="0 0 24 24"><path d="${prevId === t.id ? 'M6 5h4v14H6zm8 0h4v14h-4z' : 'M8 5v14l11-7z'}"/></svg></button><button class="t" data-use="${t.id}">${esc(t.name)}<small>${t.gn} · ${t.mood} · ${t.bpm} bpm · ${fmt(t.len).replace(/\.\d$/, '')} loop${cur === t.id ? ' · in your video' : ''}</small></button><button class="btn sm" data-use="${t.id}">${mode === 'home' ? 'Use' : cur === t.id ? 'Added' : 'Add'}</button></div>`).join('') + (r.length > E.mlim ? `<button class="btn sm" data-more style="width:100%">Show more</button>` : '') + (!r.length ? '<div class="empty">No tracks match. Try another word, like “chill”, “hype” or “120”.</div>' : '');
}
function musicBrowser(mode) {
  return `<input type="search" id="mSearch" placeholder="Search ${MUSIC.LIB.length.toLocaleString()} free songs: chill, hype, worship, hymn…" value="${esc(E.mq)}">
  <div class="chips scroll" style="margin-top:8px"><button class="c ${E.mg === 'all' ? 'on' : ''}" data-mg="all">All</button><button class="c ${E.mg === 'bible' ? 'on' : ''}" data-mg="bible">✝ Bible & worship</button>${MUSIC.GENRES.map(g => `<button class="c ${E.mg === g.id ? 'on' : ''}" data-mg="${g.id}">${g.n}</button>`).join('')}</div>
  <div id="mList">${musicList(mode)}</div>`;
}
function refreshMusic() { const l = $('#mList'); if (l) l.innerHTML = musicList($('#modal').classList.contains('on') ? 'home' : ''); }
function musicModal() {
  P = P || null;
  modal(`<h2>Music library</h2><p class="hint">Every track is made by Snip and free to use in anything you post. Preview here, then tap Use to start a project with it.</p>${musicBrowser('home')}<div class="acts" style="justify-content:flex-end"><button class="btn" data-close>Close</button></div>`);
}
function musicEvents(root) {
  root.addEventListener('input', e => { if (e.target.id === 'mSearch') { E.mq = e.target.value; E.mlim = 40; refreshMusic(); } });
  root.addEventListener('click', e => {
    const g = e.target.closest('[data-mg]'), p = e.target.closest('[data-prev]'), u = e.target.closest('[data-use]'), m = e.target.closest('[data-more]');
    if (g) { E.mg = g.dataset.mg; E.mlim = 40; root.querySelectorAll('[data-mg]').forEach(b => b.classList.toggle('on', b === g)); refreshMusic(); }
    if (p) previewTrack(p.dataset.prev);
    if (m) { E.mlim += 60; refreshMusic(); }
    if (u) { const tr = MUSIC.byId(u.dataset.use); stopPreview(); if (root.id === 'mCard') { closeModal(); createProject({ music: tr, tab: 'media' }); } else { snap(); setMusicTrack(tr); } }
  });
}
musicEvents($('#mCard')); musicEvents($('#pane'));

/* ---------- timeline ---------- */
function laneOf(items) { const lanes = []; for (const it of [...items].sort((a, b) => a.start - b.start)) { let l = lanes.find(L => L.end <= it.start + .001); if (!l) { l = { end: 0, items: [] }; lanes.push(l); } l.items.push(it); l.end = it.end; } return lanes; }
function kfDots(it, pps, st) { if (E.sel !== it.id || !it.kf) return ''; const ts = new Set(); for (const p in it.kf) for (const k of it.kf[p]) ts.add(k.t.toFixed(2)); return [...ts].map(t => `<b class="kd" style="left:${(+t) * pps}px"></b>`).join(''); }
function renderTL() {
  if (!P) return; const pps = E.pps, T = total(), el = $('#tli'), tlw = $('#tlw');
  const half = Math.round(tlw.clientWidth / 2), w = Math.max(T * pps, 1);
  el.style.padding = `0 ${half}px`; el.style.width = (w + half * 2) + 'px';
  let r = ''; const step = pps < 15 ? 10 : pps < 25 ? 5 : pps < 60 ? 2 : 1;
  for (let s = 0; s <= T + .001; s += step) r += `<span style="left:${s * pps}px">${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}</span>`;
  const hd = sel => sel ? '<i class="h l" data-h="l"></i><i class="h r" data-h="r"></i>' : '';
  const L = lay();
  let h = `<div class="ruler" style="width:${w}px">${r}</div><div class="row main" style="width:${w}px">${L.map(o => { const s = E.sel === o.c.id; return `<button class="chip clip ${s ? 'sel' : ''}" data-id="${o.c.id}" style="left:${o.start * pps}px;width:${Math.max(8, o.dur * pps - 2)}px;background-image:url('${esc((SRC[o.c.srcId] || {}).thumb || '')}')">${o.i && o.c.tr && o.c.tr.type !== 'none' ? '<i>⇄</i>' : ''}${o.c.rbg && o.c.rbg.on ? '<i style="left:auto;right:4px;top:3px">✂</i>' : ''}<span>${o.dur.toFixed(1)}s</span>${kfDots(o.c, pps)}${hd(s)}</button>`; }).join('')}</div>`;
  const chip = (it, cls, label, bg) => { const s = E.sel === it.id; return `<button class="chip ${cls} ${s ? 'sel' : ''}" data-id="${it.id}" style="left:${it.start * pps}px;width:${Math.max(16, (it.end - it.start) * pps)}px;${bg ? `background-image:url('${esc(bg)}')` : ''}">${esc(label)}${kfDots(it, pps)}${hd(s)}</button>`; };
  for (const lane of laneOf(P.layers.filter(l => l.kind !== 'text'))) h += `<div class="row" style="width:${w}px">${lane.items.map(l => l.kind === 'media' ? chip(l, 'ov', '', (SRC[l.srcId] || {}).thumb) : chip(l, 'st', (l.emoji || '★ ' + l.shape))).join('')}</div>`;
  for (const lane of laneOf(P.layers.filter(l => l.kind === 'text'))) h += `<div class="row" style="width:${w}px">${lane.items.map(l => chip(l, 'tx', 'T ' + l.text)).join('')}</div>`;
  for (const lane of laneOf(P.fx)) h += `<div class="row" style="width:${w}px">${lane.items.map(f => chip(f, 'fx', '✦ ' + (FX.find(x => x[0] === f.fx) || ['', f.fx])[1])).join('')}</div>`;
  if (P.music.id) h += `<div class="row" style="width:${w}px"><button class="chip mu" data-mus style="left:0;width:${w}px">♪ ${esc(P.music.name || 'Music')}</button></div>`;
  el.innerHTML = h; updPH();
}
let tlDrag = false;
function updPH() { if (!P) return; $('#tm').textContent = fmt(E.t) + ' / ' + fmt(total()); if (E.playing || E.exporting || !tlDrag) $('#tlw').scrollLeft = E.t * E.pps; }
const tlw = $('#tlw');
tlw.addEventListener('scroll', () => { if (!E.playing && !E.exporting && tlDrag && !chipDrag) { E.t = clamp(tlw.scrollLeft / E.pps, 0, total()); dirty = true; $('#tm').textContent = fmt(E.t) + ' / ' + fmt(total()); } }, { passive: true });
['pointerdown', 'touchstart', 'wheel'].forEach(ev => tlw.addEventListener(ev, () => { tlDrag = true; if (E.playing) pause(); }, { passive: true }));
addEventListener('pointerup', () => setTimeout(() => tlDrag = false, 400)); addEventListener('touchend', () => setTimeout(() => tlDrag = false, 700));
let chipDrag = null;
$('#tli').addEventListener('pointerdown', e => {
  const c = e.target.closest('.chip.sel[data-id]'); if (!c) return;
  const f = find(c.dataset.id); if (!f) return; const hd = e.target.dataset.h;
  if (f.type === 'clip' && !hd) return;
  e.preventDefault(); snap();
  chipDrag = { f, x0: e.clientX, mode: hd || 'move', s: f.it.start, e: f.it.end, in: f.it.in, out: f.it.out, moved: false };
  c.setPointerCapture(e.pointerId);
});
$('#tli').addEventListener('pointermove', e => {
  if (!chipDrag) return; const d = chipDrag, it = d.f.it, dt = (e.clientX - d.x0) / E.pps; if (Math.abs(e.clientX - d.x0) > 3) d.moved = true;
  const sn = v => SET.snap && Math.abs(v - E.t) < 8 / E.pps ? E.t : v;
  if (d.f.type === 'clip') { const s = SRC[it.srcId]; if (d.mode === 'r') it.out = clamp(d.out + dt * it.speed, it.in + .1, s.kind === 'image' ? 3600 : s.dur); else it.in = clamp(d.in + dt * it.speed, 0, it.out - .1); }
  else if (d.mode === 'move') { const len = d.e - d.s; it.start = Math.max(0, sn(d.s + dt)); if (SET.snap && Math.abs(it.start + len - E.t) < 8 / E.pps) it.start = E.t - len; it.end = it.start + len; }
  else if (d.mode === 'l') { it.start = clamp(sn(d.s + dt), 0, d.e - .1); if (it.kind === 'media') it.in = Math.max(0, d.in + (it.start - d.s) * it.speed); }
  else { it.end = Math.max(it.start + .1, sn(d.e + dt)); }
  dirty = true; renderTL();
});
$('#tli').addEventListener('pointerup', () => { if (chipDrag) { if (!chipDrag.moved) E.hist.pop(); chipDrag = null; changed(); renderPane(); } });
$('#tli').addEventListener('click', e => {
  if (e.target.closest('[data-h]')) return;
  const c = e.target.closest('[data-id]'), m = e.target.closest('[data-mus]');
  if (c) { const id = c.dataset.id; if (E.sel !== id) { E.sel = id; E.tab = null; const it = selIt(), st = itemStart(it); if (E.t < st || E.t >= st + itemDur(it)) seek(st + .01); renderAll(); } }
  else if (m) { E.sel = null; E.tab = 'music'; renderAll(); }
  else if (E.sel) { E.sel = null; renderAll(); }
});
$('#zIn').onclick = () => { E.pps = Math.min(200, E.pps * 1.5); renderTL(); };
$('#zOut').onclick = () => { E.pps = Math.max(6, E.pps / 1.5); renderTL(); };

/* ---------- panels ---------- */
const IC = { templates: 'M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z', media: 'M4 5h11v14H4zm13 4 4-3v12l-4-3z', text: 'M5 4h14v3h-2V6h-4v12h2v2H9v-2h2V6H7v1H5z', stickers: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM8.5 8a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 18a6 6 0 0 1-5-3h10a6 6 0 0 1-5 3z', effects: 'M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z', music: 'M9 3v10.6A4 4 0 1 0 11 17V7h6V3z', captions: 'M3 5h18v14H3zm3 4v2h5V9zm7 0v2h5V9zm-7 4v2h12v-2z', canvas: 'M3 3h18v18H3zm2 2v14h14V5z', edit: 'M3 17.2V21h3.8L17.8 10l-3.8-3.8zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.8 3.8z', motion: 'M12 2 8 6h3v5H6V8l-4 4 4 4v-3h5v5H8l4 4 4-4h-3v-5h5v3l4-4-4-4v3h-5V6h3z', adjust: 'M3 17h6v2H3zm0-12h10v2H3zm8 14v-2h10v-2H11v-2H9v6zM7 9v2H3v2h4v2h2V9zm14 4v-2H11v2zm-6-4h2V7h4V5h-4V3h-2z', filters: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2v14a7 7 0 0 1 0-14z', cutout: 'M9.6 7.6 12 10l7-7h3L9.6 15.4A3.5 3.5 0 1 1 8 14l2-2-2-2a3.5 3.5 0 1 1 1.6-2.4zM6 6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm0 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm8-1 8 8h-3l-6.5-6.5z', mask: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2v16a8 8 0 0 1 0-16z', trans: 'M3 5h8v14H3zm10 0h8v14h-8zM11 11h2v2h-2z', blend: 'M9 4a7 7 0 1 0 0 14A7 7 0 0 0 9 4zm6 2a7 7 0 1 1 0 14 7 7 0 0 1-6-3.5A7 7 0 0 0 15 6z', style: 'M7 21 3 17l9-9 4 4zm7-17 6 6-2 2-6-6z', animate: 'M4 12a8 8 0 0 1 14-5.3V4h2v6h-6V8h2.5A6 6 0 1 0 18 12h2a8 8 0 0 1-16 0z', tedit: 'M5 4h14v3h-2V6h-4v12h2v2H9v-2h2V6H7v1H5z', sticker: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', effect: 'M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z' };
const TABSETS = {
  none: [['templates', 'Templates'], ['media', 'Media'], ['text', 'Text'], ['stickers', 'Stickers'], ['effects', 'Effects'], ['music', 'Music'], ['captions', 'Captions'], ['canvas', 'Canvas']],
  clip: [['edit', 'Edit'], ['motion', 'Motion'], ['adjust', 'Adjust'], ['filters', 'Filters'], ['cutout', 'Cutout'], ['mask', 'Mask'], ['trans', 'Transition']],
  media: [['edit', 'Edit'], ['motion', 'Motion'], ['adjust', 'Adjust'], ['filters', 'Filters'], ['cutout', 'Cutout'], ['mask', 'Mask'], ['blend', 'Blend']],
  text: [['tedit', 'Text'], ['style', 'Style'], ['animate', 'Animate'], ['motion', 'Motion']],
  sticker: [['sticker', 'Sticker'], ['motion', 'Motion']],
  fx: [['effect', 'Effect']]
};
function curTabs() { const f = find(E.sel); return TABSETS[f ? f.type : 'none']; }
function renderTabs() {
  const ts = curTabs(); if (!ts.some(t => t[0] === E.tab)) E.tab = ts[0][0];
  $('#tabs').innerHTML = (E.sel ? `<button class="done" data-done><svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>Done</button>` : '') + ts.map(([k, n]) => `<button data-tab="${k}" class="${E.tab === k ? 'on' : ''}"><svg viewBox="0 0 24 24"><path d="${IC[k]}"/></svg>${n}</button>`).join('');
}
$('#tabs').onclick = e => { if (e.target.closest('[data-done]')) { E.sel = null; E.tab = null; renderAll(); return; } const b = e.target.closest('[data-tab]'); if (b) { E.tab = b.dataset.tab; renderTabs(); renderPane(); } };
$$('[data-tool]').forEach(b => b.onclick = () => { E.sel = null; E.tab = b.dataset.tool; renderAll(); });

// control builders
const getp = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
const setp = (o, p, v) => { const ks = p.split('.'), last = ks.pop(); const t = ks.reduce((a, k) => a[k] = a[k] || {}, o); t[last] = v; };
const FMT = { pct: v => Math.round(v * 100) + '%', sec: v => (+v).toFixed(1) + 's', x: v => (+v) + '×', deg: v => Math.round(v) + '°', pm: v => (v > 0 ? '+' : '') + Math.round(v * 100), raw: v => (+v).toFixed(2).replace(/\.?0+$/, '') };
function R(label, path, min, max, step, o = {}) {
  const it = o.P ? P : selIt(); if (!it) return '';
  const v = o.kf ? kv(it, o.kf, ltOf(it)) : (getp(it, path) ?? o.def ?? 0);
  let kb = '';
  if (o.kf) { const has = hasKeys(it, o.kf), atK = has && it.kf[o.kf].some(k => Math.abs(k.t - ltOf(it)) < .06); kb = `<button class="kfb ${has ? 'has' : ''} ${atK ? 'at' : ''}" data-kfb="${o.kf}" title="${atK ? 'Remove keyframe' : 'Add keyframe at playhead'}" aria-label="Keyframe ${label}"><svg viewBox="0 0 24 24"><path d="M12 2 22 12 12 22 2 12z"/></svg></button>`; }
  return `<div class="ctl"><label>${label}<output>${(FMT[o.f] || FMT.raw)(v)}</output></label><div class="r"><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-p="${o.kf ? 'kf:' + o.kf : path}" data-f="${o.f || 'raw'}" ${o.P ? 'data-o="P"' : ''} aria-label="${label}">${kb}</div></div>`;
}
function CH(path, opts, o = {}) { const tgt = o.P ? P : selIt(); const cur = tgt && getp(tgt, path); return `<div class="chips ${o.scroll ? 'scroll' : ''}">${opts.map(([v, n]) => `<button class="c ${cur === v ? 'on' : ''}" data-p="${path}" data-v="${esc(JSON.stringify(v))}" ${o.P ? 'data-o="P"' : ''}>${esc(n)}</button>`).join('')}</div>`; }
function TG(label, path, sub, o = {}) { const tgt = o.P ? P : selIt(); const on = !!getp(tgt, path); return `<button class="tg ${on ? 'on' : ''}" data-tg="${path}" ${o.P ? 'data-o="P"' : ''}><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><i></i></button>`; }
function SW(path, o = {}) { const tgt = o.P ? P : selIt(); const cur = getp(tgt, path); return `<div class="sw">${COLORS.map(c => `<button class="${cur === c ? 'on' : ''}" style="background:${c}" data-p="${path}" data-v='"${c}"' ${o.P ? 'data-o="P"' : ''} aria-label="Colour ${c}"></button>`).join('')}<input type="color" value="${/^#[0-9a-f]{6}$/i.test(cur || '') ? cur : '#ffffff'}" data-p="${path}" ${o.P ? 'data-o="P"' : ''} aria-label="Custom colour"></div>`; }
const A = (act, label, extra = '') => `<button class="btn sm" data-act="${act}" ${extra}>${label}</button>`;
const tip = s => SET.tips ? `<p class="hint">${s}</p>` : '';
function timingActs() { return `<label class="hint">Shows ${fmt(selIt().start)} → ${fmt(selIt().end)}</label><div class="acts">${A('tStart', 'Start here')}${A('tEnd', 'End here')}${A('tAll', 'Whole video')}</div>`; }

function renderPane() {
  if (!P) return; const p = $('#pane'), f = find(E.sel), it = f && f.it, tab = E.tab; let h = '';
  const s = it && it.srcId ? SRC[it.srcId] : null;
  switch (tab) {
    case 'templates': h = `<h3>Free templates</h3>${tip('One tap sets the look, cuts, effects, title and music. Change anything after.')}<div class="grid2">${TEMPLATES.map((t, i) => tplTile(t, i, 'data-tpl')).join('')}</div>`; break;
    case 'media': h = `<h3>Add media</h3><label class="big" style="display:grid;place-items:center;cursor:pointer">Add videos & photos<input type="file" data-addf="main" accept="video/*,image/*" multiple hidden></label>
      <label class="btn" style="width:100%;cursor:pointer">Add as overlay (picture in picture)<input type="file" data-addf="ov" accept="video/*,image/*" multiple hidden></label>
      ${tip('Overlays sit on top of your main video. Cut out a person with Cutout, then place them on any background.')}
      <hr><label class="hint">Colour clip (intros, title cards)</label><div class="acts">${COLORS.slice(0, 8).map(c => `<button class="btn sm" data-act="colorClip" data-col="${c}" style="background:${c};color:${lum(c) > .6 ? '#111' : '#fff'}">3s</button>`).join('')}</div>
      <p class="note">On a computer you can also drop files onto the preview.</p>`; break;
    case 'text': h = `<h3>Text</h3><button class="big" data-act="addText">+ Add text</button><label class="hint">Or start from a style</label><div class="grid2">${Object.entries(TSTYLES).map(([k, v]) => `<button class="tpl" data-addstyle="${k}"><div class="th" style="aspect-ratio:2;background:#222;font:${fontW(v.font)} 22px '${v.font}';color:${v.color};${v.stroke ? `-webkit-text-stroke:1px ${v.stroke};` : ''}${v.glow ? `text-shadow:0 0 12px ${v.color};` : ''}"><span style="${v.box ? `background:${v.boxCol};padding:2px 8px;border-radius:6px` : ''}">${v.up ? 'TITLE' : 'Title'}</span></div><div class="nm">${v.n}</div></button>`).join('')}</div>`; break;
    case 'stickers': h = `<h3>Stickers</h3><div class="tiles">${STICKERS.emoji.map(e => `<button class="tile" data-stk-e="${e}"><div style="font-size:34px">${e}</div></button>`).join('')}</div><label class="hint">Shapes & buttons</label><div class="tiles">${STICKERS.shapes.map(([k, n]) => `<button class="tile" data-stk-s="${k}"><div style="background:#7c4dff;font-size:13px;font-weight:800">${n}</div>${n}</button>`).join('')}</div>`; break;
    case 'effects': h = `<h3>Effects</h3>${tip('Effects cover the whole picture. Tap one to add it at the playhead, then drag its pink bar to move or stretch it.')}${['Motion', 'Retro', 'Light', 'Party', 'Lens'].map(cat => `<label class="hint">${cat}</label><div class="tiles">${FX.filter(x => x[2] === cat).map(([k, n]) => `<button class="tile" data-addfx="${k}"><div style="background:${FXCOL[cat]};font-size:22px">✦</div>${n}</button>`).join('')}</div>`).join('')}`; break;
    case 'music': {
      const m = P.music; h = `<h3>Music</h3>`;
      if (m.id) h += `<div class="status">Playing: <b>${esc(m.name || 'Music')}</b>${m.bpm ? ` · ${m.bpm} bpm` : ''}</div>${R('Music volume', 'music.vol', 0, 1.5, .05, { P: 1, f: 'pct' })}${R('Fade in', 'music.fadeIn', 0, 5, .1, { P: 1, f: 'sec' })}${R('Fade out', 'music.fadeOut', 0, 5, .1, { P: 1, f: 'sec' })}${R('Start song at', 'music.offset', 0, 30, .5, { P: 1, f: 'sec' })}<label class="hint">Cut every clip to the beat</label><div class="acts">${A('beat:1', '1 beat')}${A('beat:2', '2 beats')}${A('beat:4', '1 bar')}${A('beat:8', '2 bars')}${A('noMusic', 'Remove music', 'style="color:var(--acc)"')}</div><hr>`;
      h += `<label class="btn" style="width:100%;cursor:pointer;margin-bottom:10px">Import your own song (MP3, WAV, M4A)<input type="file" data-addaudio accept="audio/*" hidden></label>${musicBrowser()}<p class="note"><b>More free songs:</b> Google's YouTube Audio Library has free tracks. Download one, then use Import above. <a href="https://studio.youtube.com/channel/UC/music" target="_blank" rel="noopener">YouTube Audio Library</a></p>`;
      break;
    }
    case 'captions': h = `<h3>Captions from your script</h3>${tip('Paste what you say in the video. Snip splits it into captions and spreads them across the video. Fine-tune each one by tapping its teal bar.')}<textarea id="capTx" rows="5" placeholder="Type or paste your script here…"></textarea><label class="hint" style="margin-top:8px">Words per caption</label><div class="chips">${[2, 3, 5, 8].map(n => `<button class="c ${(E.capN || 3) === n ? 'on' : ''}" data-capn="${n}">${n}</button>`).join('')}</div><label class="hint">Style</label><div class="chips">${['caption', 'bold', 'box', 'clean', 'comic', 'neon'].map(k => `<button class="c ${(E.capS || 'caption') === k ? 'on' : ''}" data-caps="${k}">${TSTYLES[k].n}</button>`).join('')}</div><button class="big" data-act="captions">Create captions</button><p class="note">Automatic speech-to-text needs the microphone, which this page can't use, so captions come from your script.</p>`; break;
    case 'canvas': h = `<h3>Canvas</h3><label class="hint">Shape</label>${CH('aspect', [['9:16', '9:16 Reels/TikTok'], ['1:1', '1:1 Square'], ['4:5', '4:5 Post'], ['16:9', '16:9 YouTube']], { P: 1 })}<label class="hint">Background (shows behind clips set to Fit, and behind cut-outs)</label>${CH('bg.type', [['black', 'Black'], ['color', 'Colour'], ['blur', 'Blur'], ['grad', 'Gradient']], { P: 1 })}${P.bg.type === 'color' ? SW('bg.color', { P: 1 }) : ''}${P.bg.type === 'grad' ? `<label class="hint">From</label>${SW('bg.c1', { P: 1 })}<label class="hint">To</label>${SW('bg.c2', { P: 1 })}` : ''}`; break;
    // selected clip / overlay
    case 'edit': if (!it) break; {
      const main = f.type === 'clip', img = s.kind === 'image';
      h = `<h3>Edit ${main ? 'clip' : 'overlay'}</h3><div class="acts">${A('split', 'Split')}${A('dup', 'Duplicate')}${main && !img ? A('freeze', 'Freeze frame') : ''}${main ? A('left', '◀ Move') + A('right', 'Move ▶') + A('toOverlay', 'Make overlay') : A('toMain', 'Move to main track')}${A('del', 'Delete', 'style="color:var(--acc)"')}</div>`;
      if (img) h += main ? R('Duration', 'out', .2, 30, .1, { f: 'sec' }) : '';
      else h += R('Trim start', 'in', 0, s.dur, .05, { f: 'sec' }) + (main ? R('Trim end', 'out', 0, s.dur, .05, { f: 'sec' }) : '');
      if (!main) h += timingActs();
      if (!img) h += `<label class="hint">Speed</label>${CH('speed', [[.25, '0.25×'], [.5, '0.5×'], [.75, '0.75×'], [1, '1×'], [1.5, '1.5×'], [2, '2×'], [3, '3×'], [4, '4×']])}${R('Volume', 'vol', 0, 2, .05, { f: 'pct' })}${TG('Mute', 'mute')}${R('Fade in', 'fadeIn', 0, 3, .1, { f: 'sec' })}${R('Fade out', 'fadeOut', 0, 3, .1, { f: 'sec' })}`;
      break;
    }
    case 'motion': if (!it) break; {
      const n = it.kf ? Object.values(it.kf).reduce((a, k) => a + k.length, 0) : 0;
      h = `<h3>Motion & keyframes</h3>${tip('Drag on the video to move. Drag the orange dot to resize and rotate. Tap ◆ to set a keyframe at the playhead; once a value has keyframes, changing it adds one automatically.')}
      ${R('Position X', '', -1, 1, .01, { kf: 'x', f: 'pm' })}${R('Position Y', '', -1, 1, .01, { kf: 'y', f: 'pm' })}${R('Scale', '', .05, 4, .01, { kf: 'scale', f: 'pct' })}${R('Rotation', '', -180, 180, 1, { kf: 'rot', f: 'deg' })}${R('Opacity', '', 0, 1, .01, { kf: 'opacity', f: 'pct' })}
      <label class="hint">Keyframe easing</label>${CH('kfEase', [['lin', 'Linear'], ['smooth', 'Smooth'], ['out', 'Ease out'], ['bounce', 'Bounce'], ['back', 'Overshoot']], { P: 1 })}
      <label class="hint">One-tap motion</label><div class="chips">${MOTIONS.map(([k, n]) => `<button class="c" data-act="motion:${k}">${n}</button>`).join('')}</div>
      <div class="acts">${n ? A('clearKf', `Clear ${n} keyframe${n > 1 ? 's' : ''}`) : ''}${it.flipH != null ? A('flipH', 'Flip ↔') + A('flipV', 'Flip ↕') : ''}${A('resetT', 'Reset')}</div>`;
      if (f.type === 'clip') h += `<label class="hint">Frame</label>${CH('fit', [['fill', 'Fill frame'], ['fit', 'Fit (show all)']])}`;
      if (s && s.kind === 'image') h += TG('Auto zoom', 'kb', 'Slow Ken Burns zoom on photos');
      break;
    }
    case 'adjust': if (!it) break;
      h = `<h3>Adjust</h3>${R('Brightness', 'adj.bright', -1, 1, .02, { f: 'pm' })}${R('Contrast', 'adj.contrast', -1, 1, .02, { f: 'pm' })}${R('Saturation', 'adj.sat', -1, 1, .02, { f: 'pm' })}${R('Exposure', 'adj.exposure', -1, 1, .02, { f: 'pm' })}${R('Temperature', 'adj.temp', -1, 1, .02, { f: 'pm' })}${R('Hue', 'adj.hue', -1, 1, .02, { f: 'pm' })}${R('Blur', 'adj.blur', 0, 1, .02, { f: 'pct' })}<div class="acts">${A('resetAdj', 'Reset')}${A('adjAll', 'Use on every clip')}</div>`; break;
    case 'filters': if (!it) break;
      h = `<h3>Filters</h3><div class="tiles">${Object.entries(FILTERS).map(([k, fl]) => `<button class="tile ${it.filter === k ? 'on' : ''}" data-p="filter" data-v='"${k}"'><div style="background-image:url('${esc(s.thumb)}');filter:${fl.css || 'none'}"></div>${fl.n}</button>`).join('')}</div>${A('filterAll', 'Use on every clip')}`; break;
    case 'cutout': if (!it) break; {
      const r = it.rbg, cov = SEG.cov[it.id], st = SEG.st;
      let stat = '';
      if (r.on) { if (r.mode === 'color' || (r.mode === 'auto' && (st === 'error' || (cov && cov.n >= 3 && cov.sum / cov.n < .02)))) stat = st === 'error' && r.mode !== 'color' ? 'The AI model could not load here, so Snip is removing the background by colour (works best on plain backgrounds).' : 'No person found, so Snip removed the background by its colour. Adjust Tolerance if needed.'; else if (st === 'loading') stat = 'Loading the AI cut-out model…'; else if (st === 'ready') stat = cov && cov.n ? 'Person found and cut out.' : 'Finding the subject…'; }
      h = `<h3>Remove background</h3>${tip('Finds the person in your clip and removes everything else, automatically. On the main track the Canvas background shows through; on an overlay, the video below shows through.')}
      <button class="big" data-tg="rbg.on" style="${r.on ? 'background:var(--panel2);color:var(--ink)' : ''}">${r.on ? 'Background removed: tap to undo' : 'Remove background'}</button>
      ${r.on ? `<div class="status">${esc(stat)}</div><label class="hint">Detect</label>${CH('rbg.mode', [['auto', 'Auto'], ['person', 'Person (AI)'], ['color', 'By colour']])}${r.mode !== 'person' ? R('Tolerance', 'rbg.tol', 0, 1, .02, { f: 'pct' }) : ''}${f.type === 'clip' ? `<label class="hint">New background</label>${CH('bg.type', [['black', 'Black'], ['color', 'Colour'], ['blur', 'Blur'], ['grad', 'Gradient']], { P: 1 })}${A('toOverlay', 'Put on top of another clip')}` : ''}` : ''}
      <hr><h3>Green screen</h3>${TG('Chroma key', 'key.on', 'Removes a solid green or blue screen')}
      ${it.key.on ? `<label class="hint">Key colour</label><div class="sw">${[['#00ff00', 'Green'], ['#00b140', 'Studio green'], ['#0047ff', 'Blue'], ['#ffffff', 'White'], ['#000000', 'Black']].map(([c, n]) => `<button class="${it.key.color === c ? 'on' : ''}" style="background:${c}" data-p="key.color" data-v='"${c}"' aria-label="${n}"></button>`).join('')}<input type="color" value="${it.key.color}" data-p="key.color" aria-label="Custom key colour"></div>${R('Strength', 'key.strength', 0, 1, .02, { f: 'pct' })}${R('Edge softness', 'key.soft', 0, 1, .02, { f: 'pct' })}${TG('Remove colour spill', 'key.spill')}` : ''}`;
      break;
    }
    case 'mask': if (!it) break;
      h = `<h3>Mask</h3>${CH('mask.type', MASKS)}${it.mask.type !== 'none' ? R('Size', 'mask.size', .1, 1.6, .01, { f: 'pct' }) + R('Feather', 'mask.feather', 0, 1, .02, { f: 'pct' }) + R('Move X', 'mask.x', -.5, .5, .01, { f: 'pm' }) + R('Move Y', 'mask.y', -.5, .5, .01, { f: 'pm' }) + TG('Invert', 'mask.invert') : ''}`; break;
    case 'trans': if (!it) break; {
      const i = P.clips.indexOf(it);
      h = i < 1 ? `<h3>Transition</h3><div class="empty">Transitions play into a clip. Select the second clip or a later one.</div>` : `<h3>Transition into this clip</h3><div class="chips">${TRANS.map(([k, n]) => `<button class="c ${it.tr.type === k ? 'on' : ''}" data-p="tr.type" data-v='"${k}"'>${n}</button>`).join('')}</div>${R('Length', 'tr.dur', .2, 2, .05, { f: 'sec' })}${A('trAll', 'Use on every clip')}`;
      break;
    }
    case 'blend': if (!it) break; h = `<h3>Blend</h3>${CH('blend', BLENDS.map(b => [b[0], b[1]]))}${R('Opacity', '', 0, 1, .01, { kf: 'opacity', f: 'pct' })}`; break;
    // text
    case 'tedit': if (!it) break;
      h = `<textarea data-p="text" rows="2" aria-label="Text">${esc(it.text)}</textarea><label class="hint" style="margin-top:8px">Font</label><div class="fonts">${FONTS.map(([n, w]) => `<button class="${it.font === n ? 'on' : ''}" style="font:${w} 16px '${n}'" data-p="font" data-v='"${n}"'>${n}</button>`).join('')}</div>${R('Size', 'size', 2, 30, .5)}<label class="hint">Colour</label>${SW('color')}<label class="hint">Align</label>${CH('align', [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']])}${TG('ALL CAPS', 'up')}${R('Letter spacing', 'ls', -10, 60, 1)}${R('Line height', 'lh', .8, 2, .05)}`; break;
    case 'style': if (!it) break;
      h = `<label class="hint">Presets</label><div class="chips">${Object.entries(TSTYLES).map(([k, v]) => `<button class="c ${it.style === k ? 'on' : ''}" data-tstyle="${k}" style="font-family:'${v.font}'">${v.n}</button>`).join('')}</div>
      ${R('Outline', 'sw', 0, 30, 1)}${it.sw ? SW('stroke') : ''}${TG('Shadow', 'shadow')}${TG('Glow', 'glow')}${TG('Background box', 'box')}${it.box ? SW('boxCol') + R('Box opacity', 'boxOp', 0, 1, .02, { f: 'pct' }) + R('Box roundness', 'boxR', 0, .6, .01) : ''}`; break;
    case 'animate': if (!it) break;
      h = `<label class="hint">In</label>${CH('in', ANIM_IN)}${R('In length', 'inD', .1, 2, .05, { f: 'sec' })}<label class="hint">Out</label>${CH('out', ANIM_OUT)}<label class="hint">Loop</label>${CH('loop', ANIM_LOOP)}${timingActs()}${A('del', 'Delete text', 'style="color:var(--acc)"')}`; break;
    case 'sticker': if (!it) break;
      h = `<h3>Sticker</h3>${it.shape ? `<label class="hint">Colour</label>${SW('color')}` : ''}<label class="hint">Animation</label>${CH('in', [['pop', 'Pop in'], ['none', 'None']])}${CH('loop', [['none', 'Still'], ['pulse', 'Pulse']])}${timingActs()}<label class="hint">Swap</label><div class="tiles">${STICKERS.emoji.slice(0, 12).map(e => `<button class="tile" data-swap-e="${e}"><div style="font-size:30px">${e}</div></button>`).join('')}</div>`; break;
    case 'effect': if (!it) break;
      h = `<h3>${(FX.find(x => x[0] === it.fx) || ['', it.fx])[1]}</h3>${R('Intensity', 'amt', 0, 1, .02, { f: 'pct' })}${timingActs()}<div class="acts">${A('preview', 'Preview')}${A('del', 'Delete', 'style="color:var(--acc)"')}</div><label class="hint">Change effect</label><div class="chips">${FX.map(([k, n]) => `<button class="c ${it.fx === k ? 'on' : ''}" data-p="fx" data-v='"${k}"'>${n}</button>`).join('')}</div>`; break;
  }
  p.innerHTML = h || '<div class="empty">Select something to edit.</div>';
}
function renderAll() {
  if (!P) return; renderTabs(); renderPane(); renderTL();
  $$('#aspect button').forEach(b => b.classList.toggle('on', b.dataset.a === P.aspect)); dirty = true;
}

// pane events
let rangeSnap = false;
const tgtOf = el => el.dataset.o === 'P' ? P : selIt();
$('#pane').addEventListener('input', e => {
  const i = e.target, path = i.dataset.p; if (!path || i.id === 'mSearch') return;
  const tgt = tgtOf(i); if (!tgt) return;
  if (!rangeSnap) { snap(); rangeSnap = true; }
  let v = i.type === 'range' ? +i.value : i.value;
  if (path.startsWith('kf:')) { setProp(tgt, path.slice(3), ltOf(tgt), v); }
  else {
    if (path === 'in' && tgt.out != null && !tgt.kind) v = Math.min(v, tgt.out - .1);
    if (path === 'out') v = Math.max(v, tgt.in + .1);
    setp(tgt, path, v);
    if (path === 'in' || path === 'out') { const st = itemStart(tgt); E.t = path === 'in' ? st : st + itemDur(tgt) - .04; renderTL(); }
    if (path === 'text') renderTL();
  }
  const out = i.closest('.ctl') && i.closest('.ctl').querySelector('output'); if (out) out.textContent = (FMT[i.dataset.f] || FMT.raw)(v);
  if (path === 'music.vol' && musicGain) musicGain.gain.value = v;
  dirty = true;
});
$('#pane').addEventListener('change', e => { rangeSnap = false; changed(); const i = e.target; if (i.type === 'color' || i.dataset.p === 'text') renderPane();
  if (i.dataset.addf) { addFiles(i.files, i.dataset.addf === 'ov'); i.value = ''; }
  if (i.dataset.addaudio !== undefined && i.files && i.files[0]) importSong(i.files[0]);
});
$('#pane').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, it = selIt();
  if (d.tpl != null) return applyTemplate(+d.tpl);
  if (d.addstyle) return addText({ style: d.addstyle });
  if (d.stkE) return addSticker({ emoji: d.stkE });
  if (d.stkS) return addSticker({ shape: d.stkS });
  if (d.addfx) return addFx(d.addfx);
  if (d.swapE && it) { snap(); it.emoji = d.swapE; delete it.shape; renderAll(); return; }
  if (d.capn) { E.capN = +d.capn; renderPane(); return; }
  if (d.caps) { E.capS = d.caps; renderPane(); return; }
  if (d.tstyle && it) { snap(); Object.assign(it, styleProps(d.tstyle)); loadFont(it.font); renderPane(); dirty = true; return; }
  if (d.kfb && it) { snap(); const p = d.kfb, lt = ltOf(it), k = it.kf && it.kf[p]; const ex = k && k.findIndex(x => Math.abs(x.t - lt) < .06); if (k && ex > -1) k.splice(ex, 1); else setKey(it, p, lt, kv(it, p, lt)); renderPane(); renderTL(); dirty = true; return; }
  if (d.p && d.v != null) {
    const tgt = tgtOf(b); if (!tgt) return; snap(); const v = JSON.parse(d.v); setp(tgt, d.p, v);
    if (d.p === 'aspect') setRes();
    if (d.p === 'font') loadFont(v);
    if (d.p === 'tr.type' && v !== 'none') { const st = itemStart(it); previewRange(Math.max(0, st - .3), st + (it.tr.dur || .5) + .4); }
    if ((d.p === 'in' || d.p === 'loop') && it && it.kind === 'text') previewRange(it.start, Math.min(it.end, it.start + 1.5));
    if (d.p === 'rbg.mode') { delete SEG.cov[it.id]; delete BGC[it.id]; if (v !== 'color') SEG.load().then(() => { dirty = true; renderPane(); }).catch(() => renderPane()); }
    if (d.p === 'speed') renderTL();
    renderPane(); dirty = true; return;
  }
  if (d.tg) {
    const tgt = tgtOf(b); if (!tgt) return; snap(); setp(tgt, d.tg, !getp(tgt, d.tg));
    if (d.tg === 'rbg.on' && tgt.rbg.on) { delete SEG.cov[tgt.id]; delete BGC[tgt.id]; badge('Loading cut-out AI…'); SEG.load().then(() => { badge(''); dirty = true; renderPane(); setTimeout(renderPane, 1500); }).catch(() => { badge(''); toast('AI cut-out could not load here. Using colour removal instead.'); renderPane(); }); }
    if (d.tg === 'flipH') { }
    renderPane(); renderTL(); dirty = true; return;
  }
  if (d.act) act(d.act, b);
});
function act(a, b) {
  const it = selIt();
  const [name, arg] = a.split(':');
  switch (name) {
    case 'split': return split(); case 'dup': return dupSel(); case 'del': return delSel(); case 'freeze': return freeze();
    case 'left': return moveClip(-1); case 'right': return moveClip(1);
    case 'addText': return addText({ font: SET.font });
    case 'captions': return captionsFromScript($('#capTx').value, E.capN || 3, E.capS || 'caption');
    case 'colorClip': (async () => { const id = await addMedia(await solidBlob(b.dataset.col), 'Colour'); snap(); const c = newClip(id, 3); c.kb = false; P.clips.push(c); E.sel = c.id; renderAll(); })(); return;
    case 'beat': return beatCut(+arg);
    case 'noMusic': snap(); P.music = { ...P.music, id: null, name: null }; stopMusic(); renderAll(); return;
    case 'motion': snap(); motionPreset(it, arg); renderAll(); previewRange(itemStart(it), itemStart(it) + Math.min(itemDur(it), 2.5)); return;
    case 'clearKf': snap(); it.kf = {}; renderAll(); return;
    case 'flipH': snap(); it.flipH = !it.flipH; dirty = true; return;
    case 'flipV': snap(); it.flipV = !it.flipV; dirty = true; return;
    case 'resetT': snap(); it.base = { ...BASE(), scale: it.kind === 'media' ? .5 : 1 }; it.kf = {}; renderAll(); return;
    case 'resetAdj': snap(); it.adj = {}; renderPane(); dirty = true; return;
    case 'adjAll': snap(); P.clips.forEach(c => c.adj = { ...it.adj }); toast('Applied to every clip'); return;
    case 'filterAll': snap(); P.clips.forEach(c => c.filter = it.filter); toast('Applied to every clip'); dirty = true; return;
    case 'trAll': snap(); P.clips.forEach((c, i) => c.tr = { type: i ? it.tr.type : 'none', dur: it.tr.dur }); renderTL(); toast('Applied to every clip'); return;
    case 'tStart': snap(); it.start = Math.min(E.t, it.end - .1); renderAll(); return;
    case 'tEnd': snap(); it.end = Math.max(E.t, it.start + .1); renderAll(); return;
    case 'tAll': snap(); it.start = 0; it.end = Math.max(mainLen(), it.end - it.start); renderAll(); return;
    case 'preview': return previewRange(it.start, it.end);
    case 'toOverlay': { snap(); const o = lay().find(x => x.c === it); P.clips.splice(P.clips.indexOf(it), 1); const l = Object.assign(it, { kind: 'media', start: o ? o.start : 0, end: (o ? o.start : 0) + (o ? o.dur : 3), blend: 'normal', kb: false }); P.layers.push(l); E.sel = l.id; renderAll(); toast('Now an overlay. Add a background clip with + Add.'); return; }
    case 'toMain': { snap(); P.layers.splice(P.layers.indexOf(it), 1); const c = Object.assign(it, {}); c.out = c.in + (c.end - c.start) * c.speed; delete c.kind; delete c.start; delete c.end; delete c.blend; c.base.scale = 1; P.clips.push(c); renderAll(); return; }
  }
}
async function importSong(file) {
  ac(); try { const buf = await AC.decodeAudioData(await file.arrayBuffer()); const id = await addMedia(file, file.name); snap(); MUSICBUF.own = buf; P.music = { ...P.music, id: 'own', srcId: id, name: file.name.replace(/\.[^.]+$/, ''), bpm: null }; if (E.playing) startMusic(E.t); renderAll(); toast('Your song was added'); } catch (e) { toast('That audio file could not be read'); }
}

/* ---------- canvas interaction ---------- */
let drag = null;
const toCv = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
const local = (h, pt) => { const dx = pt.x - h.cx, dy = pt.y - h.cy, c = Math.cos(-h.rot), s = Math.sin(-h.rot); return { x: dx * c - dy * s, y: dx * s + dy * c }; };
cv.addEventListener('pointerdown', e => {
  if (!P) return; const pt = toCv(e); if (E.playing) pause();
  const sh = hits.filter(h => h.id === E.sel).pop();
  if (sh && sh.handle) { const l = local(sh, pt); if (Math.hypot(l.x - sh.handle.hw, l.y - sh.handle.hh) < W * .06) { const it = selIt(), lt = ltOf(it); snap(); drag = { mode: 'scale', it, lt, cx: sh.cx, cy: sh.cy, d0: Math.hypot(pt.x - sh.cx, pt.y - sh.cy), a0: Math.atan2(pt.y - sh.cy, pt.x - sh.cx), s0: kv(it, 'scale', lt), r0: kv(it, 'rot', lt) }; cv.setPointerCapture(e.pointerId); return; } }
  const mainId = (at(E.t) || {}).c?.id;
  const cand = [...hits].reverse().filter(h => { const l = local(h, pt); return Math.abs(l.x) <= h.hw && Math.abs(l.y) <= h.hh; });
  const hit = cand.find(h => h.id === E.sel) || cand.find(h => h.id !== mainId) || cand[0];
  if (!hit) { if (E.sel) { E.sel = null; renderAll(); } return; }
  if (E.sel !== hit.id) { E.sel = hit.id; E.tab = null; renderAll(); }
  const it = selIt(); if (!it) return; const lt = ltOf(it); snap();
  drag = { mode: 'move', it, lt, x0: pt.x, y0: pt.y, sx: kv(it, 'x', lt), sy: kv(it, 'y', lt), moved: false };
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  if (!drag) return; const pt = toCv(e), d = drag;
  if (d.mode === 'move') { const nx = d.sx + (pt.x - d.x0) / W, ny = d.sy + (pt.y - d.y0) / H; if (Math.abs(pt.x - d.x0) + Math.abs(pt.y - d.y0) > 2) d.moved = true; setProp(d.it, 'x', d.lt, Math.abs(nx) < .015 ? 0 : nx); setProp(d.it, 'y', d.lt, Math.abs(ny) < .015 ? 0 : ny); }
  else { d.moved = true; const dist = Math.hypot(pt.x - d.cx, pt.y - d.cy), ang = Math.atan2(pt.y - d.cy, pt.x - d.cx); setProp(d.it, 'scale', d.lt, clamp(d.s0 * dist / Math.max(1, d.d0), .05, 6)); let r = d.r0 + (ang - d.a0) * 180 / Math.PI; if (Math.abs(r % 90) < 3) r = Math.round(r / 90) * 90; setProp(d.it, 'rot', d.lt, r); }
  dirty = true;
});
cv.addEventListener('pointerup', () => { if (drag) { if (!drag.moved) E.hist.pop(); else { changed(); renderPane(); } drag = null; } });
// drop files
for (const el of [$('.view'), $('#home')]) {
  el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('drop'); });
  el.addEventListener('dragleave', () => el.classList.remove('drop'));
  el.addEventListener('drop', e => { e.preventDefault(); el.classList.remove('drop'); const f = [...e.dataTransfer.files].filter(f => /^(video|image)\//.test(f.type)); if (!f.length) return; if (el.id === 'home') createProject({ files: f }); else addFiles(f, false); });
}

/* ---------- toolbar + keys ---------- */
$('#playBtn').onclick = () => E.playing ? pause() : play();
$('#splitBtn').onclick = split; $('#dupBtn').onclick = dupSel; $('#delBtn').onclick = delSel;
$('#undo').onclick = undo; $('#redo').onclick = redo;
$('#backBtn').onclick = async () => { pause(); await saveProject(); show('home'); };
$('#pName').oninput = e => { P.name = e.target.value || 'Untitled'; changed(); };
$('#aspect').onclick = e => { const a = e.target.closest('[data-a]'); if (!a || a.dataset.a === P.aspect) return; snap(); P.aspect = a.dataset.a; setRes(); renderAll(); };
$('#fileIn').onchange = e => { addFiles(e.target.files, false); e.target.value = ''; };
$('#ovIn').onchange = e => { addFiles(e.target.files, true); e.target.value = ''; };
$('#fsBtn').onclick = () => { const v = $('.view'); (v.requestFullscreen ? v.requestFullscreen() : Promise.reject()).catch(() => toast('Full screen is not available here')); };
addEventListener('keydown', e => {
  if ($('#editor').hidden || e.target.matches('input,textarea') || $('#modal').classList.contains('on')) return;
  if (e.code === 'Space') { e.preventDefault(); E.playing ? pause() : play(); }
  else if (e.key === 's') split(); else if ((e.key === 'Delete' || e.key === 'Backspace') && E.sel) delSel();
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); dupSel(); }
  else if (e.key === 'ArrowRight') seek(E.t + (e.shiftKey ? 1 : 1 / 30)); else if (e.key === 'ArrowLeft') seek(E.t - (e.shiftKey ? 1 : 1 / 30));
  else if (e.key === 'Escape' && E.sel) { E.sel = null; renderAll(); }
});
addEventListener('resize', () => renderTL());
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (E.exporting) toast('Keep Snip open while exporting'); else saveProject(); } });

/* ---------- export ---------- */
let DL = null; try { window.claude && window.claude.use && window.claude.use('downloads').then(d => { DL = d; }).catch(() => { }); } catch (e) { }
function pickMime() { if (!window.MediaRecorder) return null; for (const m of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) if (MediaRecorder.isTypeSupported(m)) return m; return ''; }
let exQ = SET.quality, exBlob = null, exMime = '', rec = null;
function exportUI(state) {
  const m = pickMime();
  if (state === 'start') modal(`<h2>Export video</h2><p class="hint">${fmt(total())} long · ${P.aspect} · ${SET.fps} fps. Fast export makes a proper MP4 that shows the right length in every gallery app.</p><label class="hint">Quality</label><div class="chips">${[[720, '720p · fastest'], [1080, '1080p HD'], [1440, '1440p 2K']].map(([q, n]) => `<button class="c ${exQ === q ? 'on' : ''}" data-q="${q}">${n}</button>`).join('')}</div>${m === null ? `<p class="note"><b>This browser can't export video.</b> Open Snip in Chrome, Safari or Samsung Internet.</p>` : ''}<div class="acts" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-close>Cancel</button><button class="btn pri" id="exGo" ${m === null || !total() ? 'disabled' : ''}>Start export</button></div>`);
  if (state === 'run') modal(`<h2>Exporting…</h2><div class="bar"><i id="exBar"></i></div><p class="hint" id="exPct">0%. Keep this screen open and awake.</p><div class="acts" style="justify-content:flex-end"><button class="btn" id="exCancel">Cancel</button></div>`);
  if (state === 'done') {
    const ext = exMime.includes('mp4') ? 'mp4' : 'webm', mb = (exBlob.size / 1048576).toFixed(1);
    modal(`<h2>Your video is ready</h2><video src="${URL.createObjectURL(exBlob)}" controls playsinline></video><p class="hint">${ext.toUpperCase()} · ${mb} MB${E.lastExportInfo && E.lastExport && E.lastExport.blob === exBlob ? ` · made in ${E.lastExportInfo.secs.toFixed(1)}s` : ''}</p><div class="acts"><button class="btn pri" id="exSave" style="flex:1">Save to phone</button><button class="btn" id="exPost">Post everywhere</button><button class="btn" data-close>Done</button></div><p class="note">${isIOS ? '<b>iPhone / iPad:</b> tap Save to phone, then choose <b>Save Video</b> in the share sheet. It goes into Photos.' : isAnd ? '<b>Android & Samsung:</b> tap Save to phone. It saves to Downloads and shows in Gallery and Google Photos (Downloads album).' : '<b>On a phone:</b> iPhone, pick Save Video in the share sheet. Android and Samsung save to Downloads, which shows in Gallery and Google Photos.'}${ext === 'webm' ? '<br><br>This browser made a WebM file, which iPhones can\'t open. Export from Safari or Chrome for MP4.' : ''}</p><p class="hint" id="saveMsg"></p>`);
  }
}
$('#exportBtn').onclick = () => { pause(); exQ = SET.quality; exportUI('start'); FASTX.load().catch(() => { }); };
$('#postBtn').onclick = () => { pause(); saveProject(); show('post'); };
$('#mCard').addEventListener('click', e => {
  const q = e.target.closest('[data-q]'); if (q) { exQ = +q.dataset.q; exportUI('start'); }
  if (e.target.id === 'exGo') runExport(); if (e.target.id === 'exCancel') cancelExport(); if (e.target.id === 'exSave') saveVideo(); if (e.target.id === 'exPost') { closeModal(); show('post'); }
});
let fastCancel = false;
async function runExport() {
  ac();
  if (await FASTX.supported()) {
    try { if (await runFastExport()) return; } catch (e) { console.warn('fast export failed', e); if (e && e.message === 'cancelled') { E.exporting = false; setRes(); renderAll(); closeModal(); toast('Export cancelled'); return; } toast('Using standard export on this device'); }
  }
  return runRealtimeExport();
}
async function runFastExport() {
  try { const fs = new Set(P.layers.filter(l => l.kind === 'text').map(l => l.font)); await Promise.all([...fs, 'Space Mono'].map(f => document.fonts.load(`${fontW(f) || '400'} 40px "${f}"`))); } catch (e) { }
  await ensureMusic(); pause();
  fastCancel = false; E.exporting = true; const keepSel = E.sel; E.sel = null; setRes(exQ);
  modal(`<h2>Exporting…</h2><div class="bar"><i id="exBar"></i></div><p class="hint" id="exPct">Getting ready…</p><div class="acts" style="justify-content:flex-end"><button class="btn" id="exCancelFast">Cancel</button></div>`);
  $('#exCancelFast').onclick = () => { fastCancel = true; };
  wake(true);
  try {
    const bitrate = exQ >= 1440 ? 24e6 : exQ >= 1080 ? 14e6 : 7e6;
    const r = await FASTX.run({ q: exQ, fps: SET.fps, bitrate, cancelled: () => fastCancel, onProgress: (p, msg) => { const b = $('#exBar'), t = $('#exPct'); if (b) b.style.width = Math.round(p * 100) + '%'; if (t) t.textContent = msg; } });
    exBlob = r.blob; exMime = 'video/mp4'; E.lastExportInfo = r;
    if (E.lastExport) URL.revokeObjectURL(E.lastExport.url); E.lastExport = { pid: P.id, blob: exBlob, mime: exMime, ext: 'mp4', url: URL.createObjectURL(exBlob) };
    return true;
  } finally {
    wake(false); E.exporting = false; setRes(); E.sel = keepSel; renderAll();
    if (E.lastExport && E.lastExport.blob === exBlob && !fastCancel) { exportUI('done'); if (!$('#post').hidden) POST.render(); }
  }
}
async function runRealtimeExport() {
  const m = pickMime(); ac();
  try { const fs = new Set(P.layers.filter(l => l.kind === 'text').map(l => l.font)); await Promise.all([...fs, 'Space Mono'].map(f => document.fonts.load(`${fontW(f) || '400'} 40px "${f}"`))); } catch (e) { }
  await ensureMusic();
  exportUI('run'); E.exporting = true; const keepSel = E.sel; E.sel = null; setRes(exQ); E.t = 0;
  const first = P.clips[0];
  if (first && SRC[first.srcId].kind === 'video') {
    // warm up the first video so recording starts with sound and picture right away
    const fe = elFor(first), gk = GAINS[elKey(first)]; if (gk) gk.gain.value = 0;
    try { fe.currentTime = first.in; await fe.play(); await new Promise(r => setTimeout(r, 250)); } catch (e) { }
    fe.pause(); fe.currentTime = first.in; await new Promise(r => { fe.addEventListener('seeked', r, { once: true }); setTimeout(r, 1500); });
  }
  syncMedia(0, false); render(0, { exporting: true });
  const vs = cv.captureStream(SET.fps), tracks = [...vs.getVideoTracks()]; if (recDest) tracks.push(...recDest.stream.getAudioTracks());
  let chunks = [], cancelled = false;
  try { rec = new MediaRecorder(new MediaStream(tracks), m ? { mimeType: m, videoBitsPerSecond: exQ >= 1440 ? 24e6 : exQ >= 1080 ? 14e6 : 7e6, audioBitsPerSecond: 192e3 } : {}); }
  catch (err) { E.exporting = false; setRes(); toast('Export is not supported in this browser'); closeModal(); return; }
  exMime = rec.mimeType || m || 'video/webm';
  rec.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
  rec._cancel = () => { cancelled = true; };
  rec.onstop = () => { wake(false); vs.getTracks().forEach(t => t.stop()); E.exporting = false; outG.gain.value = 1; setRes(); E.sel = keepSel; renderAll(); if (cancelled) { closeModal(); toast('Export cancelled'); return; } exBlob = new Blob(chunks, { type: exMime.split(';')[0] }); if (E.lastExport) URL.revokeObjectURL(E.lastExport.url); E.lastExport = { pid: P.id, blob: exBlob, mime: exMime, ext: exMime.includes('mp4') ? 'mp4' : 'webm', url: URL.createObjectURL(exBlob) }; exportUI('done'); if (!$('#post').hidden) POST.render(); };
  outG.gain.value = 0; onExportEnd = () => setTimeout(() => rec && rec.state !== 'inactive' && rec.stop(), 120);
  wake(true); rec.start(500); E.playing = true; last = performance.now(); startMusic(0); setPlayIco();
  const prog = () => { if (!E.exporting) return; const p = Math.min(100, Math.round(E.t / Math.max(.01, total()) * 100)); const b = $('#exBar'), t = $('#exPct'); if (b) b.style.width = p + '%'; if (t) t.textContent = p + '%. Keep this screen open and awake.'; requestAnimationFrame(prog); }; prog();
}
function cancelExport() { if (rec) { rec._cancel(); pause(); if (rec.state !== 'inactive') rec.stop(); } }
async function saveFile(blob, name, msgEl) {
  const msg = t => { if (msgEl) msgEl.textContent = t; else toast(t); };
  if (DL) { try { await DL.save({ filename: name, data: blob }); msg(isIOS && /mp4|webm/.test(name) ? 'Choose Save Video to put it in Photos.' : 'Saved.'); return; } catch (err) { const c = err && err.code; if (c === 'declined') return msg('Not saved. Tap Save to try again.'); if (c === 'rate_limited') return msg('One moment, then tap Save again.'); if (c === 'host_unavailable') return msg("This app can't save files. Open this page in your phone's browser (Chrome, Safari or Samsung Internet) to save."); } }
  const file = new File([blob], name, { type: blob.type });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); msg('Done.'); return; } } catch (err) { if (err && err.name === 'AbortError') return; }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); msg('Saving to Downloads…'); } catch (err) { msg('Saving is blocked here. Open this page in your browser to save.'); }
}
function stamp() { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; }
function saveVideo() { if (!exBlob) return; const ext = exMime.includes('mp4') ? 'mp4' : 'webm'; saveFile(exBlob, `snip-${(P.name || 'video').replace(/[^\w-]+/g, '-').slice(0, 30)}-${stamp()}.${ext}`, $('#saveMsg')); }

/* ---------- start ---------- */
applySettings(); renderHome(); requestAnimationFrame(tick);
document.fonts && document.fonts.ready.then(() => { dirty = true; });
