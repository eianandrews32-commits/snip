/* Snip music library: 1,000+ tracks generated in the browser. Free to use anywhere. */
const MUSIC = (() => {
  const rng = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
  const PM = [[1,5,6,4],[1,6,4,5],[6,4,1,5],[1,4,6,5],[4,5,3,6],[1,3,4,4],[1,4,1,5],[2,5,1,6]];
  const Pm = [[1,6,3,7],[1,4,5,1],[1,7,6,7],[6,7,1,1],[1,6,4,5],[1,3,7,6],[1,4,6,5],[1,1,6,7]];
  // k kick, s snare, h hat, c clap, p perc  (16 steps per bar)
  const G = [
    {id:'lofi',n:'Lo-fi',bpm:[70,90],m:0,k:'x.....x...x.....',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',pad:'piano',lead:'bell',bass:'sub',sw:.14,crackle:1,sev:1,moods:['chill','study','calm']},
    {id:'pop',n:'Pop',bpm:[110,124],m:0,k:'x...x...x...x...',s:'....x.......x...',h:'..x...x...x...x.',c:'....x.......x...',pad:'pad',lead:'pluck',bass:'bass',moods:['happy','upbeat','fun']},
    {id:'hiphop',n:'Hip-hop',bpm:[85,96],m:1,k:'x......xx.x.....',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',pad:'piano',lead:'pluck',bass:'bass',sw:.1,moods:['cool','urban','confident']},
    {id:'trap',n:'Trap',bpm:[136,150],m:1,k:'x......x..x.....',s:'........x.......',h:'xxxxxxxxxxx.xxxx',pad:'pad',lead:'bell',bass:'808',half:1,moods:['hype','hard','dark']},
    {id:'drill',n:'Drill',bpm:[140,146],m:1,k:'x.....x...x..x..',s:'...x.......x....',h:'x..x..x.x..x..x.',pad:'pad',lead:'bell',bass:'808',slide:1,half:1,moods:['dark','hard','street']},
    {id:'phonk',n:'Phonk',bpm:[125,140],m:1,k:'x..x..x...x.x...',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',p:'..x...x...x...x.',pad:'pad',lead:'cowbell',bass:'808',moods:['drift','hype','dark']},
    {id:'house',n:'House',bpm:[120,126],m:0,k:'x...x...x...x...',s:'....x.......x...',h:'..x...x...x...x.',c:'....x.......x...',pad:'pad',lead:'pluck',bass:'bass',pump:1,sev:1,moods:['dance','party','summer']},
    {id:'edm',n:'EDM',bpm:[126,130],m:1,k:'x...x...x...x...',s:'....x.......x...',h:'..x...x...x...x.',c:'....x.......x...',pad:'saw',lead:'saw',bass:'bass',pump:1,moods:['epic','party','energy']},
    {id:'synth',n:'Synthwave',bpm:[96,112],m:1,k:'x...x...x...x...',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',pad:'saw',lead:'square',bass:'bass',arp:1,moods:['retro','night','drive']},
    {id:'chip',n:'Chiptune',bpm:[140,165],m:0,k:'x...x...x...x...',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',pad:'chip',lead:'chip',bass:'chip',arp:1,moods:['game','fun','retro']},
    {id:'cine',n:'Cinematic',bpm:[64,80],m:1,k:'x.......x.......',s:'................',h:'................',pad:'saw',lead:'pad',bass:'sub',boom:1,moods:['epic','trailer','dramatic']},
    {id:'ambient',n:'Ambient',bpm:[60,75],m:0,k:'................',s:'................',h:'................',pad:'pad',lead:'bell',bass:'sub',sev:1,moods:['calm','dreamy','relax']},
    {id:'funk',n:'Funk',bpm:[104,116],m:1,k:'x..x..x...x..x..',s:'....x.......x...',h:'xxxxxxxxxxxxxxxx',pad:'pluck',lead:'square',bass:'slap',sw:.05,sev:1,moods:['groovy','fun','cool']},
    {id:'reggaeton',n:'Reggaeton',bpm:[88,98],m:1,k:'x...x...x...x...',s:'...x..x....x..x.',h:'x.x.x.x.x.x.x.x.',pad:'pluck',lead:'pluck',bass:'808',moods:['dance','summer','latin']},
    {id:'afro',n:'Afrobeats',bpm:[100,112],m:0,k:'x..x..x...x.....',s:'....x.......x...',h:'x.xx.xx.x.xx.xx.',p:'..x..x....x..x..',pad:'pluck',lead:'bell',bass:'bass',moods:['summer','dance','happy']},
    {id:'kpop',n:'K-pop',bpm:[118,132],m:0,k:'x...x...x..xx...',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',c:'....x.......x..x',pad:'saw',lead:'pluck',bass:'bass',sev:1,moods:['bright','dance','cute']},
    {id:'jazz',n:'Jazz-hop',bpm:[84,96],m:0,k:'x.....x.x.......',s:'....x.......x...',h:'x..x..x.x..x..x.',pad:'piano',lead:'bell',bass:'bass',sw:.16,sev:1,crackle:1,moods:['chill','cafe','smooth']},
    {id:'rock',n:'Rock',bpm:[120,150],m:1,k:'x.....x.x.......',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',pad:'guitar',lead:'guitar',bass:'bass',moods:['energy','sport','loud']},
    {id:'kids',n:'Kids',bpm:[112,128],m:0,k:'x.......x.......',s:'....x.......x...',h:'..x...x...x...x.',c:'....x.......x...',pad:'bell',lead:'bell',bass:'bass',moods:['cute','happy','fun']},
    {id:'horror',n:'Horror',bpm:[60,76],m:1,k:'x...............',s:'................',h:'................',pad:'drone',lead:'bell',bass:'sub',dis:1,moods:['scary','dark','tense']},
    {id:'sad',n:'Sad piano',bpm:[66,82],m:1,k:'................',s:'................',h:'................',pad:'piano',lead:'piano',bass:'sub',moods:['sad','emotional','calm']},
    {id:'dub',n:'Dubstep',bpm:[140,150],m:1,k:'x.........x.....',s:'........x.......',h:'x.x.x.x.x.x.x.x.',pad:'pad',lead:'square',bass:'wobble',half:1,moods:['hard','hype','bass']},
    {id:'upbeat',n:'Upbeat vlog',bpm:[108,122],m:0,k:'x...x...x...x...',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',c:'....x.......x...',pad:'pluck',lead:'pluck',bass:'bass',arp:1,moods:['vlog','happy','inspiring']},
    {id:'worship',n:'Worship',bpm:[66,80],m:0,k:'x.......x.......',s:'................',h:'..x...x...x...x.',pad:'pad',lead:'bell',bass:'sub',sev:1,bible:1,moods:['worship','peaceful','praise','prayer']},
    {id:'gospel',n:'Gospel',bpm:[88,108],m:0,k:'x.....x...x.....',s:'....x.......x...',h:'x.x.x.x.x.x.x.x.',c:'....x.......x...',pad:'piano',lead:'piano',bass:'bass',sw:.12,sev:1,bible:1,moods:['gospel','joyful','praise','church']}
  ];
  // Public-domain hymn & spiritual melodies (note:beats). k = key root, m = beats per bar, pu = pickup beats
  const HYMNS = [
    {n:'Amazing Grace',bpm:76,k:7,m:3,pu:1,mel:'D4:1 G4:2 B4:.5 G4:.5 B4:2 A4:1 G4:2 E4:1 D4:2 D4:1 G4:2 B4:.5 G4:.5 B4:2 A4:1 D5:3 D5:2 B4:1 D5:2 B4:.5 G4:.5 B4:2 A4:1 G4:2 E4:1 D4:2 D4:1 G4:2 B4:.5 G4:.5 B4:2 A4:1 G4:3'},
    {n:'Joyful, Joyful (Ode to Joy)',bpm:100,k:2,m:4,pu:0,mel:'F#4:1 F#4:1 G4:1 A4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 D4:1 E4:1 F#4:1 F#4:1.5 E4:.5 E4:2 F#4:1 F#4:1 G4:1 A4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 D4:1 E4:1 F#4:1 E4:1.5 D4:.5 D4:2 E4:1 E4:1 F#4:1 D4:1 E4:1 F#4:.5 G4:.5 F#4:1 D4:1 E4:1 F#4:.5 G4:.5 F#4:1 E4:1 D4:1 E4:1 A3:2 F#4:1 F#4:1 G4:1 A4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 D4:1 E4:1 F#4:1 E4:1.5 D4:.5 D4:2'},
    {n:'Silent Night',bpm:150,k:0,m:6,pu:0,mel:'G4:3 A4:1 G4:2 E4:6 G4:3 A4:1 G4:2 E4:6 D5:4 D5:2 B4:6 C5:4 C5:2 G4:6 A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6 A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6 D5:4 D5:2 F5:3 D5:1 B4:2 C5:6 E5:6 C5:2 G4:2 E4:2 G4:3 F4:1 D4:2 C4:12'},
    {n:'Joy to the World',bpm:100,k:2,m:4,pu:0,mel:'D5:2 C#5:1.5 B4:.5 A4:3 G4:1 F#4:2 E4:2 D4:3 A4:1 B4:3 B4:1 C#5:3 C#5:1 D5:7 D5:1 D5:1 C#5:1 B4:1 A4:1 A4:1.5 G4:.5 F#4:1 D5:1 D5:1 C#5:1 B4:1 A4:1 A4:1.5 G4:.5 F#4:1 F#4:1 F#4:1 F#4:1 F#4:1 F#4:.5 G4:.5 A4:3 G4:.5 F#4:.5 E4:1 E4:1 E4:1 E4:.5 F#4:.5 G4:3 F#4:.5 E4:.5 D4:1 D5:2 B4:1 A4:1.5 G4:.5 F#4:1 G4:1 F#4:2 E4:2 D4:4'},
    {n:'Jesus Loves Me',bpm:96,k:0,m:4,pu:0,mel:'G4:1 E4:1 E4:1 D4:1 E4:1 G4:1 G4:2 A4:1 A4:1 C5:1 A4:1 A4:1 G4:1 G4:2 G4:1 E4:1 E4:1 D4:1 E4:1 G4:1 G4:2 A4:1 A4:1 G4:1 C4:1 E4:1 D4:1 C4:2 G4:2 E4:1 G4:1 A4:1 C5:3 G4:2 E4:1 C4:1 E4:1 D4:3 G4:2 E4:1 G4:1 A4:1 C5:2 A4:1 G4:1 C4:1 E4:1.5 D4:.5 C4:4'},
    {n:'O Come, All Ye Faithful',bpm:92,k:7,m:4,pu:1,mel:'G4:1 G4:2 D4:1 G4:1 A4:2 D4:2 B4:1 A4:1 B4:1 C5:1 B4:2 A4:1 G4:1 G4:2 F#4:1 E4:1 F#4:1 G4:1 A4:1 B4:1 F#4:2 E4:1.5 D4:.5 D4:4 D5:2 C5:1 B4:1 C5:2 B4:2 A4:1 B4:1 G4:1 A4:1 F#4:1.5 E4:.5 D4:2 G4:1 G4:1 F#4:1 G4:1 A4:1 G4:2 D4:1 B4:1 B4:1 A4:1 B4:1 C5:1 B4:2 A4:1 B4:1 C5:1 B4:1 A4:1 G4:1 F#4:2 G4:1 C5:1 B4:2 A4:1.5 G4:.5 G4:4'},
    {n:'When the Saints Go Marching In',bpm:112,k:0,m:4,pu:3,mel:'C4:1 E4:1 F4:1 G4:5 C4:1 E4:1 F4:1 G4:5 C4:1 E4:1 F4:1 G4:2 E4:2 C4:2 E4:2 D4:5 E4:1 E4:1 D4:1 C4:3 C4:1 E4:2 G4:2 G4:1 F4:4 E4:1 F4:1 G4:2 E4:2 C4:2 D4:2 C4:4'},
    {n:'Michael, Row the Boat Ashore',bpm:100,k:0,m:4,pu:0,mel:'C4:1 E4:1 G4:3 E4:1 G4:1 A4:1 G4:4 E4:1 G4:1 A4:6 G4:4 E4:1 G4:1 G4:3 E4:1 F4:1 E4:1 D4:4 C4:1 D4:1 E4:3 D4:1 C4:4'}
  ];
  const ARR = [['Piano','piano'],['Worship','worship'],['Strings','strings']];
  const A = ['Neon','Golden','Midnight','Velvet','Electric','Lazy','Sunny','Crystal','Silver','Cosmic','Paper','Lucky','Wild','Quiet','Broken','Sugar','Urban','Ocean','Faded','Bright','Secret','Frozen','Violet','Retro','Summer','Winter','Rainy','Lost','Happy','Dark','Soft','Hyper','Tiny','Royal','Glass','Cherry','Mint','Lemon','Night','Morning','Sky','Pixel','Turbo','Rose','Jade','Amber','Echo','Solar','Lunar','Honey'];
  const B = ['Drive','Dreams','Lights','Rain','City','Heart','Garden','Runner','Groove','Waves','Sunset','Memories','Skyline','Bounce','Ride','Story','Fever','Motion','Signal','Hour','Avenue','Cloud','Steps','Party','Tape','Vibes','Paradise','Chase','Coffee','Highway','Mirror','Rocket','Diary','Glow','Season','Moon','Breeze','Club','Hustle','Echoes','Kingdom','Arcade','Bloom','Orbit','Shadows','Fire','Sparks','Voyage','Pulse','Flow'];
  const A2 = ['Amazing','Holy','Living','Morning','Still','Everlasting','Faithful','Glorious','Gentle','Mighty','Quiet','Shining','Eternal','Golden','Blessed','Abundant','Risen','Peaceful','Sweet','Endless'];
  const B2 = ['Grace','Shepherd','Waters','Psalm','Mercy','Light','Zion','Jordan','Eden','Selah','Hallelujah','Hosanna','Promise','Refuge','Covenant','Glory','Harvest','Pasture','Dawn','Kingdom','Praise','Rest','Hope','Galilee','Bethlehem','Canaan','Sabbath','Manna','Psalm 23','Cornerstone'];
  const PER = 55, LIB = [], seen = new Set();
  const pn = n => { const m = /^([A-G])(#|b)?(\d)$/.exec(n); return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
  HYMNS.forEach((h, hi) => { h.notes = h.mel.split(' ').map(x => { const [n, d] = x.split(':'); return { p: pn(n), d: +d }; }); h.beats = h.notes.reduce((a, x) => a + x.d, 0); h.beats += (h.m - (h.beats % h.m)) % h.m;
    ARR.forEach(([an, ak], ai) => LIB.push({ id: 'hymns-' + hi + '-' + ai, g: 'hymns', gn: 'Hymns', name: h.n + ' (' + an + ')', bpm: h.bpm, mood: ['hymn', 'worship', 'church'][ai], seed: 90000 + hi * 10 + ai, hymn: hi, arr: ak, beats: h.beats, len: Math.round(h.beats * 60 / h.bpm) })); });
  G.forEach((g, gi) => {
    for (let i = 0; i < PER; i++) {
      const r = rng(gi * 7919 + i * 104729 + 17);
      r(); r();
      const bpm = Math.round(g.bpm[0] + r() * (g.bpm[1] - g.bpm[0]));
      let name = g.bible ? A2[Math.floor(r() * A2.length)] + ' ' + B2[Math.floor(r() * B2.length)] : A[Math.floor(r() * A.length)] + ' ' + B[Math.floor(r() * B.length)];
      if (seen.has(name)) name += ' ' + ['II', 'Remix', 'Reprise', 'Edit', 'Nights'][i % 5];
      seen.add(name);
      const mood = g.moods[Math.floor(r() * g.moods.length)];
      LIB.push({ id: g.id + '-' + i, g: g.id, gn: g.n, name, bpm, mood, seed: gi * 1000 + i, len: Math.round(8 * 240 / bpm) });
    }
  });

  const cache = new Map();
  async function render(t) {
    if (cache.has(t.id)) return cache.get(t.id);
    const g = G.find(x => x.id === t.g) || {}, r = rng(t.seed * 31 + 7);
    const sr = 44100, bar = 240 / t.bpm, bars = 8, loopLen = t.hymn != null ? t.beats * 60 / t.bpm : bar * bars, len = loopLen + 2;
    const O = new OfflineAudioContext(2, Math.ceil(sr * len), sr);
    const comp = O.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    const mg = O.createGain(); mg.gain.value = .9; comp.connect(mg); mg.connect(O.destination);
    const padBus = O.createGain(); padBus.connect(comp);
    const mf = m => 440 * Math.pow(2, (m - 69) / 12);
    const nb = O.createBuffer(1, sr, sr), nd = nb.getChannelData(0); for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
    const dist = O.createWaveShaper(); { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * 4); } dist.curve = c; } dist.connect(comp);
    const env = (gn, at, a, d, v, sus) => { gn.gain.setValueAtTime(0, at); gn.gain.linearRampToValueAtTime(v, at + a); if (sus) { gn.gain.setValueAtTime(v, at + a + sus); } gn.gain.exponentialRampToValueAtTime(.0001, at + a + (sus || 0) + d); };
    const osc = (at, f, d, type, v, cut, dest, a = .005, sus = 0, det = 0) => {
      const o = O.createOscillator(), gn = O.createGain(), fl = O.createBiquadFilter();
      o.type = type; o.frequency.value = f; o.detune.value = det; fl.type = 'lowpass'; fl.frequency.value = cut;
      o.connect(fl); fl.connect(gn); gn.connect(dest || comp); env(gn, at, a, d, v, sus); o.start(at); o.stop(at + a + sus + d + .05); return { o, fl, gn };
    };
    const noise = (at, d, v, hp, lp) => { const s = O.createBufferSource(), f = O.createBiquadFilter(), gn = O.createGain(); s.buffer = nb; f.type = 'highpass'; f.frequency.value = hp; let last = f; if (lp) { const l = O.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; f.connect(l); last = l; } s.connect(f); last.connect(gn); gn.connect(comp); env(gn, at, .002, d, v); s.start(at, Math.random() * .5); s.stop(at + d + .05); };
    const inst = (kind, at, f, d, v) => {
      switch (kind) {
        case 'piano': osc(at, f, d * 1.4, 'triangle', v, 2600); osc(at, f * 2, d * .6, 'sine', v * .35, 4000); break;
        case 'bell': osc(at, f * 2, d * 1.6, 'sine', v * .8, 8000); osc(at, f * 5.4, d * .5, 'sine', v * .2, 9000); break;
        case 'pluck': { const n = osc(at, f, d * .5, 'sawtooth', v * .7, 3200); n.fl.frequency.setValueAtTime(4200, at); n.fl.frequency.exponentialRampToValueAtTime(500, at + .25); break; }
        case 'pad': osc(at, f, .6, 'sawtooth', v * .45, 1200, padBus, .25, d * .7, -8); osc(at, f, .6, 'sawtooth', v * .45, 1200, padBus, .25, d * .7, 8); break;
        case 'saw': for (const dt of [-14, 0, 14]) osc(at, f, .4, 'sawtooth', v * .35, 3500, padBus, .02, d * .75, dt); break;
        case 'square': { const n = osc(at, f, d * .7, 'square', v * .45, 2800); break; }
        case 'chip': osc(at, f, d * .8, 'square', v * .4, 9000, comp, .001); break;
        case 'guitar': for (const m of [1, 1.5, 2]) osc(at, f * m, d * .8, 'sawtooth', v * .4, 2400, dist, .005); break;
        case 'cowbell': osc(at, f * 2, .25, 'square', v * .5, 3000); osc(at, f * 2 * 1.48, .25, 'square', v * .35, 3000); break;
        case 'drone': osc(at, f, 1, 'sawtooth', v * .5, 500, padBus, .8, d, -20); osc(at, f * 1.06, 1, 'sawtooth', v * .4, 450, padBus, .8, d, 20); break;
        default: osc(at, f, d, 'triangle', v, 2000);
      }
    };
    const kick = (at, big) => { const o = O.createOscillator(), gn = O.createGain(); o.frequency.setValueAtTime(big ? 110 : 150, at); o.frequency.exponentialRampToValueAtTime(42, at + .14); o.connect(gn); gn.connect(comp); env(gn, at, .003, big ? 1.4 : .32, big ? 1 : .95); o.start(at); o.stop(at + 1.5); if (big) noise(at, .8, .25, 40, 400); };
    if (t.hymn != null) {
      const h = HYMNS[t.hymn], bt = 60 / t.bpm, key = h.k, CH = [[0, 4, 7, .3], [5, 9, 0, .1], [7, 11, 2, .15], [9, 0, 4, 0], [2, 5, 9, -.05]];
      const nBars = Math.ceil(h.beats / h.m), barNotes = Array.from({ length: nBars + 1 }, () => []);
      let pos = h.pu ? h.m - h.pu : 0;
      for (const n of h.notes) { barNotes[Math.floor(pos / h.m)] && barNotes[Math.floor(pos / h.m)].push({ ...n, at: pos }); pos += n.d; }
      const start = h.pu ? -(h.m - h.pu) * bt : 0;
      barNotes.forEach((ns, b) => {
        let best = CH[0], bs = -1;
        for (const c of CH) { let sc2 = c[3]; for (const n of ns) if (c.slice(0, 3).includes(((n.p - key) % 12 + 12) % 12)) sc2 += n.d; if (sc2 > bs) { bs = sc2; best = c; } }
        const t0 = start + b * h.m * bt, bd = h.m * bt; if (t0 + bd <= 0) return;
        const tones = best.slice(0, 3).map(x => 48 + key + x), bass = 36 + key + best[0];
        const at0 = Math.max(0, t0);
        if (t.arr === 'piano') { for (let q = 0; q < h.m; q++) { const tt = t0 + q * bt; if (tt < 0) continue; inst('piano', tt, mf(q === 0 ? bass : tones[(q + 1) % 3] + 12), bt * .9, q === 0 ? .1 : .045); } }
        else if (t.arr === 'worship') { tones.forEach(x => inst('pad', at0, mf(x + 12), bd * .95, .06)); osc(at0, mf(bass), bd * .9, 'sine', .3, 300); if (t0 >= 0) kick(t0, false); for (let q = 1; q < h.m; q += 2) noise(t0 + q * bt, .03, .05, 7500); }
        else { tones.forEach(x => osc(at0, mf(x + 12), .8, 'sawtooth', .05, 1600, padBus, .4, bd * .8, (x % 2 ? -7 : 7))); osc(at0, mf(bass), bd, 'triangle', .22, 500); }
        for (const n of ns) { const tt = start + n.at * bt; if (tt < 0) continue; const d = n.d * bt;
          if (t.arr === 'piano') inst('piano', tt, mf(n.p + 12), d, .11);
          else if (t.arr === 'worship') { inst('bell', tt, mf(n.p), d, .07); osc(tt, mf(n.p + 12), d * .9, 'triangle', .05, 2500, comp, .03, d * .3); }
          else osc(tt, mf(n.p + 12), .25, 'sawtooth', .09, 2200, comp, .08, d * .85, 4); }
      });
    } else {
    const sc = g.m ? MIN : MAJ, root = (g.m ? 45 : 48) + Math.floor(r() * 7);
    const prog = (g.m ? Pm : PM)[Math.floor(r() * 8)];
    const chord = (deg, n) => { const o = []; for (let i = 0; i < n; i++) { const idx = deg - 1 + i * 2; o.push(sc[idx % 7] + 12 * Math.floor(idx / 7)); } return o; };
    const mut = (p, amt) => p.split('').map(c => (r() < amt ? (c === 'x' ? '.' : (r() < .4 ? 'x' : '.')) : c)).join('');
    const K = mut(g.k, .05), S = g.s, H = mut(g.h, .1);
    const st = bar / 16, swing = g.sw || 0;
    // melody motif (2 bars), seeded
    const motif = []; let pos = 4;
    for (let i = 0; i < 32; i++) { if (r() < (g.half ? .35 : .45)) { pos = Math.max(0, Math.min(9, pos + Math.floor(r() * 5) - 2)); motif.push({ i, n: pos, l: r() < .3 ? 2 : 1 }); } }
    for (let b = 0; b < bars; b++) {
      const t0 = b * bar, deg = prog[b % 4], ch = chord(deg, g.sev ? 4 : 3), sectionB = b >= 4;
      const fill = b === bars - 1;
      for (let i = 0; i < 16; i++) {
        const at = t0 + i * st + (i % 2 ? st * swing : 0);
        if (K[i] === 'x' && !(fill && i > 11)) kick(at, g.boom);
        if (S[i] === 'x') { noise(at, .17, .42, 1400); osc(at, 185, .07, 'triangle', .2, 2000); }
        if (g.c && g.c[i] === 'x') { noise(at, .1, .3, 900, 4000); noise(at + .015, .1, .25, 900, 4000); }
        if (H[i] === 'x') noise(at, .035, g.id === 'trap' && i > 11 && sectionB ? .16 : .11, 7500);
        if (g.id === 'trap' && sectionB && i >= 12) noise(at + st / 2, .03, .09, 7500);
        if (g.p && g.p[i] === 'x') osc(at, 520 + (i % 3) * 120, .08, 'sine', .18, 3000);
        if (fill && i >= 12 && g.s.includes('x')) noise(at, .1, .3, 1200);
      }
      // chords / pad
      const cv = g.pad === 'pluck' ? .06 : .07;
      if (g.pad === 'pluck' || g.pad === 'guitar' || g.pad === 'chip') { for (let q = 0; q < 4; q++) ch.forEach(n => inst(g.pad, t0 + q * bar / 4 + (q % 2 ? st * swing : 0), mf(root + 12 + n), bar / 4 * .8, cv)); }
      else ch.forEach(n => inst(g.pad, t0, mf(root + 12 + n), bar * .9, cv * (g.pad === 'piano' ? 1.2 : 1)));
      if (g.dis) inst('drone', t0, mf(root + 13), bar, .05);
      // pump
      if (g.pump) for (let q = 0; q < 4; q++) { const at = t0 + q * bar / 4; padBus.gain.setValueAtTime(.25, at); padBus.gain.linearRampToValueAtTime(1, at + bar / 8); }
      // bass
      const bn = root - 12 + ch[0];
      if (g.bass === '808') { const pts = [0, .375, .625]; pts.forEach((p, k) => { const n = osc(t0 + p * bar, mf(bn - 12), bar * .3, 'sine', .55, 600, dist, .003); if (g.slide && k === 1) n.o.frequency.exponentialRampToValueAtTime(mf(bn - 7), t0 + p * bar + .15); }); }
      else if (g.bass === 'wobble') { const n = osc(t0, mf(bn - 12), .2, 'sawtooth', .35, 400, comp, .01, bar * .9); const l = O.createOscillator(), lg = O.createGain(); l.frequency.value = t.bpm / 60 * (sectionB ? 4 : 2); lg.gain.value = 900; l.connect(lg); lg.connect(n.fl.frequency); l.start(t0); l.stop(t0 + bar); }
      else if (g.bass === 'sub') osc(t0, mf(bn - 12), bar * .9, 'sine', .4, 300);
      else if (g.bass === 'slap') for (let i = 0; i < 16; i++) { if ('x..x..x.x.x..x.x'[i] === 'x') osc(t0 + i * st, mf(bn + (i % 4 === 3 ? 12 : 0)), st * 1.5, 'sawtooth', .25, 1400); }
      else if (g.bass === 'chip') for (let q = 0; q < 8; q++) osc(t0 + q * bar / 8, mf(bn + (q % 2 ? 12 : 0)), bar / 8 * .8, 'triangle', .3, 6000, comp, .001);
      else for (let q = 0; q < 4; q++) osc(t0 + q * bar / 4, mf(bn), bar / 4 * .8, 'triangle', .3, 700);
      // arp
      if (g.arp) for (let i = 0; i < 16; i++) { const n = ch[i % ch.length] + 24 + (i % 8 > 5 ? 12 : 0); inst(g.lead === 'chip' ? 'chip' : 'pluck', t0 + i * st, mf(root + n - 12), st * .9, .035); }
      // melody (A plays motif, B varies)
      if (g.lead && b % 2 === 0 || b % 2 === 1) {
        motif.filter(m => Math.floor(m.i / 16) === b % 2).forEach(m => {
          let idx = m.n + (sectionB ? 2 : 0); const note = sc[idx % 7] + 12 * Math.floor(idx / 7);
          inst(g.lead, t0 + (m.i % 16) * st + (m.i % 2 ? st * swing : 0), mf(root + 24 + note), st * 2 * m.l, g.lead === 'pad' ? .05 : .06);
        });
      }
      if (g.crackle) for (let i = 0; i < 12; i++) noise(t0 + r() * bar, .01, .05, 2000);
    }
    }
    const buf = await O.startRendering();
    // trim to exact loop length
    const L = Math.ceil(sr * loopLen), out = new AudioBuffer({ numberOfChannels: 2, length: L, sampleRate: sr });
    for (let c = 0; c < 2; c++) { const src = buf.getChannelData(c), dst = out.getChannelData(c); dst.set(src.subarray(0, L)); const tail = src.subarray(L, Math.min(src.length, L * 2)); for (let i = 0; i < tail.length && i < L; i++) dst[i] += tail[i]; }
    if (cache.size > 12) cache.delete(cache.keys().next().value);
    cache.set(t.id, out); return out;
  }
  G.push({ id: 'hymns', n: 'Hymns', moods: ['hymn', 'worship', 'church'] });
  return { LIB, GENRES: G, BIBLE: ['hymns', 'worship', 'gospel'], render, byId: id => LIB.find(t => t.id === id) };
})();
