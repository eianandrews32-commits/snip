/* Snip thumbnail maker: 1280x720 YouTube-style covers */
const TH = (() => {
  const c = $('#tcv'), g = c.getContext('2d'), TW = 1280, THh = 720;
  const GR = [['#ff5a36', '#ffb300'], ['#3a5bd8', '#3ad0ff'], ['#ff4fd8', '#7c4dff'], ['#111111', '#ff2b2b'], ['#14b89c', '#9cff57'], ['#000000', '#3a3a3a'], ['#ffe14d', '#ff8a00'], ['#0b1e5b', '#d6409f']];
  const S = { bg: { type: 'grad', i: 0, img: null, color: '#111111', dark: 0 }, subj: null, items: [], sel: null, boxes: [] };
  const cover = (img, w, h) => { const k = Math.max(TW / w, THh / h); g.drawImage(img, (TW - w * k) / 2, (THh - h * k) / 2, w * k, h * k); };
  function draw() {
    S.boxes = []; g.save(); g.clearRect(0, 0, TW, THh);
    const b = S.bg;
    if (b.type === 'img' && b.img) cover(b.img, b.img.width || b.img.naturalWidth, b.img.height || b.img.naturalHeight);
    else if (b.type === 'color') { g.fillStyle = b.color; g.fillRect(0, 0, TW, THh); }
    else { const gr = g.createLinearGradient(0, 0, TW, THh), p = GR[b.i]; gr.addColorStop(0, p[0]); gr.addColorStop(1, p[1]); g.fillStyle = gr; g.fillRect(0, 0, TW, THh); g.globalAlpha = .12; for (let i = 0; i < 14; i++) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(TW / 2, THh / 2); g.arc(TW / 2, THh / 2, TW, i * Math.PI / 7, i * Math.PI / 7 + Math.PI / 14); g.fill(); } g.globalAlpha = 1; }
    if (b.dark) { g.fillStyle = `rgba(0,0,0,${b.dark})`; g.fillRect(0, 0, TW, THh); }
    const s = S.subj;
    if (s && s.out) { const w = s.out.width * s.s, h = s.out.height * s.s, x = TW / 2 + s.x * TW - w / 2, y = THh / 2 + s.y * THh - h / 2; g.save(); g.shadowColor = '#000a'; g.shadowBlur = 30; g.drawImage(s.outline ? s.out : (s.cutP || s.out), x, y, w, h); g.restore(); S.boxes.push({ k: 'subj', x, y, w, h }); }
    S.items.forEach((it, i) => {
      g.save(); g.translate(TW / 2 + it.x * TW, THh / 2 + it.y * THh); g.rotate((it.rot || 0) * Math.PI / 180);
      if (it.type === 'text') {
        g.font = `${fontW(it.font)} ${it.size}px "${it.font}", Outfit, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        const lines = (it.up ? it.text.toUpperCase() : it.text).split('\n'), lh = it.size * 1.05, w = Math.max(...lines.map(l => g.measureText(l).width));
        lines.forEach((l, k) => { const y = (k - (lines.length - 1) / 2) * lh; g.lineJoin = 'round'; if (it.sw) { g.lineWidth = it.sw; g.strokeStyle = it.stroke; g.strokeText(l, 0, y); } g.shadowColor = '#0009'; g.shadowBlur = 18; g.fillStyle = it.color; g.fillText(l, 0, y); g.shadowColor = 'transparent'; });
        S.boxes.push({ k: i, x: TW / 2 + it.x * TW - w / 2, y: THh / 2 + it.y * THh - lh * lines.length / 2, w, h: lh * lines.length });
      } else {
        const r = 90 * it.s;
        if (it.type === 'emoji') { g.font = `${r * 1.6}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.v, 0, r * .08); }
        else { g.fillStyle = it.color; g.strokeStyle = it.color; g.lineJoin = 'round'; g.lineCap = 'round';
          if (it.v === 'arrow') { g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.moveTo(-r, -r * .18); g.lineTo(r * .2, -r * .18); g.lineTo(r * .2, -r * .5); g.lineTo(r, 0); g.lineTo(r * .2, r * .5); g.lineTo(r * .2, r * .18); g.lineTo(-r, r * .18); g.closePath(); g.stroke(); g.fill(); }
          else if (it.v === 'ring') { g.lineWidth = r * .14; g.beginPath(); g.ellipse(0, 0, r, r * .8, 0, 0, 7); g.stroke(); }
          else if (it.v === 'burst') { g.beginPath(); for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, rr = k % 2 ? r * .7 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.fill(); }
          else { shapePath(g, it.v, 0, 0, r, 1, 1); g.fill(); } }
        S.boxes.push({ k: i, x: TW / 2 + it.x * TW - r, y: THh / 2 + it.y * THh - r, w: r * 2, h: r * 2 });
      }
      g.restore();
    });
    const sb = S.boxes.find(x => x.k === S.sel);
    if (sb) { g.save(); g.setLineDash([14, 10]); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(sb.x - 8, sb.y - 8, sb.w + 16, sb.h + 16); g.restore(); }
    g.restore();
  }
  async function cutout(img) {
    const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const cut = mk(w, h), cg = cut.getContext('2d', { willReadFrequently: true }); cg.drawImage(img, 0, 0, w, h);
    let ok = false;
    try { await SEG.load(); SEG.cur = 'th'; delete SEG.masks.th; await SEG.m.send({ image: cut }); const m = SEG.masks.th; if (m) { const d = m.getContext('2d').getImageData(0, 0, m.width, m.height).data; let on = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 128) on++; if (on / (d.length / 16) > .02) { cg.globalCompositeOperation = 'destination-in'; cg.drawImage(m, 0, 0, w, h); cg.globalCompositeOperation = 'source-over'; ok = true; } } } catch (e) { }
    if (!ok) { delete BGC.th; colorKey({ id: 'th', rbg: { tol: .5 } }, cg, w, h, null); toast(SEG.st === 'error' ? 'AI cut-out unavailable here: removed the background by colour.' : 'No person found: removed the background by colour.'); }
    return cut;
  }
  function outline(s) {
    const p = s.ow + 4, cut = s.cut, o = mk(cut.width + p * 2, cut.height + p * 2), og = o.getContext('2d');
    for (let a = 0; a < 360; a += 20) og.drawImage(cut, p + Math.cos(a * Math.PI / 180) * s.ow, p + Math.sin(a * Math.PI / 180) * s.ow);
    og.globalCompositeOperation = 'source-in'; og.fillStyle = s.oc; og.fillRect(0, 0, o.width, o.height);
    og.globalCompositeOperation = 'source-over'; og.drawImage(cut, p, p); s.out = o;
    if (!s.outline) { const n = mk(o.width, o.height); n.getContext('2d').drawImage(cut, p, p); s.cutP = n; }
  }
  const pick = (accept, fn) => { const i = $('#anyFile'); i.accept = accept; i.value = ''; i.onchange = () => { const f = i.files[0]; if (f) fn(f); }; i.click(); };
  const loadImg = f => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = URL.createObjectURL(f); });
  const selItem = () => typeof S.sel === 'number' ? S.items[S.sel] : null;
  function panel() {
    const it = selItem(), s = S.subj;
    let h = `<h3>Background</h3><div class="tiles">${GR.map((p, i) => `<button class="tile ${S.bg.type === 'grad' && S.bg.i === i ? 'on' : ''}" data-bg="${i}"><div style="background:linear-gradient(135deg,${p[0]},${p[1]})"></div></button>`).join('')}</div>
    <div class="acts"><button class="btn sm" data-a="bgImg">Upload image</button>${P ? '<button class="btn sm" data-a="bgFrame">Use video frame</button>' : ''}</div>
    <div class="ctl"><label>Darken<output>${Math.round(S.bg.dark * 100)}%</output></label><input type="range" min="0" max=".8" step=".02" value="${S.bg.dark}" data-r="dark"></div>
    <hr><h3>Cut-out subject</h3>${s ? `<div class="acts"><button class="btn sm" data-a="subj">Replace photo</button><button class="btn sm" data-a="subjDel" style="color:var(--acc)">Remove</button></div>
      <div class="ctl"><label>Size<output>${Math.round(s.s * 100)}%</output></label><input type="range" min=".2" max="2.5" step=".02" value="${s.s}" data-r="ss"></div>
      <button class="tg ${s.outline ? 'on' : ''}" data-a="outline"><span>Outline</span><i></i></button>${s.outline ? `<div class="sw">${['#ffffff', '#111111', '#ffe14d', '#ff2b2b', '#3ad0ff', '#9cff57'].map(cl => `<button class="${s.oc === cl ? 'on' : ''}" style="background:${cl}" data-oc="${cl}" aria-label="Outline ${cl}"></button>`).join('')}</div><div class="ctl"><label>Outline width<output>${s.ow}</output></label><input type="range" min="2" max="30" step="1" value="${s.ow}" data-r="ow"></div>` : ''}`
      : `<p class="hint">Add a photo of yourself. Snip cuts you out automatically, YouTube-style.</p><button class="big" data-a="subj">Add photo to cut out</button>`}
    <hr><h3>Text & stickers</h3><div class="acts"><button class="btn pri sm" data-a="addText">+ Big text</button>${['😱', '🔥', '😂', '💯', '❗', '👀'].map(e => `<button class="btn sm" data-em="${e}">${e}</button>`).join('')}<button class="btn sm" data-sh="arrow">Arrow</button><button class="btn sm" data-sh="ring">Circle</button><button class="btn sm" data-sh="burst">Burst</button></div>`;
    if (it) {
      h += `<hr><h3>Selected ${it.type === 'text' ? 'text' : 'sticker'}</h3>`;
      if (it.type === 'text') h += `<textarea data-tx rows="2">${esc(it.text)}</textarea><label class="hint" style="margin-top:8px">Font</label><div class="fonts">${FONTS.slice(0, 18).map(([n, w]) => `<button class="${it.font === n ? 'on' : ''}" style="font:${w} 15px '${n}'" data-font="${n}">${n}</button>`).join('')}</div>
        <div class="ctl"><label>Size<output>${it.size}</output></label><input type="range" min="30" max="260" step="2" value="${it.size}" data-r="size"></div><label class="hint">Colour</label><div class="sw">${COLORS.map(cl => `<button class="${it.color === cl ? 'on' : ''}" style="background:${cl}" data-col="${cl}" aria-label="${cl}"></button>`).join('')}</div>
        <div class="ctl"><label>Outline<output>${it.sw}</output></label><input type="range" min="0" max="40" step="1" value="${it.sw}" data-r="sw"></div><div class="sw">${['#000000', '#ffffff', '#ff2b2b', '#3a5bd8'].map(cl => `<button class="${it.stroke === cl ? 'on' : ''}" style="background:${cl}" data-stc="${cl}" aria-label="Outline ${cl}"></button>`).join('')}</div>`;
      else h += `<div class="ctl"><label>Size<output>${Math.round(it.s * 100)}%</output></label><input type="range" min=".3" max="4" step=".05" value="${it.s}" data-r="s"></div>${it.type === 'shape' ? `<div class="sw">${COLORS.map(cl => `<button class="${it.color === cl ? 'on' : ''}" style="background:${cl}" data-col="${cl}" aria-label="${cl}"></button>`).join('')}</div>` : ''}`;
      h += `<div class="ctl"><label>Rotation<output>${it.rot || 0}°</output></label><input type="range" min="-45" max="45" step="1" value="${it.rot || 0}" data-r="rot"></div><button class="btn sm" data-a="del" style="color:var(--acc)">Delete</button>`;
    }
    h += `<p class="note">Drag things on the thumbnail to move them. Saves as a 1280×720 PNG, the size YouTube recommends.</p>`;
    $('#thPane').innerHTML = h; draw();
  }
  $('#thPane').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, it = selItem();
    if (d.bg != null) { S.bg.type = 'grad'; S.bg.i = +d.bg; }
    if (d.em) { S.items.push({ type: 'emoji', v: d.em, x: .3, y: -.2, s: 1, rot: 0 }); S.sel = S.items.length - 1; }
    if (d.sh) { S.items.push({ type: 'shape', v: d.sh, x: .2, y: .1, s: 1, color: '#ff2b2b', rot: d.sh === 'arrow' ? 20 : 0 }); S.sel = S.items.length - 1; }
    if (d.font && it) { it.font = d.font; document.fonts.load(`${fontW(d.font) || '400'} 60px "${d.font}"`).then(draw).catch(() => { }); }
    if (d.col && it) it.color = d.col;
    if (d.stc && it) it.stroke = d.stc;
    if (d.oc && S.subj) { S.subj.oc = d.oc; outline(S.subj); }
    switch (d.a) {
      case 'bgImg': return pick('image/*', async f => { const im = await loadImg(f); if (im) { S.bg = { ...S.bg, type: 'img', img: im }; panel(); } });
      case 'bgFrame': { const fr = mk(cv.width, cv.height); fr.getContext('2d').drawImage(cv, 0, 0); S.bg = { ...S.bg, type: 'img', img: fr }; break; }
      case 'subj': return pick('image/*', async f => { const im = await loadImg(f); if (!im) return; toast('Cutting out…'); const cut = await cutout(im); const k = Math.min(1, 640 / cut.height); S.subj = { cut, x: -.22, y: .05, s: k, outline: true, oc: '#ffffff', ow: 12 }; outline(S.subj); S.sel = 'subj'; panel(); });
      case 'subjDel': S.subj = null; break;
      case 'outline': S.subj.outline = !S.subj.outline; outline(S.subj); break;
      case 'addText': S.items.push({ type: 'text', text: 'YOU WON\'T\nBELIEVE THIS', font: 'Anton', size: 120, color: '#ffe14d', stroke: '#000000', sw: 18, x: .22, y: -.05, rot: -3, up: true }); S.sel = S.items.length - 1; document.fonts.load('120px Anton').then(draw).catch(() => { }); break;
      case 'del': if (it) { S.items.splice(S.sel, 1); S.sel = null; } else if (S.sel === 'subj') S.subj = null; break;
    }
    panel();
  });
  $('#thPane').addEventListener('input', e => {
    const i = e.target, it = selItem();
    if (i.dataset.tx != null && it) { it.text = i.value; draw(); return; }
    const r = i.dataset.r; if (!r) return; const v = +i.value;
    if (r === 'dark') S.bg.dark = v; else if (r === 'ss') S.subj.s = v; else if (r === 'ow') { S.subj.ow = v; outline(S.subj); } else if (it) it[r] = v;
    const o = i.closest('.ctl').querySelector('output'); if (o) o.textContent = r === 'dark' || r === 'ss' || r === 's' ? Math.round(v * 100) + '%' : r === 'rot' ? v + '°' : v;
    draw();
  });
  let dr = null;
  const pt = e => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * TW / r.width, y: (e.clientY - r.top) * THh / r.height }; };
  c.addEventListener('pointerdown', e => {
    const p = pt(e), hit = [...S.boxes].reverse().find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (!hit) { if (S.sel != null) { S.sel = null; panel(); } return; }
    const o = hit.k === 'subj' ? S.subj : S.items[hit.k]; if (S.sel !== hit.k) { S.sel = hit.k; panel(); }
    dr = { o, p, x: o.x, y: o.y }; c.setPointerCapture(e.pointerId);
  });
  c.addEventListener('pointermove', e => { if (!dr) return; const p = pt(e); dr.o.x = dr.x + (p.x - dr.p.x) / TW; dr.o.y = dr.y + (p.y - dr.p.y) / THh; draw(); });
  c.addEventListener('pointerup', () => { dr = null; });
  $('#thExport').onclick = () => { const keep = S.sel; S.sel = null; draw(); c.toBlob(b => { S.sel = keep; draw(); if (b) saveFile(b, `thumbnail-${stamp()}.png`); }, 'image/png'); };
  $('#thumb').addEventListener('click', e => { if (e.target.closest('[data-go="home"]')) { if (window.thumbReturn === 'post') { window.thumbReturn = null; const keep = S.sel; S.sel = null; draw(); c.toBlob(b => { S.sel = keep; if (b) POST.setThumb(b); }, 'image/png'); show('post'); } else show('home'); } });
  return { open() { if (!S.items.length && !S.subj) { S.items.push({ type: 'text', text: 'MY BEST\nVIDEO EVER', font: 'Anton', size: 130, color: '#ffffff', stroke: '#000000', sw: 18, x: .2, y: 0, rot: -3, up: true }); document.fonts.load('130px Anton').then(draw).catch(() => { }); } panel(); } };
})();
window.TH = TH;
