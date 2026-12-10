/* Snip: fixed lists — fonts, filters, transitions, effects, text styles, stickers, templates */
const FONTS = [
  ['Outfit','800'],['Anton',''],['Bebas Neue',''],['Montserrat','800'],['Poppins','800'],['Oswald','700'],
  ['Bangers',''],['Permanent Marker',''],['Pacifico',''],['Lobster',''],['Playfair Display','italic 700'],
  ['Space Mono','700'],['Press Start 2P',''],['Righteous',''],['Caveat','700'],['Dancing Script','700'],
  ['Abril Fatface',''],['Archivo Black',''],['Luckiest Guy',''],['Fredoka','700'],['Creepster',''],
  ['Monoton',''],['Orbitron','800'],['Russo One',''],['Black Ops One',''],['Rubik Mono One',''],
  ['Bungee',''],['Satisfy',''],['Kalam','700'],['Cinzel','700']
];
const fontW = n => (FONTS.find(f => f[0] === n) || ['', ''])[1];

const FILTERS = {
  none:{n:'Original',css:''},
  vivid:{n:'Vivid',css:'saturate(1.5) contrast(1.08)',ov:['overlay','#ff6a00',.12]},
  warm:{n:'Warm',css:'sepia(.25) saturate(1.3) brightness(1.04)',ov:['soft-light','#ff9a3c',.4]},
  cool:{n:'Cool',css:'saturate(1.1) hue-rotate(-12deg) brightness(1.04)',ov:['soft-light','#3c8cff',.35]},
  retro:{n:'Retro',css:'sepia(.45) contrast(1.1) saturate(1.2)',ov:['soft-light','#d9a35b',.5]},
  cine:{n:'Teal & orange',css:'contrast(1.15) saturate(1.1) hue-rotate(-8deg)',ov:['soft-light','#0d6e78',.4]},
  bw:{n:'B&W',css:'grayscale(1) contrast(1.15)',ov:['saturation','#808080',1]},
  noir:{n:'Noir',css:'grayscale(1) contrast(1.5) brightness(.85)',ov:['saturation','#808080',1]},
  soft:{n:'Dreamy',css:'brightness(1.08) saturate(.85) contrast(.92)',ov:['screen','#ffd6e0',.2]},
  punch:{n:'Punch',css:'contrast(1.3) saturate(1.25)',ov:['overlay','#000000',.18]},
  sepia:{n:'Sepia',css:'sepia(.9) contrast(1.05)',ov:['color','#a0783c',.6]},
  faded:{n:'Faded',css:'contrast(.82) brightness(1.1) saturate(.75)',ov:['screen','#3a3a3a',.25]},
  golden:{n:'Golden hour',css:'sepia(.35) saturate(1.5) hue-rotate(-10deg) brightness(1.05)',ov:['soft-light','#ffb300',.45]},
  pastel:{n:'Pastel',css:'saturate(.7) brightness(1.15) contrast(.9)',ov:['screen','#c8e6ff',.22]},
  moody:{n:'Moody',css:'brightness(.85) saturate(.7) contrast(1.15)',ov:['multiply','#2a3a4a',.3]},
  neon:{n:'Neon',css:'saturate(2) contrast(1.2) hue-rotate(15deg)',ov:['overlay','#ff00aa',.2]},
  vintage:{n:'Vintage',css:'sepia(.3) contrast(.9) brightness(1.05) saturate(.9)',ov:['soft-light','#e9c46a',.45]},
  frost:{n:'Frost',css:'saturate(.6) hue-rotate(-20deg) brightness(1.1)',ov:['soft-light','#9fd8ff',.5]}
};

const TRANS = [
  ['none','None'],['fade','Fade'],['black','Dip to black'],['white','Flash'],['slideL','Slide left'],['slideR','Slide right'],
  ['slideU','Slide up'],['slideD','Slide down'],['pushL','Push left'],['pushR','Push right'],['zoomIn','Zoom in'],['zoomOut','Zoom out'],
  ['spin','Spin'],['wipeL','Wipe left'],['wipeR','Wipe right'],['wipeU','Wipe up'],['wipeD','Wipe down'],['circle','Circle'],
  ['heart','Heart'],['diamond','Diamond'],['blinds','Blinds'],['pixel','Pixelate'],['glitch','Glitch'],['blur','Blur'],
  ['flip','Flip'],['doors','Doors'],['clock','Clock'],['shake','Shake'],['stretch','Stretch']
];

