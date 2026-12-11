/* Snip fast export: decodes clips directly (no real-time playback), renders every frame, and writes a proper MP4
   (correct length in every gallery app) with Mediabunny + WebCodecs. Falls back to the old recorder if unsupported. */
const FASTX = (() => {
  const MB_URL = 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.0/dist/bundles/mediabunny.min.mjs';
  let MB = null;
  const load = async () => MB || (MB = await import(MB_URL));
  async function supported() {
    if (!('VideoEncoder' in window) || !('VideoDecoder' in window) || !('AudioEncoder' in window) || !('OfflineAudioContext' in window)) return false;
    try { await load(); return true; } catch (e) { return false; }
  }

  /* ---------- audio: offline mix of clip sound + music, with pitch-preserving speed changes ---------- */
  function wsola(x, speed) {
    // time-stretch one channel by 1/speed without changing pitch (waveform-similarity overlap-add)
    const N = 1024, Hs = 256, tol = 128, outLen = Math.floor(x.length / speed), y = new Float32Array(outLen + N), ws = new Float32Array(outLen + N);
    const w = new Float32Array(N); for (let i = 0; i < N; i++) w[i] = .5 - .5 * Math.cos(2 * Math.PI * i / (N - 1));
    let prev = 0;
    for (let s = 0; s < outLen; s += Hs) {
      const nominal = Math.round(s * speed); let best = nominal;
      if (s > 0) {
        const nat = prev + Hs; let bc = -Infinity;
        for (let d = -tol; d <= tol; d += 8) { const a = nominal + d; if (a < 0 || a + N >= x.length) continue; let c = 0; for (let i = 0; i < N; i += 16) c += x[a + i] * x[nat + i] || 0; if (c > bc) { bc = c; best = a; } }
      }
      if (best + N >= x.length) break;
      for (let i = 0; i < N; i++) { y[s + i] += x[best + i] * w[i]; ws[s + i] += w[i]; }
      prev = best;
    }
    for (let i = 0; i < outLen; i++) if (ws[i] > 1e-3) y[i] /= ws[i];
    return y.subarray(0, outLen);
  }
  function stretchBuffer(ctx, buf, speed) {
    if (Math.abs(speed - 1) < .01) return buf;
    const chans = [...Array(buf.numberOfChannels)].map((_, c) => wsola(buf.getChannelData(c), speed));
    const out = ctx.createBuffer(buf.numberOfChannels, Math.max(1, chans[0].length), buf.sampleRate);
    chans.forEach((d, c) => out.copyToChannel(d, c)); return out;
  }
  async function audioSegment(ctx, inputs, srcId, a, b) {
    // returns an AudioBuffer of the file's sound from a to b seconds (null if it has no sound)
    const s = SRC[srcId]; if (!s || s.kind !== 'video') return null;
    try {
      const track = await inputs[srcId].getPrimaryAudioTrack(); if (!track) return null;
      const sink = new MB.AudioBufferSink(track), parts = [];
      for await (const wb of sink.buffers(a, b)) parts.push(wb);
      if (!parts.length) return null;
      const sr = parts[0].buffer.sampleRate, len = Math.max(1, Math.round((b - a) * sr)), out = ctx.createBuffer(2, len, sr);
      for (const p of parts) {
        const off = Math.round((p.timestamp - a) * sr);
        for (let c = 0; c < 2; c++) {
          const src = p.buffer.getChannelData(Math.min(c, p.buffer.numberOfChannels - 1)), dst = out.getChannelData(c);
          const from = Math.max(0, -off), to = Math.min(src.length, len - off);
          for (let i = from; i < to; i++) dst[off + i] = src[i];
        }
      }
      return out;
    } catch (e) {
      // older path: let the browser decode the whole file
      try { const all = await new AudioContext().decodeAudioData(await s.blob.arrayBuffer()); const sr = all.sampleRate, i0 = Math.floor(a * sr), i1 = Math.min(all.length, Math.ceil(b * sr)), out = ctx.createBuffer(2, Math.max(1, i1 - i0), sr); for (let c = 0; c < 2; c++) out.copyToChannel(all.getChannelData(Math.min(c, all.numberOfChannels - 1)).subarray(i0, i1), c); return out; } catch (e2) { return null; }
    }
  }
  async function mixAudio(inputs, T) {
    const sr = 48000, O = new OfflineAudioContext(2, Math.max(1, Math.ceil(T * sr)), sr);
    const lim = O.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12; lim.connect(O.destination);
    const place = (buf, start, dur, it) => {
      const src = O.createBufferSource(); src.buffer = buf; const g = O.createGain(), v = it.mute ? 0 : (it.vol == null ? 1 : it.vol);
      g.gain.setValueAtTime(it.fadeIn ? 0 : v, start); if (it.fadeIn) g.gain.linearRampToValueAtTime(v, start + Math.min(it.fadeIn, dur));
      if (it.fadeOut) { g.gain.setValueAtTime(v, Math.max(start, start + dur - it.fadeOut)); g.gain.linearRampToValueAtTime(0, start + dur); }
      src.connect(g); g.connect(lim); src.start(start); src.stop(start + dur);
    };
    for (const o of lay()) { const c = o.c; if (c.mute || !c.vol) continue; const seg = await audioSegment(O, inputs, c.srcId, c.in, c.out); if (seg) place(stretchBuffer(O, seg, c.speed), o.start, o.dur, c); }
    for (const l of P.layers) if (l.kind === 'media' && !l.mute && l.vol) { const d = l.end - l.start, seg = await audioSegment(O, inputs, l.srcId, l.in, Math.min((SRC[l.srcId] || {}).dur || 0, l.in + d * l.speed)); if (seg) place(stretchBuffer(O, seg, l.speed), l.start, Math.min(d, seg.duration / l.speed), l); }
    const m = P.music; if (m && m.id) { await ensureMusic(); const b = MUSICBUF[m.id]; if (b) {
      const src = O.createBufferSource(); src.buffer = b; src.loop = m.id !== 'own'; const g = O.createGain(), v = m.vol;
      g.gain.setValueAtTime(m.fadeIn ? 0 : v, 0); if (m.fadeIn) g.gain.linearRampToValueAtTime(v, Math.min(T, m.fadeIn));
      if (m.fadeOut) { g.gain.setValueAtTime(v, Math.max(0, T - m.fadeOut)); g.gain.linearRampToValueAtTime(0, T); }
      src.connect(g); g.connect(lim); let off = m.offset || 0; if (src.loop) off %= b.duration; if (off < b.duration) { src.start(0, off); src.stop(T); } } }
    return O.startRendering();
  }
  function sliceBuffer(buf, t0, t1) {
    const sr = buf.sampleRate, i0 = Math.floor(t0 * sr), i1 = Math.min(buf.length, Math.floor(t1 * sr)); if (i1 <= i0) return null;
    const out = new AudioBuffer({ numberOfChannels: buf.numberOfChannels, length: i1 - i0, sampleRate: sr });
    for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(i0, i1), c);
    return out;
  }

  /* ---------- video ---------- */
  async function run({ q, fps, bitrate, onProgress, cancelled }) {
    await load();
    const T = total(), N = Math.max(1, Math.round(T * fps));
    // open every video file once
    const inputs = {};
    const vids = [...P.clips.map(c => ({ it: c, main: true })), ...P.layers.filter(l => l.kind === 'media').map(l => ({ it: l }))].filter(x => SRC[x.it.srcId] && SRC[x.it.srcId].kind === 'video');
    for (const x of vids) { const id = x.it.srcId; if (!inputs[id]) { if (!SRC[id].blob) throw new Error('missing file'); inputs[id] = new MB.Input({ source: new MB.BlobSource(SRC[id].blob), formats: MB.ALL_FORMATS }); } }
    // one decoder per clip, asked for exactly the frames the export needs
    const L = lay(), feeds = [];
    for (const x of vids) {
      const it = x.it, track = await inputs[it.srcId].getPrimaryVideoTrack(); if (!track) continue;
      const span = x.main ? L.find(o => o.c === it) : { start: it.start, dur: it.end - it.start }; if (!span) continue;
      const f0 = Math.max(0, Math.ceil(span.start * fps - 1e-6)), f1 = Math.min(N, Math.ceil((span.start + span.dur) * fps - 1e-6));
      if (f1 <= f0) continue;
      const sd = SRC[it.srcId].dur, times = []; for (let f = f0; f < f1; f++) times.push(Math.min(sd - .001, Math.max(0, it.in + (f / fps - span.start) * it.speed)));
      const dw = track.displayWidth || SRC[it.srcId].w, dh = track.displayHeight || SRC[it.srcId].h, k = Math.min(1, Math.max(W, H) * 1.05 / Math.max(dw, dh));
      const sink = new MB.CanvasSink(track, { width: Math.max(2, Math.round(dw * k / 2) * 2), height: Math.max(2, Math.round(dh * k / 2) * 2), fit: 'fill', poolSize: 3 });
      feeds.push({ key: elKey(it), it, f0, f1, gen: sink.canvasesAtTimestamps(times), last: null });
    }
    onProgress(.02, 'Mixing sound…');
    const audio = await mixAudio(inputs, T);
    if (cancelled()) throw new Error('cancelled');
    // output file
    const target = new MB.BufferTarget();
    const out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    const vcodec = await MB.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: W, height: H, bitrate });
    if (!vcodec) throw new Error('no video encoder');
    const vsrc = new MB.CanvasSource(cv, { codec: vcodec, bitrate, keyFrameInterval: 2 });
    out.addVideoTrack(vsrc, { frameRate: fps });
    const acodec = audio ? await MB.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 }) : null;
    let asrc = null; if (acodec) { asrc = new MB.AudioBufferSource({ codec: acodec, bitrate: 192000 }); out.addAudioTrack(asrc); }
    await out.start();
    window.__ovr = {}; SEG.hold = true;
    let aDone = 0; const t0 = performance.now();
    try {
      for (let f = 0; f < N; f++) {
        if (cancelled()) { await out.cancel(); throw new Error('cancelled'); }
        const t = f / fps; E.t = t;
        for (const fd of feeds) if (f >= fd.f0 && f < fd.f1) { const r = await fd.gen.next(); if (!r.done && r.value) fd.last = r.value.canvas; if (fd.last) window.__ovr[fd.key] = fd.last; }
        // AI cut-out: wait for this exact frame's mask
        for (const fd of feeds) if (f >= fd.f0 && f < fd.f1 && fd.it.rbg && fd.it.rbg.on && fd.it.rbg.mode !== 'color' && fd.last && SEG.st === 'ready') await SEG.now(fd.it.id, fd.last);
        render(t, { exporting: true }); drawWatermark();
        await vsrc.add(t, 1 / fps);
        // feed sound in step with the picture
        if (asrc && (t + 1 >= aDone || f === N - 1)) { const end = f === N - 1 ? T : Math.min(T, aDone + 1); const ch = sliceBuffer(audio, aDone, end); if (ch) await asrc.add(ch); aDone = end; }
        if (f % 5 === 0) { const sp = (t / ((performance.now() - t0) / 1000)) || 0; onProgress(.05 + .9 * f / N, `${Math.round(f / N * 100)}% · ${sp.toFixed(1)}× faster than real time`); }
      }
      if (asrc && aDone < T) { const ch = sliceBuffer(audio, aDone, T); if (ch) await asrc.add(ch); }
      onProgress(.97, 'Finishing file…');
      await out.finalize();
    } finally { window.__ovr = null; SEG.hold = false; for (const fd of feeds) try { fd.gen.return(); } catch (e) { } for (const k in inputs) try { inputs[k].dispose && inputs[k].dispose(); } catch (e) { } }
    return { blob: new Blob([target.buffer], { type: 'video/mp4' }), secs: (performance.now() - t0) / 1000, codec: vcodec, acodec };
  }
  return { supported, run, load };
})();