const FX = [
  ['glitch','Glitch','Motion'],['rgb','RGB split','Motion'],['shake','Shake','Motion'],['pulse','Zoom pulse','Motion'],['zoomblur','Zoom blur','Motion'],['strobe','Strobe','Motion'],
  ['vhs','VHS tape','Retro'],['grain','Film grain','Retro'],['oldfilm','Old film','Retro'],['scan','Scanlines','Retro'],['pixel','Pixelate','Retro'],['bwflash','B&W flash','Retro'],
  ['leak','Light leak','Light'],['glow','Dreamy glow','Light'],['spot','Spotlight','Light'],['vignette','Vignette','Light'],['rainbow','Rainbow','Light'],['duotone','Duotone','Light'],
  ['snow','Snow','Party'],['rain','Rain','Party'],['confetti','Confetti','Party'],['hearts','Hearts','Party'],['sparkle','Sparkles','Party'],['bubbles','Bubbles','Party'],
  ['mirror','Mirror','Lens'],['kaleido','Kaleidoscope','Lens'],['split4','Split 4','Lens'],['split3','Split 3','Lens'],['blur','Blur','Lens'],['invert','Invert','Lens'],['fisheye','Bulge','Lens'],['bars','Movie bars','Lens']
];
const FXCOL = {Motion:'#ff5a36',Retro:'#d9a35b',Light:'#e8a613',Party:'#ff4fd8',Lens:'#3ad0ff'};

const TSTYLES = {
  bold:{n:'Bold',font:'Anton',color:'#ffffff',stroke:'#000000',sw:12,up:1},
  neon:{n:'Neon',font:'Outfit',color:'#ff4fd8',glow:1},
  box:{n:'Box',font:'Outfit',color:'#111111',box:1,boxCol:'#ffe14d',boxOp:1},
  caption:{n:'Caption',font:'Montserrat',color:'#ffe14d',stroke:'#000000',sw:14},
  serif:{n:'Elegant',font:'Playfair Display',color:'#ffffff',shadow:1},
  script:{n:'Script',font:'Pacifico',color:'#ffffff',shadow:1},
  mono:{n:'Typewriter',font:'Space Mono',color:'#ffffff',shadow:1},
  comic:{n:'Comic',font:'Bangers',color:'#ffe14d',stroke:'#d81b60',sw:14,up:1},
  marker:{n:'Marker',font:'Permanent Marker',color:'#ffffff',shadow:1},
  pixel:{n:'Pixel',font:'Press Start 2P',color:'#9cff57',stroke:'#000000',sw:10},
  horror:{n:'Spooky',font:'Creepster',color:'#ff2b2b',glow:1},
  bubble:{n:'Bubble',font:'Luckiest Guy',color:'#ffffff',box:1,boxCol:'#ff5a36',boxOp:1},
  clean:{n:'Clean',font:'Poppins',color:'#ffffff',shadow:1},
  retro:{n:'Retro',font:'Monoton',color:'#ffb86b',glow:1}
};
const ANIM_IN = [['none','None'],['fade','Fade'],['pop','Pop'],['zoom','Zoom'],['slideU','Slide up'],['slideD','Slide down'],['slideL','From right'],['slideR','From left'],['type','Type on'],['bounce','Bounce'],['spin','Spin'],['drop','Drop'],['blur','Blur in']];
const ANIM_OUT = [['none','None'],['fade','Fade'],['pop','Pop'],['zoom','Zoom'],['slideU','Slide up'],['slideD','Slide down'],['spin','Spin']];
const ANIM_LOOP = [['none','None'],['pulse','Pulse'],['wiggle','Wiggle'],['float','Float'],['shake','Shake'],['rainbow','Rainbow'],['flicker','Flicker'],['wave','Wave']];
const COLORS = ['#ffffff','#111111','#ffe14d','#ff5a36','#ff2b2b','#ff4fd8','#a66bff','#3ad0ff','#14b89c','#9cff57','#ffb86b','#8a8a8a'];

const STICKERS = {
  emoji:['🔥','😂','😍','💯','👀','✨','🎉','❤️','👍','😎','🤯','⭐','💥','🙌','😭','🥳','💀','🤔','🚀','👑','🎵','📍','✅','❌','⚡','🌈','🍕','🐶'],
  shapes:[['arrow','Arrow'],['ring','Circle'],['star','Star'],['heart','Heart'],['subscribe','Subscribe'],['like','Like'],['bell','Bell'],['check','Check'],['cross','Cross'],['speech','Speech'],['burst','Burst'],['underline','Underline']]
};

const MASKS = [['none','None'],['circle','Circle'],['rect','Rectangle'],['round','Rounded'],['heart','Heart'],['star','Star'],['split','Split'],['diamond','Diamond']];
const BLENDS = [['normal','Normal','source-over'],['screen','Screen','screen'],['multiply','Multiply','multiply'],['overlay','Overlay','overlay'],['lighten','Lighten','lighten'],['darken','Darken','darken'],['add','Add','lighter'],['difference','Difference','difference'],['color','Color','color'],['softlight','Soft light','soft-light']];
const MOTIONS = [['zoomIn','Zoom in'],['zoomOut','Zoom out'],['panL','Pan left'],['panR','Pan right'],['popIn','Pop in'],['shake','Shake'],['spinIn','Spin in'],['slideIn','Slide in'],['bounce','Bounce'],['swing','Swing']];

const TEMPLATES = [
  {n:'Glow Up',d:'Flash cuts + neon',a:'9:16',f:'vivid',tr:'white',fx:['leak'],t:{text:'GLOW UP',style:'neon',in:'pop',y:-.3,size:13},g:'kpop',beats:2,bg:'linear-gradient(160deg,#ff4fd8,#ff9a3c)',font:'800 22px Outfit'},
  {n:'Day in My Life',d:'Warm vlog',a:'9:16',f:'warm',tr:'slideL',fx:[],t:{text:'a day in my life',style:'serif',in:'type',y:.32,size:9},g:'upbeat',beats:4,motion:'zoomIn',bg:'linear-gradient(160deg,#f6b26b,#c46a4a)',font:'italic 700 20px "Playfair Display"'},
  {n:'Beat Drop',d:'Fast cuts on beat',a:'9:16',f:'punch',tr:'zoomIn',fx:['shake','grain'],t:{text:'WAIT FOR IT',style:'bold',in:'bounce',y:0,size:14},g:'trap',beats:2,bg:'linear-gradient(160deg,#111,#ff5a36)',font:'24px Anton'},
  {n:'Retro Tape',d:'VHS 90s',a:'9:16',f:'retro',tr:'glitch',fx:['vhs'],t:{text:'SUMMER TAPES',style:'mono',in:'type',y:.35,size:8},g:'synth',beats:4,bg:'linear-gradient(160deg,#3a5bd8,#d9a35b)',font:'700 16px "Space Mono"'},
  {n:'Movie Trailer',d:'Wide, epic',a:'16:9',f:'cine',tr:'black',fx:['bars'],t:{text:'COMING SOON',style:'serif',in:'fade',y:0,size:8},g:'cine',beats:4,motion:'zoomIn',bg:'linear-gradient(160deg,#0d3e48,#7a4b1d)',font:'italic 700 18px "Playfair Display"'},
  {n:'Soft Memories',d:'Dreamy fades',a:'1:1',f:'soft',tr:'fade',fx:['glow','vignette'],t:{text:'memories',style:'script',in:'fade',y:.28,size:11},g:'lofi',beats:6,motion:'zoomIn',bg:'linear-gradient(160deg,#ffd6e0,#a98bd6)',font:'22px Pacifico'},
  {n:'Pop Captions',d:'Big yellow captions',a:'9:16',f:'none',tr:'none',fx:[],t:{text:"You won't believe this",style:'caption',in:'pop',y:.2,size:10},g:'pop',beats:0,bg:'linear-gradient(160deg,#222,#555)',font:'800 18px Montserrat',fc:'#ffe14d'},
  {n:'Night City',d:'Cool spins',a:'9:16',f:'cool',tr:'spin',fx:['grain'],t:{text:'NIGHT OUT',style:'box',in:'slideU',y:-.35,size:10},g:'phonk',beats:2,bg:'linear-gradient(160deg,#0b1e5b,#3ad0ff)',font:'800 20px Outfit'},
  {n:'Party Mode',d:'Confetti + strobe',a:'9:16',f:'neon',tr:'pushL',fx:['confetti','pulse'],t:{text:'PARTY TIME',style:'comic',in:'pop',y:-.3,size:13},g:'house',beats:2,bg:'linear-gradient(160deg,#a66bff,#ff4fd8)',font:'26px Bangers'},
  {n:'Gaming Clip',d:'Pixel + glitch',a:'16:9',f:'punch',tr:'pixel',fx:['rgb','scan'],t:{text:'GG EZ',style:'pixel',in:'zoom',y:-.3,size:7},g:'chip',beats:2,bg:'linear-gradient(160deg,#111,#9cff57)',font:'12px "Press Start 2P"'},
  {n:'Love Story',d:'Hearts + warm',a:'9:16',f:'golden',tr:'heart',fx:['hearts'],t:{text:'you & me',style:'script',in:'fade',y:.3,size:12},g:'sad',beats:4,motion:'zoomIn',bg:'linear-gradient(160deg,#ff8fa3,#c9184a)',font:'22px Pacifico'},
  {n:'Spooky',d:'Dark + flicker',a:'9:16',f:'noir',tr:'glitch',fx:['oldfilm','vignette'],t:{text:'DONT LOOK',style:'horror',in:'fade',loop:'flicker',y:0,size:14},g:'horror',beats:4,bg:'linear-gradient(160deg,#000,#5a0000)',font:'24px Creepster'},
  {n:'Sports Hype',d:'Shake + zoom',a:'16:9',f:'punch',tr:'zoomOut',fx:['zoomblur'],t:{text:'GAME DAY',style:'bold',in:'slideL',y:.3,size:10},g:'rock',beats:2,bg:'linear-gradient(160deg,#1d3557,#e63946)',font:'24px Anton'},
  {n:'Winter',d:'Snow + frost',a:'9:16',f:'frost',tr:'fade',fx:['snow'],t:{text:'winter',style:'clean',in:'blur',y:-.25,size:12},g:'ambient',beats:4,motion:'zoomIn',bg:'linear-gradient(160deg,#cfe8ff,#5a7d9a)',font:'800 22px Poppins'}
];
