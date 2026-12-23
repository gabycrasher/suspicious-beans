'use strict';
/* =====================================================================
   SUSPICIOUS BEANS — an original party game.
   Multiplayer: the host's device runs the game; everyone else connects
   to it peer-to-peer with PeerJS (WebRTC). When phones can't reach each
   other directly (mobile data, strict Wi-Fi), they fall back to an
   encrypted relay through public MQTT brokers. No server, no accounts.
   ===================================================================== */

const PREFIX = 'sbeans-gc-';
// PeerJS's own TURN relays no longer resolve, so only list working STUN servers
const PEER_OPTS = { debug: 1, config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } };
const MQTT_JS = 'https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js';
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
// SHA-256 of the admin passwords (the passwords themselves are not stored here)
const HASHES = {
  'd4f293722c97f5b8fb692891e549b3e38c3feec39337ad0c0bd893c3a65d7ade': 'family',
  '91f8cc778b11169e0b6e7a3a318fe467dd1cb3fd9673a040de565e508a732bc3': 'mature',
  '98a8d424a4fc5e5179e52ea2824996378341f63e5df4bd4a226aba8b90e35d56': 'heads',
  '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4': 'words',
  'c93f70841468dd421cc14d2efb608bcf03c26c63de6006788144b7e28af5722d': 'charades',
  '2fc6a49e2cd4b01575cf062e7dd82beea8e156411c7d555d09b9c7bf3fccbbc3': 'cards',
  '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8': 'hungry',
  '71bcd619e003d57cbcfd6ea13a85e3f6180335c7be70d39acd71822ef792567a': 'party'
};
const REACTS = { family: ['😂','🤨','🧢','🚨','🤡','😱','👀','🔥'], mature: ['😂','🤨','🧢','🚨','😏','🥵','👀','🍑'], heads: ['😂','🤯','🧠','🤔','👏','🔥','😱','👀'], words: ['😂','🤯','🔤','🤔','👏','🔥','😱','🥪'] };
REACTS.charades = ['😂','👏','🎭','🤔','🤯','🔥','😱','👀'];
REACTS.cards = ['😂','😭','😱','😤','🙏','🤡','🔥','😎','👀'];
REACTS.hungry = ['😂','😱','😋','🤔','🤡','🔥','😎','👀'];
REACTS.party = ['😂','😱','🤥','😇','👏','🔥','👀','🎄'];
const LVL = {
  family: [['Easy Peasy','🫘'],['Getting Sus','👀'],['Spicy','🌶️'],['Sneaky','🐍'],['Diabolical','😈']],
  mature: [['Warm Up','😏'],['Flirty','💋'],['Steamy','🔥'],['Filthy','🥵'],['Unhinged','😈']],
  heads: [['Super Famous','⭐'],['Famous Faces','🌟'],['True Fans','🎮'],['Deep Cuts','🧩'],['Big Brain','🧠']],
  words: [['Snack Size','🥪'],['Getting Longer','📏'],['Wordsmith','✍️'],['Big Words','📚'],['Walking Dictionary','🧠']],
  charades: [['Warm-up','🎭'],['Opening Night','🎟️'],['Drama Club','🎬'],['Showstopper','🌟'],['Living Legend','🏆']],
  cards: Array(5).fill(['Card table','🃏']), hungry: Array(5).fill(['Dinner time','🍽️']), party: Array(5).fill(['Party time','🎉'])   // no levels in these games
};
const TWISTS = {
  lightning: '⚡ TWIST: Lightning round — half the discussion time!',
  double: '💰 TWIST: Double points this round!',
  agents: '👯 TWIST: Double Agents — one extra imposter!'
};
const TWIST_SHORT = { lightning: '⚡ Lightning round', double: '💰 Double points', agents: '👯 Double Agents' };
const THEME_COL = { family: '#ff5fa2', mature: '#2e0a26', heads: '#070b2e', words: '#e8743b', charades: '#8f1424', cards: '#0b4a35', hungry: '#1467ad', party: '#1b1447' };
const NO_PERKS = ['words', 'charades', 'cards', 'hungry', 'party'];      // games without perks
const TYPES = { t:['⏱','a time (e.g. "20 min")'], n:['🔢','a number'], m:['💰','an amount of money'], a:['🎂','an age'], s:['📊','a number from 1 to 10'], p:['👤','a person — type their name'], w:['💬','a word or two'], l:['📍','a place'] };

const PERKS = {
  overtime: { n:'Overtime', e:'⏳', r:'common', d:'Add 1 minute to the discussion timer.', ph:['discuss'] },
  fastfwd:  { n:'Fast Forward', e:'⏩', r:'common', d:'Cut 1 minute off the discussion. Sweaty imposters love this.', ph:['discuss'] },
  hotseat:  { n:'Hot Seat', e:'🎤', r:'common', d:'Pick someone — they must defend their answer RIGHT NOW.', ph:['discuss'], tg:1 },
  lucky:    { n:'Lucky Coin', e:'🍀', r:'common', d:'Your points this round ×1.5.', ph:['answer','discuss','vote'] },
  double:   { n:'Double Vote', e:'🎯', r:'rare', d:'Your vote counts twice this round. Use it before you lock in.', ph:['discuss','vote'] },
  garlic:   { n:'Garlic Breath', e:'🧄', r:'rare', d:'Throws out 1 vote against you at the count.', ph:['discuss','vote'] },
  ruler:    { n:'Ruler', e:'📏', r:'rare', d:'Learn how many words are in the OTHER question.', ph:['answer','discuss'] },
  magnifier:{ n:'Magnifying Glass', e:'🔍', r:'rare', d:'Peek at who is leading the vote right now.', ph:['vote'] },
  puzzle:   { n:'Puzzle Piece', e:'🧩', r:'epic', d:'See 1 word from the OTHER question.', ph:['answer','discuss'] },
  thirdeye: { n:'Third Eye', e:'🧿', r:'epic', d:'The game whispers you one bean who is definitely crew.', ph:['discuss','vote'] },
  xray:     { n:'X-Ray Specs', e:'🕶️', r:'legendary', d:'See 3 words from the OTHER question. Basically cheating.', ph:['answer','discuss'] },
  veto:     { n:'Golden Veto', e:'🛡️', r:'legendary', d:'Every vote against you gets thrown out.', ph:['discuss','vote'] }
};
const RAR = { common:{c:'#8b97a6',l:'Common',p:62}, rare:{c:'#4d9de0',l:'Rare',p:27}, epic:{c:'#8a5cf6',l:'Epic',p:9}, legendary:{c:'#f59e0b',l:'Legendary',p:2} };
const BAG_MAX = 15;

/* ---------------- helpers ---------------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function rnd(){ const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; }
const ri = n => Math.floor(rnd() * n);
const pick = a => a[ri(a.length)];
function shuffle(a){ a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const mk = (store, pre) => ({
  get(k, d){ try { const v = store.getItem(pre + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v){ try { store.setItem(pre + k, JSON.stringify(v)); } catch (e) {} },
  del(k){ try { store.removeItem(pre + k); } catch (e) {} }
});
let LS, SS;
try { LS = mk(localStorage, 'sb_'); } catch (e) { LS = mk({ getItem(){return null}, setItem(){}, removeItem(){} }, ''); }
try { SS = mk(sessionStorage, 'sb_'); } catch (e) { SS = mk({ getItem(){return null}, setItem(){}, removeItem(){} }, ''); }
async function sha256(s){ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function vib(p){ try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch (e) {} }
const cleanName = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14);
const cleanAns = s => String(s || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) || '🤷';
const fmtTime = s => s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s + 's';
const lvlName = (l, m) => LVL[m || (V && V.mode) || 'family'][Math.max(0, Math.min(4, l - 1))][0];
const lvlEmoji = (l, m) => LVL[m || (V && V.mode) || 'family'][Math.max(0, Math.min(4, l - 1))][1];

/* ---------------- bean avatars (original art) ---------------- */
const INK = '#2b1d3a';
const COLORS = ['#ff5fa2','#ffd23f','#3ddc97','#4d9de0','#8a5cf6','#ff8c42','#ff4b4b','#2ec4b6','#f15bb5','#a3e635','#00bbf9','#fb7185','#c084fc','#fde047','#94a3b8','#f97316'];
const HATS = ['none','crown','party','tophat','cowboy','propeller','chef','bow','viking','halo','antenna','beanie'];
const EYES = ['googly','big','sleepy','cyclops','angry','shades','wink','hearts'];
const MOUTHS = ['smile','grin','tongue','o','smirk','teeth'];
const SK = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const W = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="3"/>`;
const PU = (x, y, r = 4.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const EYE = {
  googly: () => W(38,58,10) + W(62,58,10) + `<g class="pupil">${PU(40,60)}${PU(64,60)}</g>`,
  big: () => W(38,58,12) + W(62,58,12) + `<g class="pupil">${PU(39,60,7)}${PU(63,60,7)}<circle cx="41.5" cy="57" r="2.4" fill="#fff"/><circle cx="65.5" cy="57" r="2.4" fill="#fff"/></g>`,
  sleepy: c => W(38,59,9) + W(62,59,9) + PU(38,62,4) + PU(62,62,4) + `<path d="M28 59 a10 10 0 0 1 20 0Z M52 59 a10 10 0 0 1 20 0Z" fill="${c}" stroke="${INK}" stroke-width="3"/>`,
  cyclops: () => W(50,57,15) + `<g class="pupil">${PU(51,59,7.5)}<circle cx="54" cy="55" r="2.6" fill="#fff"/></g>`,
  angry: () => W(38,60,9) + W(62,60,9) + `<g class="pupil">${PU(39,62,4)}${PU(61,62,4)}</g><path d="M27 46 L46 53 M73 46 L54 53" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
  shades: () => `<path d="M23 51 H77 V57 Q77 70 64 70 Q54 70 53 60 H47 Q46 70 36 70 Q23 70 23 57Z" fill="${INK}"/><path d="M30 56 L37 56 M57 56 L64 56" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>`,
  wink: () => W(38,58,10) + `<g class="pupil">${PU(40,60)}</g><path d="M53 60 Q62 50 71 60" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
  hearts: () => [38,62].map(x => `<path d="M${x} 67 l-9 -9 a5.5 5.5 0 0 1 9 -6.5 a5.5 5.5 0 0 1 9 6.5Z" fill="#ff3b6b" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`).join(''),
  evil: () => W(38,60,9) + W(62,60,9) + `<circle cx="40" cy="62" r="4.5" fill="#e00"/><circle cx="60" cy="62" r="4.5" fill="#e00"/><path d="M26 47 L47 56 M74 47 L53 56" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
};
const MOUTH = {
  smile: `<path d="M40 80 Q50 90 60 80" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
  grin: `<path d="M37 78 Q50 98 63 78Z" fill="#5b1a33" ${SK}/><path d="M44 89 Q50 85 56 89 Q50 94 44 89Z" fill="#ff7aa2"/>`,
  tongue: `<path d="M40 80 Q50 90 60 80" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/><path d="M47 85 q3.5 10 7 0" fill="#ff7aa2" stroke="${INK}" stroke-width="2.5"/>`,
  o: `<ellipse cx="50" cy="84" rx="5" ry="6.5" fill="#5b1a33" stroke="${INK}" stroke-width="3"/>`,
  smirk: `<path d="M41 84 Q53 88 61 78" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`,
  teeth: `<path d="M37 79 H63 Q62 93 50 93 Q38 93 37 79Z" fill="#5b1a33" ${SK}/><path d="M39 80.5 H61 V85 H39Z" fill="#fff"/>`,
  evil: `<path d="M35 79 Q50 97 65 79Z" fill="#5b1a33" ${SK}/><path d="M40 80 l3 6 l3 -6 M54 80 l3 6 l3 -6" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`
};
const HAT = {
  none: '',
  crown: `<path d="M31 34 L34 13 L43 25 L50 9 L57 25 L66 13 L69 34Z" fill="#ffd23f" ${SK}/><circle cx="50" cy="27" r="3" fill="#ff4b4b"/>`,
  party: `<path d="M37 35 L52 3 L65 33Z" fill="#4d9de0" ${SK}/><path d="M42 24 L60 22 M46 14 L57 13" stroke="#fff" stroke-width="3"/><circle cx="52" cy="4" r="5" fill="#ffd23f" ${SK}/>`,
  tophat: `<rect x="34" y="5" width="32" height="27" rx="3" fill="${INK}"/><rect x="34" y="22" width="32" height="6" fill="#ff4b4b"/><ellipse cx="50" cy="32" rx="26" ry="5" fill="${INK}"/>`,
  cowboy: `<path d="M33 32 Q33 12 42 12 Q50 18 58 12 Q67 12 67 32Z" fill="#c97a2b" ${SK}/><path d="M13 30 Q50 44 87 30 Q79 39 50 40 Q21 39 13 30Z" fill="#b5651d" ${SK}/>`,
  propeller: `<path d="M30 36 Q30 17 50 17 Q70 17 70 36Z" fill="#ff4b4b" ${SK}/><path d="M50 17 V9" ${SK}/><path d="M35 8 Q50 2 50 9 Q50 2 65 8 Q50 14 50 9 Q50 14 35 8Z" fill="#ffd23f" ${SK}/>`,
  chef: `<path d="M34 34 V24 Q23 22 28 12 Q33 4 42 9 Q50 0 58 9 Q67 4 72 12 Q77 22 66 24 V34Z" fill="#fff" ${SK}/>`,
  bow: `<path d="M58 32 L72 21 L74 39Z M58 32 L46 21 L44 39Z" fill="#ff3b8b" ${SK}/><circle cx="58" cy="31" r="4.5" fill="#ff3b8b" ${SK}/>`,
  viking: `<path d="M32 28 Q17 22 19 5 Q26 18 37 20Z M68 28 Q83 22 81 5 Q74 18 63 20Z" fill="#fff3d6" ${SK}/><path d="M30 38 Q30 15 50 15 Q70 15 70 38Z" fill="#9aa5b1" ${SK}/>`,
  halo: `<ellipse cx="50" cy="15" rx="18" ry="5" fill="none" stroke="#ffd23f" stroke-width="5"/><ellipse cx="50" cy="15" rx="18" ry="5" fill="none" stroke="${INK}" stroke-width="1.2"/>`,
  antenna: `<path d="M42 32 L34 12 M58 32 L66 12" ${SK}/><circle cx="34" cy="11" r="5" fill="#3ddc97" ${SK}/><circle cx="66" cy="11" r="5" fill="#ff5fa2" ${SK}/>`,
  beanie: `<path d="M29 37 Q29 14 50 14 Q71 14 71 37Z" fill="#8a5cf6" ${SK}/><rect x="27" y="31" width="46" height="8" rx="4" fill="#6b3fe0" ${SK}/><circle cx="50" cy="12" r="6" fill="#fff" ${SK}/>`,
  horns: `<path d="M33 37 Q20 27 27 11 Q31 27 43 32Z M67 37 Q80 27 73 11 Q69 27 57 32Z" fill="#e01e37" ${SK}/>`
};
function randAv(){ return { c: ri(COLORS.length), h: ri(HATS.length), e: ri(EYES.length), m: ri(MOUTHS.length) }; }
function validAv(a){
  const ok = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  if (a && ok(a.c, COLORS.length) && ok(a.h, HATS.length) && ok(a.e, EYES.length) && ok(a.m, MOUTHS.length)) return { c:a.c, h:a.h, e:a.e, m:a.m };
  return randAv();
}
function beanSVG(av, o = {}){
  av = validAv(av);
  const col = COLORS[av.c];
  const s = `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;
  let g = `<ellipse cx="50" cy="117" rx="25" ry="4" fill="rgba(0,0,0,.16)"/>`;
  g += `<ellipse cx="38" cy="111" rx="9" ry="5.5" fill="${col}" ${s}/><ellipse cx="62" cy="111" rx="9" ry="5.5" fill="${col}" ${s}/>`;
  g += `<path d="M18 77 q-10 6 -6 16" fill="none" ${s}/><path d="M82 77 q10 6 6 16" fill="none" ${s}/>`;
  g += `<path d="M50 30 C74 29 86 47 85 72 C84 97 70 110 50 110 C29 110 15 97 15 73 C15 48 27 31 50 30Z" fill="${col}" ${s}/>`;
  g += `<ellipse cx="33" cy="57" rx="6" ry="12" fill="#fff" opacity=".45" transform="rotate(18 33 57)"/>`;
  g += `<ellipse cx="29" cy="80" rx="6" ry="3.5" fill="#ff6b9a" opacity=".45"/><ellipse cx="71" cy="80" rx="6" ry="3.5" fill="#ff6b9a" opacity=".45"/>`;
  g += o.evil ? EYE.evil() : EYE[EYES[av.e]](col);
  g += o.evil ? MOUTH.evil : MOUTH[MOUTHS[av.m]];
  g += o.evil ? HAT.horns : HAT[HATS[av.h]];
  return `<svg class="bean${o.cls ? ' ' + o.cls : ''}" viewBox="0 0 100 122" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${g}</svg>`;
}

/* ---------------- sound (synthesised, no files) ---------------- */
const SFX = {
  ctx: null,
  init(){ try { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) {} },
  on(){ return this.ctx && LS.get('sound', true); },
  t(f, dur, type = 'sine', vol = .15, at = 0, f2){
    if (!this.on()) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), s = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + dur);
    g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + .012); g.gain.exponentialRampToValueAtTime(.0001, s + dur);
    o.connect(g).connect(c.destination); o.start(s); o.stop(s + dur + .05);
  },
  n(dur, vol = .2, at = 0, freq = 1000, type = 'lowpass'){
    if (!this.on()) return; const c = this.ctx, len = Math.max(1, Math.floor(c.sampleRate * dur)), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = b; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = c.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(c.destination); src.start(c.currentTime + at);
  }
};
function sfx(k){
  const S = SFX; if (!S.on()) return;
  switch (k) {
    case 'pop': S.t(420, .12, 'sine', .18, 0, 900); break;
    case 'click': S.t(800, .05, 'square', .04); break;
    case 'join': [523, 659, 784].forEach((f, i) => S.t(f, .15, 'triangle', .14, i * .08)); break;
    case 'tick': S.t(1150, .05, 'square', .05); break;
    case 'flip': S.n(.08, .14, 0, 3000, 'highpass'); S.t(300, .1, 'sine', .08, 0, 700); break;
    case 'thud': S.t(170, .25, 'sine', .45, 0, 50); S.n(.06, .18, 0, 500); break;
    case 'heart': S.t(70, .14, 'sine', .7, 0, 40); S.t(64, .14, 'sine', .5, .17, 36); break;
    case 'phew': S.t(720, .45, 'sine', .12, 0, 260); break;
    case 'boom': S.n(1.3, .75, 0, 450); S.t(95, .9, 'sine', .6, 0, 28); break;
    case 'fanfare': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => S.t(f, i > 3 ? .35 : .16, 'triangle', .15, i * .12)); break;
    case 'sad': [392, 370, 349, 311].forEach((f, i) => S.t(f, i === 3 ? .9 : .38, 'sawtooth', .08, i * .42, i === 3 ? 280 : undefined)); break;
    case 'buzz': S.t(110, .35, 'square', .12); break;
    case 'loot': [880, 1175, 1397, 1760].forEach((f, i) => S.t(f, .2, 'sine', .13, i * .07)); break;
    case 'boing': S.t(180, .35, 'sine', .25, 0, 620); break;
    case 'whoosh': S.n(.45, .25, 0, 1200, 'bandpass'); break;
    case 'drum': for (let i = 0; i < 16; i++) S.n(.07, .1 + i * .012, i * .08, 300); break;
    case 'ding': S.t(1320, .5, 'sine', .14); S.t(1760, .6, 'sine', .09, .08); break;
  }
}

/* ---------------- confetti ---------------- */
const FX = { parts: [], run: false };
function confetti(n = 150){
  const cv = $('#fx'); cv.width = innerWidth; cv.height = innerHeight;
  for (let i = 0; i < n; i++) FX.parts.push({ x: innerWidth / 2 + (rnd() - .5) * 240, y: innerHeight * .35, vx: (rnd() - .5) * 15, vy: -rnd() * 15 - 4, r: rnd() * 7 + 5, c: pick(COLORS), rot: rnd() * 6, vr: (rnd() - .5) * .3, life: 0 });
  if (!FX.run) { FX.run = true; requestAnimationFrame(fxLoop); }
}
function fxLoop(){
  const cv = $('#fx'), g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
  FX.parts = FX.parts.filter(p => p.life < 240 && p.y < cv.height + 40);
  for (const p of FX.parts) { p.life++; p.vy += .33; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.rot += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.c; g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); g.restore(); }
  if (FX.parts.length) requestAnimationFrame(fxLoop); else { FX.run = false; g.clearRect(0, 0, cv.width, cv.height); }
}
function flash(){ const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }

/* ---------------- my identity ---------------- */
const ME = { pid: SS.get('pid', null) || ('p' + Date.now().toString(36) + ri(1e9).toString(36)), name: LS.get('name', ''), av: validAv(LS.get('av', null)) };
SS.set('pid', ME.pid); LS.set('av', ME.av);
// your perks this lobby, as the host last told us (perks live on the host, one bag per lobby)
function bag(){ return (V && V.me && Array.isArray(V.me.bag)) ? V.me.bag.filter(id => PERKS[id]) : []; }
LS.del('bag'); // older versions kept perks on the phone forever; now they only last for one lobby

/* =====================================================================
   RELAY — backup route when a direct WebRTC link can't be made.
   Messages go through public MQTT brokers, AES-GCM encrypted with a key
   made from the room password; the topic name is a hash, not the code.
   A RelayConn looks like a PeerJS DataConnection (open/send/close/on).
   ===================================================================== */
let mqttLoad = null;
function loadMqtt(){
  if (window.mqtt) return Promise.resolve(window.mqtt);
  return mqttLoad || (mqttLoad = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = MQTT_JS; s.async = true;
    s.onload = () => window.mqtt ? res(window.mqtt) : (mqttLoad = null, rej(new Error('mqtt missing')));
    s.onerror = () => { mqttLoad = null; s.remove(); rej(new Error('mqtt load failed')); };
    document.head.appendChild(s);
  }));
}
const roomTopic = async code => 'sbns1/' + (await sha256('sbeans-topic|' + code)).slice(0, 24);
async function roomKey(code){
  const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sbeans-relay|' + code));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function seal(key, obj){
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out;
}
async function unseal(key, buf){
  const u = new Uint8Array(buf);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12));
  return JSON.parse(new TextDecoder().decode(pt));
}
class RelayConn {
  constructor(key, topic, tag, cl){ this.key = key; this.topic = topic; this.tag = tag; this.cl = cl || null; this.open = false; this.dead = false; this.metadata = {}; this.h = {}; this.q = Promise.resolve(); }
  on(ev, fn){ (this.h[ev] || (this.h[ev] = [])).push(fn); return this; }
  _emit(ev, a){ for (const fn of (this.h[ev] || []).slice()) { try { fn(a); } catch (e) { console.error(e); } } }
  // every message is sealed in order, then published; tag carries the session id
  _raw(env){
    const cl = this.cl; if (!cl) return;
    const msg = Object.assign({}, this.tag, env);
    this.q = this.q.then(() => seal(this.key, msg)).then(b => { cl.publish(this.topic, b, { qos: 1 }); }).catch(() => {});
  }
  _open(){ if (this.dead || this.open) return; this.open = true; this._emit('open'); }
  _gone(){ if (this.dead) return; this.dead = true; const was = this.open; this.open = false; if (was) this._emit('close'); }
  send(d){ if (!this.open) throw new Error('relay closed'); this._raw({ k: 'd', d }); }
  close(){ if (this.dead) return; this._raw({ k: 'bye' }); this._gone(); }
}
const rid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

/* host side: listen on every broker; each joining phone gets a RelayConn */
const HR = { code: null, key: null, T: null, cls: [], rc: {} };
function hostRelayStop(){
  const cls = HR.cls; HR.cls = []; HR.rc = {}; HR.code = null;
  setTimeout(() => cls.forEach(c => { try { c.end(true); } catch (e) {} }), 900); // let goodbyes flush
}
function hostRelayStart(){
  const S = H.S; if (!S || HR.code === S.code) return;
  hostRelayStop();
  const code = HR.code = S.code;
  Promise.all([loadMqtt(), roomKey(code), roomTopic(code)]).then(([M, key, T]) => {
    if (!H.S || HR.code !== code) return;
    HR.key = key; HR.T = T;
    HR.cls = BROKERS.map(url => {
      const cl = M.connect(url, { connectTimeout: 10000, reconnectPeriod: 3000, keepalive: 30, clean: true });
      let rx = Promise.resolve();
      cl.on('connect', () => cl.subscribe(T + '/h', { qos: 1 }));
      cl.on('message', (t, buf) => { rx = rx.then(() => unseal(key, buf)).then(env => hostRelayMsg(cl, env)).catch(() => {}); });
      cl.on('error', () => {});
      return cl;
    });
  }).catch(() => { if (HR.code === code) HR.code = null; }); // try again on the next openHostPeer
}
function hostRelayMsg(cl, env){
  if (!H.S || !env || typeof env.f !== 'string' || typeof env.s !== 'string' || env.f.length > 40) return;
  const pid = env.f; let rc = HR.rc[pid];
  if (env.k === 'hi') {
    if (rc && rc.s === env.s) { if (rc.cl === cl && rc.open) { rc._raw({ k: 'ok' }); H.seen[pid] = Date.now(); queueBroadcast(); } return; } // re-hello after a blip = resync
    if (rc) rc._gone();
    rc = HR.rc[pid] = new RelayConn(HR.key, HR.T + '/c/' + pid, { s: env.s }, cl);
    rc.s = env.s;
    rc.metadata = Object.assign({}, env.m && typeof env.m === 'object' ? env.m : {}, { pid });
    rc.on('close', () => { if (HR.rc[pid] === rc) delete HR.rc[pid]; });
    hostConn(rc);
    rc._raw({ k: 'ok' });
    rc._open();
    return;
  }
  if (!rc || rc.s !== env.s || rc.cl !== cl) return;
  if (env.k === 'd') rc._emit('data', env.d);
  else if (env.k === 'bye') rc._gone();
}

/* =====================================================================
   HOST — the admin's device is the game server
   ===================================================================== */
const H = { S: null, peer: null, conns: {}, seen: {}, tick: null, lastReact: {}, bq: false, lastPing: 0, tries: 0 };
const isHostDev = () => !!H.S;
function genCode(){ const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[ri(A.length)]; return s; }
const maxBeans = S => S.mode === 'party' ? PY_CAP : 16;       // the party games are made for a crowd
const nextLevel = S => Math.min(5, (S.settings.startLevel || 1) + Math.floor(S.done / (S.settings.every || 2)));
const impCount = (n, set) => set.imps === 'auto' ? Math.max(1, Math.floor(n / 3)) : Math.max(1, Math.min(+set.imps, Math.floor((n - 1) / 2)));

function hostStart(mode, saved){
  closeNet();
  if (mode === 'mature') LS.set('adult', true);
  H.S = saved || { code: genCode(), mode, hostPid: ME.pid, players: {}, order: [], banned: [], settings: { disc: 5, imps: 'auto', dares: true, hostPlays: true, every: 2, startLevel: 1, room: mode !== 'cards', hturn: 2 }, done: 0, round: 0, phase: 'lobby', r: null, created: Date.now() };
  H.S.hostPid = ME.pid;
  if (!H.S.players[ME.pid]) addPlayer(ME.pid, ME.name, ME.av, false);
  H.S.players[ME.pid].online = true;
  for (const id of H.S.order) if (id !== ME.pid) H.S.players[id].online = false;
  H.resumed = !!saved; H.tries = 0;
  const freshRound = saved && H.S.mode === 'heads' && hdCheckSavedRound(H.S);
  setMode(H.S.mode);
  if (freshRound) setTimeout(() => toast('The character collection changed. Start a new round from the lobby.'), 500);
  openHostPeer();
  clearInterval(H.tick); H.tick = setInterval(hostTick, 500);
  wake();
  lastKey = '';
  queueBroadcast();
}
function openHostPeer(){
  if (!H.S) return;
  setNet('connecting');
  hostRelayStart(); // no-op if already listening for this code
  const p = new Peer(PREFIX + H.S.code, Object.assign({}, PEER_OPTS)); H.peer = p;
  p.on('open', () => { if (H.peer === p) { H.tries = 0; setNet('ok'); } });
  p.on('connection', c => hostConn(c));
  p.on('disconnected', () => { if (H.peer === p && !p.destroyed) { setNet('reconnecting'); setTimeout(() => { try { if (!p.destroyed && p.disconnected) p.reconnect(); } catch (e) {} }, 1500); } });
  p.on('error', e => {
    if (H.peer !== p || !H.S) return;
    if (e.type === 'unavailable-id') {
      try { p.destroy(); } catch (_) {}
      H.tries++;
      // brand-new empty lobby that clashed with someone else's code -> pick a new code
      if (!H.resumed && H.S.order.length <= 1 && H.S.round === 0) H.S.code = genCode();
      setTimeout(openHostPeer, H.resumed ? 2500 : 300);
      lastKey = ''; queueBroadcast();
      return;
    }
    if (['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'].includes(e.type)) {
      setNet('reconnecting');
      setTimeout(() => { if (H.peer !== p) return; try { if (p.destroyed) openHostPeer(); else if (p.disconnected) p.reconnect(); } catch (_) { openHostPeer(); } }, 2500);
      return;
    }
    console.warn('host peer error', e.type, e);
  });
}
function hostConn(c){
  c.on('error', () => {});
  c.on('open', () => {
    const S = H.S; if (!S) { try { c.close(); } catch (e) {} return; }
    const m = c.metadata || {}; const pid = String(m.pid || '');
    if (!pid || pid === S.hostPid || pid.length > 40) { try { c.close(); } catch (e) {} return; }
    if (S.banned.includes(pid)) { try { c.send({ t: 'kicked' }); } catch (e) {} setTimeout(() => { try { c.close(); } catch (e) {} }, 500); return; }
    if (!S.players[pid]) {
      const nm = cleanName(m.name) || ('Bean ' + (S.order.length + 1));
      const ghost = S.order.map(id => S.players[id]).find(q => !q.online && q.pid !== S.hostPid && q.name.toLowerCase() === nm.toLowerCase());
      if (ghost) migratePid(ghost.pid, pid);
      else {
        if (!m.spec && S.order.filter(id => !H.S.players[id].spec).length >= maxBeans(H.S)) { try { c.send({ t: 'err', msg: `This lobby is full (${maxBeans(H.S)} beans max).` }); } catch (e) {} setTimeout(() => { try { c.close(); } catch (e) {} }, 500); return; }
        addPlayer(pid, nm, m.av, !!m.spec);
        fxAll({ kind: 'toast', msg: `${m.spec ? '📺' : '🫘'} ${H.S.players[pid].name} joined!`, sound: 'join' });
      }
    }
    const old = H.conns[pid]; if (old && old !== c) { try { old.close(); } catch (e) {} }
    H.conns[pid] = c; H.seen[pid] = Date.now(); H.S.players[pid].online = true;
    c.on('data', d => { if (H.conns[pid] !== c || !H.S) return; H.seen[pid] = Date.now(); try { hostRecv(pid, d); } catch (err) { console.error(err); } });
    c.on('close', () => { if (H.conns[pid] === c) { delete H.conns[pid]; if (H.S && H.S.players[pid]) { H.S.players[pid].online = false; queueBroadcast(); } } });
    queueBroadcast();
  });
}
function addPlayer(pid, name, av, spec){
  const S = H.S; let nm = cleanName(name) || 'Bean'; const base = nm; let k = 2;
  while (S.order.some(id => S.players[id].name.toLowerCase() === nm.toLowerCase())) nm = (base.slice(0, 11) + ' ' + (k++));
  S.players[pid] = { pid, name: nm, av: validAv(av), score: 0, online: true, spec: !!spec, waiting: S.phase !== 'lobby', bag: spec || S.mode === 'heads' || NO_PERKS.includes(S.mode) ? [] : [starterPerk(S.mode)] };
  S.order.push(pid);
}
/* perks belong to the lobby: the host keeps each player's bag, and it's gone when the lobby ends */
const gameOf = mode => mode === 'heads' ? 'heads' : 'sus';
function starterPerk(mode){ return pick(Object.keys(PERKS).filter(k => PERKS[k].r === 'common' && (PERKS[k].g || 'sus') === gameOf(mode))); }
function pBag(pid){ const p = H.S && H.S.players[pid]; if (!p) return []; if (!Array.isArray(p.bag)) p.bag = []; return p.bag; }
const ownsPerk = (pid, id) => pBag(pid).includes(id);
function takePerk(pid, id){ const b = pBag(pid), i = b.indexOf(id); if (i >= 0) b.splice(i, 1); }
function givePerk(pid, id){ const b = pBag(pid); if (!id || b.length >= BAG_MAX) return false; b.push(id); return true; }
function migratePid(oldId, newId){
  H.S = JSON.parse(JSON.stringify(H.S).split(JSON.stringify(oldId)).join(JSON.stringify(newId)));
  H.S.players[newId].pid = newId;
}
function removePlayer(pid, ban){
  const S = H.S; if (!S || !S.players[pid] || pid === S.hostPid) return;
  const c = H.conns[pid];
  if (c) { try { c.send({ t: ban ? 'kicked' : 'bye' }); } catch (e) {} setTimeout(() => { try { c.close(); } catch (e) {} }, 600); delete H.conns[pid]; }
  if (ban && !S.banned.includes(pid)) S.banned.push(pid);
  const name = S.players[pid].name;
  delete S.players[pid]; S.order = S.order.filter(id => id !== pid);
  const r = S.r;
  if (r && r.kind === 'heads') { if (r.players.includes(pid) || r.order.includes(pid)) hdRemove(pid); }
  else if (r && r.kind === 'words') { if (r.players.includes(pid)) wsRemove(pid); }
  else if (r && r.kind === 'charades') { if (r.players.includes(pid)) cgRemove(pid); }
  else if (r && r.kind === 'cards') { if (r.players.includes(pid)) kdRemove(pid); }
  else if (r && r.kind === 'hungry') { if (r.players.includes(pid)) gbRemove(pid, name); }
  else if (r && r.kind === 'party') { if (r.players.includes(pid)) pyRemove(pid); }
  else if (r && r.players.includes(pid)) {
    r.players = r.players.filter(id => id !== pid);
    delete r.answers[pid]; delete r.votes[pid]; delete r.ready[pid]; if (r.seen) delete r.seen[pid];
    for (const k in r.votes) r.votes[k] = r.votes[k].filter(t => t !== pid);
    const idx = r.order.indexOf(pid);
    if (idx >= 0) { r.order.splice(idx, 1); if (r.spk >= 0) { if (idx < r.spk) r.spk--; if (r.spk >= r.order.length) r.spk = -1; } }
    const wasImp = r.imps.includes(pid);
    r.imps = r.imps.filter(id => id !== pid); r.impN = Math.max(1, r.imps.length);
    if (S.phase !== 'reveal' && (r.imps.length === 0 || r.players.length < 3)) {
      S.phase = 'lobby'; S.r = null;
      fxAll({ kind: 'toast', msg: `Round cancelled — ${wasImp ? 'the imposter left the building! 🏃' : 'not enough beans left'} 😅`, big: true });
    } else if (S.phase !== 'reveal') checkProgress();
  }
  fxAll({ kind: 'toast', msg: `${ban ? '👢' : '👋'} ${name} ${ban ? 'got kicked out!' : 'left the lobby'}` });
  queueBroadcast();
}
function checkProgress(){
  const S = H.S, r = S && S.r; if (!r) return;
  if (r.kind === 'heads') return hdProgress();
  if (r.kind === 'words' || r.kind === 'charades' || r.kind === 'cards' || r.kind === 'hungry' || r.kind === 'party') return;
  const on =r.players.filter(id => S.players[id] && S.players[id].online);
  if (S.phase === 'answer' && r.players.every(id => id in r.answers)) toDiscuss();
  else if (S.phase === 'peek' && on.length && on.every(id => r.seen[id])) beginDiscuss();
  else if (S.phase === 'discuss' && on.length && on.every(id => r.ready[id])) toVote();
  else if (S.phase === 'vote' && on.length && on.every(id => r.votes[id])) toReveal();
}
function hostRecv(pid, d){
  const S = H.S; if (!S || !d || typeof d !== 'object') return;
  const p = S.players[pid]; if (!p) return;
  const r = S.r, inR = !!(r && r.players.includes(pid)), admin = pid === S.hostPid;
  switch (d.t) {
    case 'pong': return;
    case 'profile':
      if (S.phase === 'lobby' || !inR) {
        const nm = cleanName(d.name);
        if (nm && !S.order.some(id => id !== pid && S.players[id].name.toLowerCase() === nm.toLowerCase())) p.name = nm;
        p.av = validAv(d.av);
      } break;
    case 'leave': removePlayer(pid, false); return;
    case 'answer': if (S.phase === 'answer' && inR && !(pid in r.answers)) { r.answers[pid] = cleanAns(d.text); checkProgress(); } break;
    case 'ready': if (S.phase === 'discuss' && inR) { r.ready[pid] = !!d.v; checkProgress(); } break;
    case 'seen': if (S.phase === 'peek' && inR) { r.seen[pid] = 1; checkProgress(); } break;
    case 'done': if (S.phase === 'discuss' && r.spk >= 0 && (r.order[r.spk] === pid || admin)) { r.spk++; if (r.spk >= r.order.length) r.spk = -1; } break;
    case 'vote':
      if (S.phase === 'vote' && inR && !r.votes[pid] && Array.isArray(d.ids)) {
        const ids = [...new Set(d.ids.map(String))].filter(id => id !== pid && r.players.includes(id)).slice(0, r.impN);
        if (ids.length) { r.votes[pid] = ids; checkProgress(); }
      } break;
    case 'react': {
      const now = Date.now(); if (now - (H.lastReact[pid] || 0) < 600) return; H.lastReact[pid] = now;
      if (!REACTS[S.mode].includes(d.e)) return; fxAll({ kind: 'react', e: d.e, pid }); return;
    }
    case 'perk': usePerk(pid, d); return;
    /* admin only — only the host's own device can send these */
    case 'start': if (admin && S.phase === 'lobby') startRound(); break;
    case 'next': if (admin && (S.phase === 'reveal' || S.phase === 'hres' || S.phase === 'wres' || S.phase === 'cres' || S.phase === 'kres' || S.phase === 'gres' || S.phase === 'pres')) startRound(); break;
    case 'tolobby': if (admin) { S.phase = 'lobby'; S.r = null; for (const id of S.order) S.players[id].waiting = false; } break;
    case 'skip': if (admin) { if (r && r.kind === 'heads') hdSkip(); else if (r && r.kind === 'words') wsSkip(); else if (r && r.kind === 'charades') cgSkip(); else if (r && r.kind === 'cards') kdSkip(); else if (r && r.kind === 'hungry') gbSkip(); else if (r && r.kind === 'party') pySkip(); else if (S.phase === 'answer') toDiscuss(); else if (S.phase === 'peek') beginDiscuss(); else if (S.phase === 'discuss') toVote(); else if (S.phase === 'vote') toReveal(); } break;
    case 'kick': if (admin) removePlayer(String(d.pid), true); return;
    case 'settings': if (admin && S.phase === 'lobby') applySettings(d.s); break;
    case 'endlobby': if (admin) endLobby(); return;
    case 'py': { const x = S.mode === 'party' && pyRecv(pid, d); if (x === 'me') { sendView(pid); return; } if (x) break; return; }   // 'me' = nobody else can see a difference
    default: if ((S.mode === 'heads' && hdRecv(pid, d)) || (S.mode === 'words' && wsRecv(pid, d)) || (S.mode === 'charades' && cgRecv(pid, d)) || (S.mode === 'cards' && kdRecv(pid, d)) || (S.mode === 'hungry' && gbRecv(pid, d))) break; return;
  }
  queueBroadcast();
}
function applySettings(s){
  const S = H.S, st = S.settings; if (!s) return;
  if ([2,3,4,5,6,7,8].includes(+s.disc)) st.disc = +s.disc;
  if (s.imps === 'auto' || [1,2,3,4].includes(+s.imps)) st.imps = s.imps === 'auto' ? 'auto' : +s.imps;
  if ([1,2,3].includes(+s.every)) st.every = +s.every;
  if ([1,2,3,4,5].includes(+s.hturn)) st.hturn = +s.hturn;
  if ([20,30,45,60,90].includes(+s.wtime)) st.wtime = +s.wtime;
  if ([8,10,15,20,30].includes(+s.ctime)) st.ctime = +s.ctime;
  if ([45,60,90,120].includes(+s.cgtime)) st.cgtime = +s.cgtime;
  if (S.mode === 'cards') kdSettings(st, s);
  if (S.mode === 'hungry') gbSettings(st, s);
  if (S.mode === 'party') pySettings(st, s);
  if (s.wgame === 'sandwich' || s.wgame === 'chain') st.wgame = s.wgame;
  if (typeof s.hpics === 'boolean') st.hpics = s.hpics;
  if (S.mode === 'heads' && s.hcategories && typeof s.hcategories === 'object') {
    st.hcategories = st.hcategories || {};
    for (const key of Object.keys(HD_CATEGORIES)) if (typeof s.hcategories[key] === 'boolean') st.hcategories[key] = s.hcategories[key];
  }
  if ('dares' in s) st.dares = !!s.dares;
  if ('hostPlays' in s) st.hostPlays = !!s.hostPlays;
  if ('room' in s) st.room = !!s.room;
  if ([1,2,3,4,5].includes(+s.lvl) && +s.lvl !== nextLevel(S)) { st.startLevel = +s.lvl; S.done = 0; }
}
function pickQuestion(mode, level){
  const bank = window.QB[mode][level - 1]; const pre = mode[0] + level + '-';
  let used = LS.get('used_' + mode, []);
  let pool = bank.map((s, i) => ({ id: pre + i, s })).filter(x => !used.includes(x.id));
  if (!pool.length) { used = used.filter(id => !id.startsWith(pre)); pool = bank.map((s, i) => ({ id: pre + i, s })); }
  const x = pick(pool); used.push(x.id); LS.set('used_' + mode, used.slice(-400));
  const [type, a, b] = x.s.split('|');
  return { id: x.id, type, a, b };
}
function startRound(){
  const S = H.S;
  if (S.mode === 'heads') return hdStart();
  if (S.mode === 'words') return wsStart();
  if (S.mode === 'charades') return cgStart();
  if (S.mode === 'cards') return kdStart();
  if (S.mode === 'hungry') return gbStart();
  if (S.mode === 'party') return pyStart();
  for (const id of S.order) S.players[id].waiting = false;
  const parts = S.order.filter(id => { const q = S.players[id]; return q.online && !q.spec && !(id === S.hostPid && !S.settings.hostPlays); });
  if (parts.length < 3) { fxTo(S.hostPid, { kind: 'toast', msg: 'You need at least 3 beans online to play 🫘' }); queueBroadcast(); return false; }
  const level = nextLevel(S), n = parts.length;
  let impN = impCount(n, S.settings), twist = null;
  if (level >= 3 && rnd() < .3) {
    const opts = ['lightning', 'double'];
    if (n >= 5 && impN < Math.floor((n - 1) / 2)) opts.push('agents');
    twist = pick(opts); if (twist === 'agents') impN++;
  }
  const q = pickQuestion(S.mode, level), swap = rnd() < .5;
  const ansSec = [90, 80, 70, 60, 50][level - 1];
  S.r = { n: ++S.round, level, twist, qid: q.id, type: q.type, crewQ: swap ? q.b : q.a, impQ: swap ? q.a : q.b, players: parts, imps: shuffle(parts).slice(0, impN), impN,
          answers: {}, ansEnds: Date.now() + ansSec * 1000, order: [], spk: -1, ready: {}, discEnds: 0, votes: {}, voteEnds: 0,
          perks: {}, garlic: {}, veto: {}, dbl: {}, lucky: {}, drops: {}, rv: null, room: !!S.settings.room, seen: {}, peekEnds: 0 };
  S.phase = 'answer';
  queueBroadcast(); return true;
}
function toDiscuss(){
  const S = H.S, r = S.r; if (!r || S.phase !== 'answer') return;
  for (const id of r.players) if (!(id in r.answers)) r.answers[id] = '🤷 (no answer)';
  r.order = shuffle(r.players); r.spk = 0; r.ready = {};
  if (r.room) { r.seen = {}; r.peekEnds = Date.now() + 15000; S.phase = 'peek'; queueBroadcast(); return; }
  beginDiscuss();
}
/* same-room mode: everyone peeks at the real question, it vanishes, then the debate timer starts */
function beginDiscuss(){
  const S = H.S, r = S.r; if (!r || (S.phase !== 'peek' && S.phase !== 'answer')) return;
  let mins = S.settings.disc; if (r.twist === 'lightning') mins = Math.max(1.5, mins / 2);
  r.discEnds = Date.now() + mins * 60000 + (r.room ? 0 : 5000);
  S.phase = 'discuss'; queueBroadcast();
}
function toVote(){
  const S = H.S, r = S.r; if (!r || S.phase !== 'discuss') return;
  r.voteEnds = Date.now() + (r.level >= 4 ? 45 : 60) * 1000;
  S.phase = 'vote'; queueBroadcast();
}
function rollPerk(adv, game){
  let x = rnd(); if (adv) x = Math.max(x, rnd());
  const tier = x < .62 ? 'common' : x < .89 ? 'rare' : x < .98 ? 'epic' : 'legendary';
  return pick(Object.keys(PERKS).filter(k => PERKS[k].r === tier && (PERKS[k].g || 'sus') === (game || 'sus')));
}
function toReveal(){
  const S = H.S, r = S.r; if (!r || S.phase !== 'vote') return;
  const tally = {}; r.players.forEach(id => tally[id] = 0);
  const seq = [];
  for (const v of shuffle(Object.keys(r.votes))) for (const t of r.votes[v]) { if (!(t in tally)) continue; const w = r.dbl[v] ? 2 : 1; tally[t] += w; seq.push([v, t, w]); }
  const blocked = {};
  for (const id of r.players) {
    if (r.veto[id] && tally[id] > 0) { blocked[id] = tally[id]; tally[id] = 0; }
    else if (r.garlic[id] && tally[id] > 0) { blocked[id] = 1; tally[id]--; }
  }
  const crew = r.players.filter(id => !r.imps.includes(id));
  const maxCrew = Math.max(0, ...crew.map(id => tally[id]));
  const caught = r.imps.filter(id => tally[id] > maxCrew && tally[id] > 0);
  const mult = (1 + (r.level - 1) * .25) * (r.twist === 'double' ? 2 : 1);
  const deltas = {};
  for (const id of r.players) {
    let pts;
    if (r.imps.includes(id)) {
      const voters = Object.keys(r.votes).filter(v => v !== id);
      const fooled = voters.filter(v => !r.votes[v].includes(id)).length;
      pts = 50 * fooled + (caught.includes(id) ? 0 : 200);
    } else {
      const correct = (r.votes[id] || []).filter(t => r.imps.includes(t)).length;
      pts = 100 * correct + 50 * caught.length;
    }
    if (r.lucky[id]) pts *= 1.5;
    pts = Math.round(pts * mult / 5) * 5; deltas[id] = pts;
    if (S.players[id]) S.players[id].score += pts;
  }
  const awards = [];
  caught.forEach(id => awards.push({ pid: id, e: '🚔', t: 'Busted!' }));
  r.imps.filter(id => !caught.includes(id)).forEach(id => awards.push({ pid: id, e: '😎', t: 'Smooth Criminal' }));
  crew.filter(id => (r.votes[id] || []).some(t => r.imps.includes(t))).forEach(id => awards.push({ pid: id, e: '🕵️', t: 'Detective' }));
  const susCrew = maxCrew > 0 ? crew.filter(id => tally[id] === maxCrew) : [];
  susCrew.forEach(id => awards.push({ pid: id, e: '🤡', t: 'Most Sus Innocent' }));
  let dare = null;
  if (S.settings.dares) {
    const victim = caught.length ? pick(caught) : susCrew.length ? pick(susCrew) : pick(r.players);
    dare = { pid: victim, text: pick(window.DARES[S.mode]) };
  }
  /* loot meter: correct vote = 1 star, escaping as imposter = 2 stars, 3 stars = guaranteed loot box */
  r.stars = {};
  for (const id of r.players) {
    const p = S.players[id]; if (!p) continue;
    const isImp = r.imps.includes(id);
    const gain = isImp ? (caught.includes(id) ? 0 : 2) : ((r.votes[id] || []).some(t => r.imps.includes(t)) ? 1 : 0);
    r.stars[id] = gain; p.stars = (p.stars || 0) + gain;
    if (p.stars >= 3) { p.stars -= 3; r.drops[id] = rollPerk(isImp || r.level >= 4); }
    else if (gain && rnd() < .1) r.drops[id] = rollPerk(false);
    if (r.drops[id] && !givePerk(id, r.drops[id])) delete r.drops[id];
  }
  const innocents = shuffle(crew).sort((a, b) => tally[a] - tally[b]);
  const keep = crew.length >= 3 && rnd() < .4 ? 2 : 1;
  const early = innocents.slice(0, Math.max(0, innocents.length - keep));
  const late = innocents.slice(early.length);
  r.rv = { tally, seq, blocked, veto: Object.keys(r.veto), caught, imps: r.imps.slice(), early, late, deltas, awards, dare,
           votesBy: r.votes, dbl: Object.keys(r.dbl), lucky: Object.keys(r.lucky), impQ: r.impQ, crewQ: r.crewQ, at: Date.now() + 900 };
  S.done++;
  S.phase = 'reveal'; queueBroadcast();
}
const STOP = new Set('a an the of to in on for with you your would could how what who is are was were do does did if at by it its be have has many much long from that this as or and than most which when where why so like ever get got into out up down about whats what\'s you\'d you\'ve someone something'.split(' '));
const words = q => q.replace(/[^A-Za-z0-9'’\- ]/g, ' ').split(/\s+/).filter(Boolean);
function keyWords(other, mine, n){
  const m = new Set(words(mine).map(w => w.toLowerCase()));
  const c = [...new Set(words(other))].filter(w => !STOP.has(w.toLowerCase()) && w.length > 2);
  let u = c.filter(w => !m.has(w.toLowerCase()));
  if (u.length < n) u = u.concat(c.filter(w => !u.includes(w)));
  if (!u.length) u = words(other);
  return shuffle(u).slice(0, n);
}
function usePerk(pid, d){
  const S = H.S, r = S.r, id = String(d.id), P = PERKS[id];
  if (S.mode === 'heads') return hdPerk(pid, d);
  const no = msg => fxTo(pid, { kind: 'perkno', id, msg });
  if (NO_PERKS.includes(S.mode)) return no('This game has no perks.');
  if (!P || !r || !r.players.includes(pid)) return no("You can only use perks during a round you're playing in.");
  if (P.g === 'heads') return no(`${P.e} ${P.n} only works in Bean Heads rounds.`);
  if (!P.ph.includes(S.phase)) return no(`${P.e} ${P.n} can't be used right now.`);
  if (r.perks[pid]) return no('Only one perk per round! 🙅');
  if (!ownsPerk(pid, id)) return no("You don't have that perk in this lobby.");
  const name = S.players[pid].name, isImp = r.imps.includes(pid);
  const other = isImp ? r.crewQ : r.impQ, mine = isImp ? r.impQ : r.crewQ;
  let pub = null, priv = null;
  switch (id) {
    case 'overtime': r.discEnds += 60000; pub = `⏳ ${name} used OVERTIME! +1:00`; break;
    case 'fastfwd': {
      if (r.discEnds - Date.now() < 40000) return no('Not enough time left to fast-forward.');
      r.discEnds = Math.max(Date.now() + 20000, r.discEnds - 60000); pub = `⏩ ${name} used FAST FORWARD! −1:00`; break;
    }
    case 'hotseat': {
      const t = String(d.target || '');
      if (!r.players.includes(t) || t === pid) return no('Pick someone else for the hot seat.');
      let s = r.spk; const i = r.order.indexOf(t); r.order.splice(i, 1);
      if (s >= 0 && i < s) s--;
      if (s < 0) { r.order.push(t); r.spk = r.order.length - 1; } else { r.order.splice(s, 0, t); r.spk = s; }
      pub = `🎤 ${name} put ${S.players[t].name} in the HOT SEAT!`; break;
    }
    case 'lucky': r.lucky[pid] = 1; priv = 'Lucky Coin is active — your points this round are ×1.5.'; break;
    case 'double': if (r.votes[pid]) return no('You already locked in your vote.'); r.dbl[pid] = 1; priv = 'Your vote will count TWICE this round.'; break;
    case 'garlic': r.garlic[pid] = 1; priv = 'Garlic breath active — one vote against you will be thrown out.'; break;
    case 'veto': r.veto[pid] = 1; priv = 'Golden Veto active — every vote against you gets thrown out!'; break;
    case 'ruler': priv = `The OTHER question has <b>${words(other).length} words</b>.`; break;
    case 'puzzle': priv = `A word from the OTHER question:<div class="qmini hot">${esc(keyWords(other, mine, 1).join(''))}</div>`; break;
    case 'xray': priv = `Words from the OTHER question:<div class="qmini hot">${keyWords(other, mine, 3).map(esc).join(' · ')}</div>`; break;
    case 'magnifier': {
      const t = {}; for (const v in r.votes) for (const x of r.votes[v]) t[x] = (t[x] || 0) + (r.dbl[v] ? 2 : 1);
      const top = Object.entries(t).sort((a, b) => b[1] - a[1]);
      if (!top.length) return no('No votes are in yet — try again in a few seconds.');
      const best = top.filter(e => e[1] === top[0][1]).map(e => esc(S.players[e[0]] ? S.players[e[0]].name : '?'));
      priv = `Leading right now: <b>${best.join(' & ')}</b> with ${top[0][1]} vote${top[0][1] > 1 ? 's' : ''}.`; break;
    }
    case 'thirdeye': {
      const pool = r.players.filter(x => x !== pid && !r.imps.includes(x));
      if (!pool.length) return no('Nobody to reveal.');
      priv = `The spirits whisper… <b>${esc(S.players[pick(pool)].name)}</b> is definitely CREW.`; break;
    }
    default: return no('Unknown perk.');
  }
  r.perks[pid] = id; takePerk(pid, id);
  fxTo(pid, { kind: 'perkok', id, msg: priv });
  if (pub) fxAll({ kind: 'toast', msg: pub, big: true, sound: 'boing' });
  else fxAll({ kind: 'toast', msg: '👀 Someone just used a sneaky perk…' });
  queueBroadcast();
}
function endLobby(){
  if (!H.S) return;
  for (const pid in H.conns) { try { H.conns[pid].send({ t: 'ended' }); } catch (e) {} }
  const p = H.peer, conns = Object.values(H.conns);
  H.S = null; H.conns = {}; H.peer = null; clearInterval(H.tick);
  SS.del('host');
  setTimeout(() => { conns.forEach(c => { try { c.close(); } catch (e) {} }); try { p && p.destroy(); } catch (e) {} hostRelayStop(); }, 800);
  V = null; lastKey = ''; setNet('idle');
  render();
  toast('🛑 Lobby ended — everyone was signed out.');
}
function hostTick(){
  const S = H.S; if (!S) return; const now = Date.now(), r = S.r;
  if (r && r.kind === 'heads') hdTick(now);
  else if (r && r.kind === 'words') wsTick(now);
  else if (r && r.kind === 'charades') cgTick(now);
  else if (r && r.kind === 'cards') kdTick(now);
  else if (r && r.kind === 'hungry') gbTick(now);
  else if (r && r.kind === 'party') pyTick(now);
  else if (r) {
    if (S.phase === 'answer' && now > r.ansEnds) toDiscuss();
    else if (S.phase === 'peek' && now > r.peekEnds) beginDiscuss();
    else if (S.phase === 'discuss' && now > r.discEnds) toVote();
    else if (S.phase === 'vote' && now > r.voteEnds) toReveal();
  }
  if (now - H.lastPing > 4000) {
    H.lastPing = now;
    for (const pid in H.conns) { try { H.conns[pid].send({ t: 'ping' }); } catch (e) {} }
    for (const pid of S.order) {
      if (pid === S.hostPid) continue; const p = S.players[pid];
      if (p.online && H.conns[pid] && now - (H.seen[pid] || 0) > 16000) { try { H.conns[pid].close(); } catch (e) {} delete H.conns[pid]; p.online = false; queueBroadcast(); }
    }
  }
}
function queueBroadcast(){ if (H.bq) return; H.bq = true; setTimeout(() => { H.bq = false; broadcast(); }, 0); }
function broadcast(){
  const S = H.S; if (!S) return;
  SS.set('host', S);
  const now = Date.now();
  for (const pid of S.order) {
    if (pid === S.hostPid) continue;
    const c = H.conns[pid];
    if (c && c.open) { try { const v = viewFor(pid); if (v.r && v.r.kind === 'heads') hdSendImgs(c, v); c.send({ t: 'view', v, now }); } catch (e) {} }
  }
  onView(viewFor(S.hostPid), now);
}
// a new view for one player only
function sendView(pid){
  const S = H.S; if (!S || !S.players[pid]) return; const now = Date.now();
  if (pid === S.hostPid) { setTimeout(() => { if (H.S) onView(viewFor(H.S.hostPid), Date.now()); }, 0); return; }
  const c = H.conns[pid]; if (c && c.open) { try { c.send({ t: 'view', v: viewFor(pid), now }); } catch (e) {} }
}
function fxTo(pid, fx){
  if (!H.S) return;
  if (pid === H.S.hostPid) { setTimeout(() => clientRecv(Object.assign({ t: 'fx' }, fx)), 0); return; }
  const c = H.conns[pid]; if (c && c.open) { try { c.send(Object.assign({ t: 'fx' }, fx)); } catch (e) {} }
}
function fxAll(fx){ if (H.S) for (const pid of H.S.order) fxTo(pid, fx); }

/* What each player is allowed to see. The admin gets exactly the same view as everyone else. */
function viewFor(pid){
  const S = H.S, r = S.r, ph = S.phase, me = S.players[pid] || {};
  const inR = !!(r && r.players.includes(pid)), isImp = inR && (r.imps || []).includes(pid);
  const v = {
    code: S.code, mode: S.mode, phase: ph, round: S.round, nextLevel: nextLevel(S),
    level: (r && ph !== 'lobby' && ph !== 'reveal' && ph !== 'hres' && ph !== 'wres' && ph !== 'cres') ? r.level : nextLevel(S),
    set: S.settings, hostPid: S.hostPid, isHost: pid === S.hostPid,
    players: S.order.map(id => {
      const q = S.players[id];
      const o = { pid: id, name: q.name, av: q.av, score: q.score, on: q.online, spec: q.spec, wait: q.waiting, host: id === S.hostPid, inR: !!(r && r.players.includes(id)) };
      if (r && ph === 'answer') o.ans = id in r.answers;
      if (r && ph === 'discuss') o.rdy = !!r.ready[id];
      if (r && ph === 'peek') o.seen = !!(r.seen && r.seen[id]);
      if (r && ph === 'vote') o.voted = !!r.votes[id];
      return o;
    }),
    me: { pid, inR, spec: !!me.spec, wait: !!me.waiting, stars: me.stars || 0, bag: Array.isArray(me.bag) ? me.bag.slice() : [] }
  };
  if (r && ph !== 'lobby' && r.kind === 'heads') hdView(v, pid);
  else if (r && ph !== 'lobby' && r.kind === 'words') wsView(v, pid);
  else if (r && ph !== 'lobby' && r.kind === 'charades') cgView(v, pid);
  else if (r && ph !== 'lobby' && r.kind === 'cards') kdView(v, pid);
  else if (r && ph !== 'lobby' && r.kind === 'hungry') gbView(v, pid);
  else if (r && ph !== 'lobby' && r.kind === 'party') pyView(v, pid);
  else if (r && ph !== 'lobby') {
    const R = v.r = { n: r.n, level: r.level, type: r.type, impN: r.impN, twist: r.twist, order: [], spk: -1, room: !!r.room };
    if (inR) v.me.perk = r.perks[pid] || null;
    if (ph === 'answer') {
      R.ends = r.ansEnds;
      if (inR) { v.me.q = isImp ? r.impQ : r.crewQ; v.me.ans = (pid in r.answers) ? r.answers[pid] : null; }
    } else {
      R.q = r.crewQ; R.order = r.order; R.spk = r.spk; R.answers = r.players.map(id => ({ pid: id, a: r.answers[id] }));
      if (inR) { v.me.role = isImp ? 'imp' : 'crew'; v.me.myQ = isImp ? r.impQ : r.crewQ; v.me.ans = r.answers[pid]; }
      if (ph === 'peek') { R.ends = r.peekEnds; v.me.seen = !!(r.seen && r.seen[pid]); }
      if (ph === 'discuss') { R.ends = r.discEnds; v.me.ready = !!r.ready[pid]; }
      if (ph === 'vote') { R.ends = r.voteEnds; v.me.vote = r.votes[pid] || null; }
      if (ph === 'reveal') { R.rv = r.rv; v.me.drop = r.drops[pid] || null; v.me.starGain = (r.stars && r.stars[pid]) || 0; }
    }
  }
  return v;
}

/* =====================================================================
   CLIENT — every player's device (including the host's own screen)
   ===================================================================== */
const C = { peer: null, conn: null, code: null, spec: false, closed: true, tries: 0, alive: 0, everOpen: false, timer: null, wd: null, retrying: false, gen: 0, useRelay: false, unavail: 0, cls: [], stage: '' };
let V = null, OFF = 0, NET = 'idle', lastKey = '';
const UI = { draft: '', voteSel: [], roleShown: {}, claimed: LS.get('claimed', []), anim: null, lastLevel: null, seenPl: new Set(), lastSpk: null, lastTick: null, pendingPerk: null };
const hostNow = () => Date.now() + OFF;
const inRoom = () => !!(H.S || (C.code && !C.closed));
const P = pid => (V && V.players.find(p => p.pid === pid)) || { pid, name: '(left)', av: { c: 14, h: 0, e: 2, m: 3 }, score: 0 };

function send(msg){
  if (H.S) { hostRecv(ME.pid, msg); return true; }
  if (C.conn && C.conn.open) { try { C.conn.send(msg); return true; } catch (e) {} }
  toast('📡 Reconnecting… try again in a sec'); return false;
}
function joinRoom(code, spec){
  closeNet();
  C.code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); C.spec = !!spec; C.closed = false; C.tries = 0; C.everOpen = false; C.retrying = false; C.useRelay = false; C.unavail = 0; C.stage = '';
  SS.set('room', { code: C.code, spec: C.spec });
  document.body.classList.toggle('tv', C.spec);
  setNet('connecting'); V = null; lastKey = ''; render();
  cConnect();
  C.wd = setInterval(() => { if (!C.closed && C.conn && C.conn.open && Date.now() - C.alive > 15000) { try { C.conn.close(); } catch (e) {} cRetry(); } }, 3000);
  wake();
}
function setStage(t){ C.stage = t; const el = $('#connStage'); if (el) el.textContent = t; }
function noLobby(){
  const code = C.code; leaveRoom(); render();
  modalMsg('🤔 No lobby found', `Nobody is hosting <b>${esc(code)}</b> right now. Check the room password, and make sure the host's phone is awake with the game open.`); sfx('buzz');
}
function connOpened(){ clearTimeout(C.timer); C.tries = 0; C.everOpen = true; C.alive = Date.now(); setStage(''); setNet('ok'); }
function dropRelay(){ const cls = C.cls; C.cls = []; setTimeout(() => cls.forEach(c => { try { c.end(true); } catch (e) {} }), 500); }
// direct link first; if it doesn't open in a few seconds, use the relay (and alternate on later retries)
function cConnect(){
  if (C.closed) return;
  clearTimeout(C.timer);
  const prev = C.conn; C.conn = null; if (prev) { try { prev.close(); } catch (e) {} }
  dropRelay();
  const gen = ++C.gen;
  if (C.useRelay) return cRelayConnect(gen);
  setStage(C.everOpen ? 'Reconnecting…' : 'Connecting directly…');
  C.timer = setTimeout(() => {
    if (C.gen !== gen || C.closed || (C.conn && C.conn.open)) return;
    try { C.conn && C.conn.close(); } catch (e) {}
    C.useRelay = true; cRetry(true);
  }, 7000);
  const go = () => {
    if (C.closed || C.gen !== gen) return;
    const c = C.peer.connect(PREFIX + C.code, { reliable: true, serialization: 'json', metadata: { pid: ME.pid, name: ME.name, av: ME.av, spec: C.spec } });
    C.conn = c;
    c.on('open', () => { if (C.conn !== c) return; connOpened(); });
    c.on('data', d => { if (C.conn !== c) return; C.alive = Date.now(); clientRecv(d); });
    c.on('close', () => { if (C.conn === c && !C.closed) cRetry(); });
    c.on('error', () => {});
  };
  if (C.peer && !C.peer.destroyed && C.peer.open) return go();
  try { C.peer && C.peer.destroy(); } catch (e) {}
  const p = new Peer(Object.assign({}, PEER_OPTS)); C.peer = p;
  p.on('open', () => { if (C.peer === p) go(); });
  p.on('error', e => {
    if (C.peer !== p || C.closed) return;
    // only react while a direct attempt is in progress (not while the relay is working)
    const trying = !(C.conn instanceof RelayConn) && !(C.conn && C.conn.open) && !C.useRelay;
    if (e.type === 'peer-unavailable') {
      // the host isn't registered for direct links right now; the relay may still reach it
      C.unavail++; if (trying) { C.useRelay = true; cRetry(true); } return;
    }
    try { p.destroy(); } catch (_) {}
    if (trying) { C.useRelay = true; cRetry(true); }
  });
  p.on('disconnected', () => { if (C.peer === p && !C.closed && !p.destroyed) { try { p.reconnect(); } catch (e) {} } });
}
function cRelayConnect(gen){
  setStage(C.everOpen ? 'Reconnecting (backup route)…' : 'Trying the backup route…');
  const code = C.code, s = rid();
  const fail = () => {
    if (C.gen !== gen || C.closed || (C.conn && C.conn.open)) return;
    try { C.conn && C.conn.close(); } catch (e) {}
    dropRelay();
    // the direct route said "no such host" and the relay got no answer either
    if (!C.everOpen && C.unavail >= 1) return noLobby();
    C.useRelay = false; cRetry();
  };
  C.timer = setTimeout(fail, 11000);
  Promise.all([loadMqtt(), roomKey(code), roomTopic(code)]).then(([M, key, T]) => {
    if (C.closed || C.gen !== gen) return;
    const meta = { pid: ME.pid, name: ME.name, av: ME.av, spec: C.spec };
    const conn = new RelayConn(key, T + '/h', { f: ME.pid, s });
    C.conn = conn;
    conn.on('open', () => { if (C.conn === conn) connOpened(); });
    conn.on('data', d => { if (C.conn !== conn) return; C.alive = Date.now(); clientRecv(d); });
    conn.on('close', () => { if (C.conn === conn && !C.closed) cRetry(); });
    let chosen = null;
    const hello = cl => { const h = new RelayConn(key, T + '/h', { f: ME.pid, s }, cl); h._raw({ k: 'hi', m: meta }); };
    C.cls = BROKERS.map(url => {
      const cl = M.connect(url, { connectTimeout: 9000, reconnectPeriod: 2000, keepalive: 20, clean: true });
      let rx = Promise.resolve();
      // (re)subscribe, then say hi; after a broker blip this re-syncs the game view
      cl.on('connect', () => cl.subscribe(T + '/c/' + ME.pid, { qos: 1 }, err => { if (!err && (!chosen || chosen === cl)) hello(cl); }));
      cl.on('message', (t, buf) => {
        rx = rx.then(() => unseal(key, buf)).then(env => {
          if (C.conn !== conn || !env || env.s !== s) return;
          if (env.k === 'ok') {
            if (!chosen) { chosen = cl; conn.cl = cl; C.cls.forEach(o => { if (o !== cl) { try { o.end(true); } catch (e) {} } }); C.cls = [cl]; conn._open(); }
            return;
          }
          if (cl !== chosen) return;
          if (env.k === 'd') conn._emit('data', env.d);
          else if (env.k === 'bye') conn._gone();
        }).catch(() => {});
      });
      cl.on('error', () => {});
      return cl;
    });
  }).catch(fail);
}
function cRetry(fast){
  if (C.closed || C.retrying) return;
  C.retrying = true; setNet('reconnecting'); C.tries++;
  if (C.tries > 45) { C.retrying = false; leaveRoom(); render(); modalMsg('😢 Lost the host', 'Could not reach the host for a while. Ask them for the room password and join again.'); return; }
  setTimeout(() => { C.retrying = false; cConnect(); }, fast ? 150 : Math.min(800 + C.tries * 500, 4000));
}
function closeNet(){
  C.closed = true; C.gen++; clearInterval(C.wd); clearTimeout(C.timer);
  try { C.conn && C.conn.close(); } catch (e) {} try { C.peer && C.peer.destroy(); } catch (e) {}
  dropRelay();
  C.conn = null; C.peer = null;
}
function leaveRoom(){
  closeNet(); C.code = null; SS.del('room'); V = null; lastKey = ''; setNet('idle');
  document.body.classList.remove('tv');
  if (UI.anim) { UI.anim.cancel(); UI.anim = null; }
  closeSheet();
}
function clientRecv(d){
  if (!d || !d.t) return;
  switch (d.t) {
    case 'view': onView(d.v, d.now); break;
    case 'ping': if (!H.S) send({ t: 'pong' }); break;
    case 'fx': onFx(d); break;
    case 'img': if (typeof hdImg === 'function') hdImg(d.k, d.d); break;
    case 'kicked': leaveRoom(); render(); modalMsg('👢 You got kicked!', 'The host booted you out of the lobby.'); sfx('sad'); break;
    case 'ended': leaveRoom(); render(); modalMsg('🚪 Lobby closed', 'The host ended the lobby and signed everyone out. Thanks for playing!'); sfx('ding'); break;
    case 'bye': leaveRoom(); render(); break;
    case 'err': leaveRoom(); render(); modalMsg('Hmm…', esc(d.msg)); break;
  }
}
function onFx(d){
  switch (d.kind) {
    case 'toast': toast(d.msg, d.big); if (d.sound) sfx(d.sound); break;
    case 'react': floatReact(d.e, d.pid); break;
    case 'perkok': {
      UI.pendingPerk = null; const P0 = PERKS[d.id]; sfx('loot'); renderDock();
      modal(`<div class="big-emoji">${P0.e}</div><h2>${P0.n} used!</h2>${d.msg ? `<p class="lbl">🤫 only you can see this</p><p style="font-size:18px">${d.msg}</p>` : '<p>Everyone saw that. 😏</p>'}<button class="btn pink full" data-close style="margin-top:10px">Nice</button>`);
      break;
    }
    case 'perkno': UI.pendingPerk = null; toast(d.msg); sfx('buzz'); break;
    case 'sfx': sfx(d.s); break;
  }
}
function onView(v, now){
  OFF = H.S ? 0 : (now - Date.now());
  const prev = V; V = v;
  setMode(v.mode);
  if (UI.lastLevel == null) UI.lastLevel = v.r ? v.r.level : v.level;
  const newPhase = !prev || prev.phase !== v.phase || prev.round !== v.round;
  if (newPhase) {
    if (v.phase === 'answer') {
      UI.draft = ''; sfx('whoosh'); vib(60);
      if (v.r.level > UI.lastLevel) setTimeout(() => { toast(`⬆️ LEVEL ${v.r.level}! ${lvlName(v.r.level)} ${lvlEmoji(v.r.level)}`, true); sfx('fanfare'); }, 300);
      UI.lastLevel = v.r.level;
      if (v.r.twist) setTimeout(() => { toast(TWISTS[v.r.twist], true); sfx('boing'); }, 1400);
    }
    if (v.phase === 'vote') { sfx('ding'); vib(50); }
    if (v.phase === 'peek') { sfx('whoosh'); vib(60); }
    if (v.phase === 'discuss' && v.r.room) { sfx('boing'); vib([120, 60, 120]); }
    if (v.phase === 'lobby' && prev && prev.phase !== 'lobby') closeSheet();
  }
  if (v.mode === 'heads') hdOnView(prev, v);
  if (v.mode === 'words') wsOnView(prev, v);
  if (v.mode === 'charades') cgOnView(prev, v);
  if (v.mode === 'cards') kdOnView(prev, v);
  if (v.mode === 'hungry') gbOnView(prev, v);
  if (v.mode === 'party') pyOnView(prev, v);
  render();
}

/* =====================================================================
   RENDERING
   ===================================================================== */
function setMode(m){
  if (document.body.dataset.mode === m) return;
  document.body.dataset.mode = m;
  // the newer games keep the family look and paint their own colours over it (body.words, body.charades, body.cards, body.hungry, body.party)
  document.body.classList.toggle('mature', m === 'mature'); document.body.classList.toggle('family', m === 'family' || m === 'words' || m === 'charades' || m === 'cards' || m === 'hungry' || m === 'party'); document.body.classList.toggle('party', m === 'party'); document.body.classList.toggle('charades', m === 'charades'); document.body.classList.toggle('cards', m === 'cards'); document.body.classList.toggle('hungry', m === 'hungry'); document.body.classList.toggle('heads', m === 'heads'); document.body.classList.toggle('words', m === 'words');
  document.title = m === 'mature' ? 'Suspicious Beans: After Dark 🌶️' : m === 'heads' ? 'Bean Heads 🧠' : m === 'words' ? 'Word Sandwich 🥪' : m === 'charades' ? 'Charades 🎭' : m === 'cards' ? 'Bean Cards 🃏' : m === 'hungry' ? 'Hungry Beans 🍽️' : m === 'party' ? 'Bean Party 🎄' : 'Suspicious Beans 🫘';
  if (m === 'heads' && typeof hdEnter === 'function') hdEnter();
  if (m === 'words' && typeof wsEnter === 'function') wsEnter();
  const tc = $('meta[name=theme-color]'); if (tc) tc.content = THEME_COL[m] || THEME_COL.family;
  if (m === 'party') { $('#bg').innerHTML = pyScene(); return; }
  delete document.body.dataset.pg;
  const items = m === 'mature' ? ['🌶️','💋','🔥','🍒','🍑','😈','🥂','💦'] : m === 'heads' ? ['🧠','❓','🤔','🎭','⭐','🎮','🎬','📚'] : m === 'words' ? ['🥪','🔤','🍞','🥬','🍅','🧀','🎤','✏️'] : m === 'charades' ? ['🎭','🎬','🤫','👏','🌟','🍿','🎩','🎟️'] : m === 'cards' ? ['♠️','♥️','♣️','♦️','🃏','👑'] : m === 'hungry' ? ['🍽️','⭕','❌','😋','🍴','🦷'] : null;
  let h = '';
  for (let i = 0; i < 14; i++) h += `<span style="left:${ri(96)}%;animation-duration:${16 + ri(16)}s;animation-delay:-${ri(30)}s;font-size:${30 + ri(28)}px">${items ? pick(items) : beanSVG(randAv())}</span>`;
  $('#bg').innerHTML = h;
}
function setNet(s){ NET = s; renderTop(); }
function logoHTML(){
  const wob = w => [...w].map((ch, i) => `<span style="--r:${(i % 2 ? 1 : -1) * (2 + ri(4))}deg;animation-delay:${(i * .12).toFixed(2)}s">${ch}</span>`).join('');
  return `<span class="w w1">${wob('SUSPICIOUS')}</span><span class="w w2">${wob('BEANS')}</span>`;
}
function render(){
  document.body.classList.toggle('showmode', !!(inRoom() && V && ((V.phase === 'discuss' && V.r && V.r.room && V.me && V.me.inR) || (V.mode === 'heads' && hdFore()))));
  if (!inRoom()) { if (lastKey !== 'home') renderHome(); renderTop(); renderDock(); return; }
  if (!V) { renderConnecting(); renderTop(); renderDock(); return; }
  if (V.mode === 'mature' && !H.S && !LS.get('adult', false)) { renderGate(); renderTop(); renderDock(); return; }
  const key = screenKey();
  if (key !== lastKey) {
    lastKey = key;
    if (V.phase !== 'reveal' && UI.anim) { UI.anim.cancel(); UI.anim = null; }
    ({ lobby: drawLobby, answer: drawAnswer, peek: drawPeek, discuss: drawDiscuss, vote: drawVote, reveal: drawReveal, hclue: drawHClue, hplay: drawHPlay, hres: drawHRes, wpick: drawWPick, wplay: drawWPlay, wres: drawWRes, cready: drawCgReady, cplay: drawCgPlay, cres: drawCgRes, kplay: drawKPlay, kfin: drawKFin, kres: drawKRes, gplay: drawGPlay, gres: drawGRes, pplay: drawPPlay, pres: drawPRes })[V.phase]();
  }
  ({ lobby: patchLobby, answer: patchAnswer, peek: patchPeek, discuss: patchDiscuss, vote: patchVote, reveal: () => {}, hclue: patchHClue, hplay: patchHPlay, hres: () => {}, wpick: patchWPick, wplay: patchWPlay, wres: () => {}, cready: () => {}, cplay: patchCgPlay, cres: patchCgRes, kplay: patchKPlay, kfin: () => {}, kres: () => {}, gplay: patchGPlay, gres: () => {}, pplay: patchPPlay, pres: patchPRes })[V.phase]();
  if (V.r && V.r.ends) $$('[data-ends]').forEach(el => { el.dataset.ends = V.r.ends; });
  renderTop(); renderDock();
}
function screenKey(){
  const v = V, base = `${v.phase}|${v.round}|${v.me.inR}|${v.isHost}|${v.code}|${v.mode}`;
  if (v.r && v.r.kind === 'heads') return hdScreenKey(base);
  if (v.r && v.r.kind === 'words') return wsScreenKey(base);
  if (v.r && v.r.kind === 'charades') return cgScreenKey(base);
  if (v.r && v.r.kind === 'cards') return kdScreenKey(base);
  if (v.r && v.r.kind === 'hungry') return gbScreenKey(base);
  if (v.r && v.r.kind === 'party') return pyScreenKey(base);
  if (v.phase === 'answer') return base + '|' + (v.me.ans != null);
  if (v.phase === 'vote') return base + '|' + !!v.me.vote;
  if (v.phase === 'peek') return base + '|' + !!v.me.seen;
  if (v.phase === 'reveal') return base + '|' + v.r.rv.at;
  return base;
}
function renderTop(){
  const t = $('#top');
  const bar = $('.netbar');
  if (inRoom() && NET === 'reconnecting') { if (!bar) document.body.insertAdjacentHTML('beforeend', '<div class="netbar">📡 Connection wobbly — reconnecting…</div>'); }
  else if (bar) bar.remove();
  if (!inRoom() || !V) { t.innerHTML = ''; return; }
  const L = V.level;
  t.innerHTML = `<div class="brand">${V.mode === 'mature' ? '🌶️ After Dark' : V.mode === 'heads' ? '🧠 Bean Heads' : V.mode === 'words' ? wsBrand() : V.mode === 'charades' ? '🎭 Charades' : V.mode === 'cards' ? kdBrand() : V.mode === 'hungry' ? '🍽️ Hungry Beans' : V.mode === 'party' ? pyBrand() : '🫘 Suspicious Beans'}</div><span class="chip">🔑 ${esc(V.code)}</span>${V.mode === 'cards' || V.mode === 'hungry' || V.mode === 'party' ? '' : `<span class="chip">LVL ${L} ${lvlEmoji(L)}</span>`}<span class="chip" title="connection"><span class="dot ${NET === 'ok' ? '' : 'warn'}"></span></span>`;
}

/* ---------- home ---------- */
function renderHome(){
  lastKey = 'home';
  setMode('family');
  const st = LS.get('stats', { g: 0, w: 0, i: 0 });
  const room = (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 5);
  $('#app').innerHTML = `
  <div class="center">
    <div class="logo">${logoHTML()}</div>
    <div class="mascots">${beanSVG({ c: 0, h: 1, e: 0, m: 0 }, { cls: 'm1' })}${beanSVG({ c: 3, h: 4, e: 4, m: 4 }, { cls: 'm2' })}${beanSVG({ c: 1, h: 2, e: 6, m: 2 }, { cls: 'm3' })}</div>
    <div class="tagline">Everyone gets the same question… except the imposter 🫣</div>
  </div>
  <div class="card">
    <div class="row">
      <button class="avbtn" id="avBtn" title="Customise your bean">${beanSVG(ME.av, { cls: 'bob' })}</button>
      <div class="grow"><div class="lbl">Your bean name</div><input id="nm" maxlength="14" placeholder="e.g. Auntie Pat" value="${esc(ME.name)}" autocomplete="off"></div>
    </div>
    <div class="row" style="margin-top:10px"><button class="btn sm white" id="dice">🎲 Random look</button><button class="btn sm white" id="custom">🎨 Customise</button></div>
  </div>
  <div class="card">
    <h3>🚀 Join a game</h3>
    <p class="small muted">Type the room password your host shows you.</p>
    <input id="code" class="code" maxlength="5" placeholder="ROOM" value="${esc(room)}" autocomplete="off" autocapitalize="characters" spellcheck="false">
    <button class="btn pink big" id="joinBtn" style="margin-top:12px">Join lobby</button>
    <label class="tog"><input type="checkbox" id="tv"> 📺 This device is a TV / big screen (watch only)</label>
  </div>
  <div class="row">
    <button class="btn grow purple" id="hostBtn">👑 Host</button>
    <button class="btn grow white" id="bagBtn">🎒 Perks</button>
    <button class="btn grow white" id="howBtn">❓ How to play</button>
  </div>
  <p class="center small muted" style="margin-top:18px">Rounds played ${st.g} · won ${st.w} · imposter ${st.i}× · <a href="#" id="sndT">${LS.get('sound', true) ? '🔊 sound on' : '🔇 sound off'}</a></p>`;
  const saveName = () => { ME.name = cleanName($('#nm').value); LS.set('name', ME.name); };
  $('#nm').oninput = saveName;
  $('#dice').onclick = () => { ME.av = randAv(); LS.set('av', ME.av); $('#avBtn').innerHTML = beanSVG(ME.av, { cls: 'bob' }); sfx('boing'); };
  $('#avBtn').onclick = $('#custom').onclick = () => avatarSheet();
  const join = () => {
    saveName();
    if (!ME.name) { toast('Give your bean a name first! 🫘'); $('#nm').focus(); return; }
    const code = $('#code').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) { toast('Room passwords are 5 characters'); $('#code').focus(); return; }
    sfx('pop'); joinRoom(code, $('#tv').checked);
  };
  $('#joinBtn').onclick = join;
  $('#code').onkeydown = e => { if (e.key === 'Enter') join(); };
  $('#hostBtn').onclick = () => { saveName(); if (!ME.name) { toast('Give your bean a name first! 🫘'); $('#nm').focus(); return; } hostLogin(); };
  $('#bagBtn').onclick = () => bagSheet();
  $('#howBtn').onclick = () => howSheet();
  $('#sndT').onclick = e => { e.preventDefault(); LS.set('sound', !LS.get('sound', true)); lastKey = ''; render(); sfx('pop'); };
}
function hostLogin(){
  modal(`<div class="big-emoji">👑</div><h2>Host login</h2><p class="muted">Enter the admin password</p>
    <input id="pw" type="password" autocomplete="off" placeholder="••••••••">
    <div class="row" style="margin-top:14px"><button class="btn white grow" data-close>Cancel</button><button class="btn pink grow" id="pwGo">Let me in</button></div>`);
  const go = async () => {
    const el = $('#pw'); if (!el) return;
    let h = ''; try { h = await sha256(el.value); } catch (e) { toast('This browser can’t check passwords here (it needs https).'); return; }
    const mode = HASHES[h];
    if (!mode) { el.classList.remove('shakeX'); void el.offsetWidth; el.classList.add('shakeX'); sfx('buzz'); toast('Wrong password 🙅'); return; }
    closeModal(); sfx('fanfare'); hostStart(mode);
    if (mode === 'mature') setTimeout(() => toast('🌶️ After Dark mode — 18+ questions unlocked', true), 300);
    if (mode === 'heads') setTimeout(() => toast('🧠 Bean Heads — guess who you are!', true), 300);
    if (mode === 'words') setTimeout(() => toast('🥪 Word Sandwich — first letter, last letter, GO!', true), 300);
    if (mode === 'charades') setTimeout(() => toast('🎭 Charades — act it out, no talking!', true), 300);
    if (mode === 'cards') setTimeout(() => toast('🃏 Bean Cards — first to finish wins!', true), 300);
    if (mode === 'hungry') setTimeout(() => toast('🍽️ Hungry Beans — big ones eat little ones!', true), 300);
    if (mode === 'party') setTimeout(() => toast('🎄 Bean Party — eight games for the whole room!', true), 300);
  };
  $('#pwGo').onclick = go; $('#pw').onkeydown = e => { if (e.key === 'Enter') go(); };
  $('#pw').focus();
}
function renderConnecting(){
  if (lastKey === 'connecting') return; lastKey = 'connecting';
  $('#app').innerHTML = `<div class="card center" style="margin-top:40px"><div class="big-emoji wiggle">📡</div><h2>Finding lobby ${esc(C.code || '')}…</h2><p class="muted">Beaming your bean through the internet tubes</p><p class="small muted" id="connStage">${esc(C.stage || '')}</p><button class="btn white" id="cancelJoin" style="margin-top:10px">Cancel</button></div>`;
  $('#cancelJoin').onclick = () => { leaveRoom(); render(); };
}
function renderGate(){
  if (lastKey === 'gate') return; lastKey = 'gate';
  $('#app').innerHTML = `<div class="card center" style="margin-top:30px"><div class="big-emoji">🔞</div><h2>This lobby is After Dark</h2><p>Spicy questions for grown-ups only. Are you 18 or older?</p>
   <div class="row" style="margin-top:14px"><button class="btn white grow" id="gNo">Nope, get me out</button><button class="btn pink grow" id="gYes">I'm 18+ 🌶️</button></div></div>`;
  $('#gYes').onclick = () => { LS.set('adult', true); lastKey = ''; render(); };
  $('#gNo').onclick = () => { send({ t: 'leave' }); setTimeout(() => { leaveRoom(); render(); }, 300); };
}

/* ---------- lobby ---------- */
function drawLobby(){
  const host = V.isHost, url = joinURL(V.code);
  UI.seenPl = new Set();
  $('#app').innerHTML = `
  <div class="card center">
    ${V.mode === 'heads' ? '<div class="hlogo"><span>BEAN HEADS</span><small>★ WHO AM I? ★</small></div>' : ''}
    ${V.mode === 'words' ? wsLogoHTML() : ''}${V.mode === 'charades' ? cgLogoHTML() : ''}${V.mode === 'cards' ? kdLogoHTML() : ''}${V.mode === 'hungry' ? gbLogoHTML() : ''}${V.mode === 'party' ? pyLogoHTML() : ''}
    ${host ? `<div class="lbl">Room password — tell your beans!</div><div class="roomcode">${esc(V.code)}</div>
      <div id="qr"></div><div class="small muted">Scan to join, or open this site and type the password</div>
      <div class="row" style="justify-content:center;margin-top:10px"><button class="btn sm blue" id="share">📤 Share invite</button><button class="btn sm white" id="copy">📋 Copy link</button></div>`
    : V.me.spec ? `<div class="big-emoji">📺</div><h2>TV mode</h2><p class="muted">This screen shows the big moments. Join on your phones with:</p><div class="roomcode">${esc(V.code)}</div><div id="qr"></div>`
    : `<h2>You're in! 🎉</h2><p class="muted">Waiting for the host to start… ${V.mode === 'heads' ? 'get your thinking cap on 🧠' : V.mode === 'words' ? 'warm up that vocabulary 🔤' : V.mode === 'charades' ? 'stretch those acting muscles 🤸' : V.mode === 'cards' ? 'practise your poker face 😐' : V.mode === 'hungry' ? 'the beans are getting hungry 😋' : V.mode === 'party' ? 'get your best straight face ready 😐' : 'warm up those lying muscles.'}</p>`}
    ${V.mode === 'mature' ? '<div><span class="adult">18+ AFTER DARK</span></div>' : ''}
    ${V.mode === 'cards' || V.mode === 'hungry' || V.mode === 'party' ? '' : '<div class="lvlbadge" id="lvlNext"></div>'}
  </div>${V.mode === 'party' ? pyPickHTML() : ''}
  <div class="card"><div class="row"><h3 class="grow">🫘 Beans <span id="pcount" class="muted"></span></h3>${!V.me.spec ? `<button class="btn sm white" id="editMe">🎨 My look</button>` : ''}</div><div id="plist" class="plist" style="margin-top:8px"></div></div>
  ${V.round > 0 ? `<div class="card"><h3>🏆 Scoreboard</h3><div id="score" class="scores"></div></div>` : ''}
  ${host ? settingsHTML() : V.mode === 'party' ? '' : `<div class="card small" id="rules"></div>`}
  ${host ? `${V.mode === 'party' ? '' : '<button class="btn big pink" id="startBtn">▶ START ROUND</button><p class="center small muted" id="startHint"></p>'}
     <button class="btn full red" id="endBtn" style="margin-top:14px">🛑 End lobby (signs everyone out)</button>`
    : `<button class="btn full white" id="leaveBtn" style="margin-top:6px">🚪 Leave lobby</button>`}`;
  if (host || V.me.spec) makeQR(url);
  if ($('#editMe')) $('#editMe').onclick = () => avatarSheet(true);
  if (host) {
    $('#share').onclick = () => shareInvite(url);
    $('#copy').onclick = () => copyText(url);
    $('#startBtn').onclick = () => { sfx('pop'); send({ t: 'start' }); };
    $('#endBtn').onclick = confirmEnd;
    const val = id => $(id) ? $(id).value : undefined;
    const sendSet = extra => send({ t: 'settings', s: Object.assign({ disc: val('#sDisc'), imps: val('#sImps'), hturn: val('#sTurn'), wtime: val('#sWTime'), ctime: val('#sCTime'), cgtime: val('#sCgTime'), ktime: val('#sKTime'), kstack: val('#sKStack'), kmulti: val('#sKMulti'), kcount: val('#sKCount'), kdeck: val('#sKDeck'), khand: val('#sKHand'), gtime: val('#sGTime'), gset: val('#sGSet'), ghint: val('#sGHint'), pspeed: val('#sPSpeed'), hcategories: V.mode === 'heads' ? Object.fromEntries(Array.from($$('[data-hcategory]'), el => [el.dataset.hcategory, el.checked])) : undefined, lvl: val('#sLvl'), every: val('#sEvery'), dares: $('#sDares').checked, hostPlays: $('#sPlay').checked, room: !!V.set.room }, extra || {}) });
    $$('#settings select, #settings input').forEach(el => el.onchange = () => sendSet());
    $$('#sRoom button').forEach(b => b.onclick = () => { sendSet({ room: b.dataset.v === '1' }); sfx('click'); });
    $$('#sWGame button').forEach(b => b.onclick = () => { sendSet({ wgame: b.dataset.g }); sfx('click'); });
    $$('#sKGame button').forEach(b => b.onclick = () => { sendSet({ kgame: b.dataset.g }); sfx('click'); });
    $$('#sGMode button').forEach(b => b.onclick = () => { sendSet({ gmode: b.dataset.g }); sfx('click'); });
    $$('#pPick button').forEach(b => b.onclick = () => { sendSet({ pgame: b.dataset.g }); sfx('click'); });
  } else $('#leaveBtn').onclick = async () => { if (await ask('Leave the lobby?', 'You can rejoin with the room password.', '🚪 Leave', 'Stay')) { send({ t: 'leave' }); setTimeout(() => { leaveRoom(); render(); }, 300); } };
}
function settingsHTML(){
  if (V.mode === 'heads') return hdSettingsHTML();
  if (V.mode === 'words') return wsSettingsHTML();
  if (V.mode === 'charades') return cgSettingsHTML();
  if (V.mode === 'cards') return kdSettingsHTML();
  if (V.mode === 'hungry') return gbSettingsHTML();
  if (V.mode === 'party') return pySettingsHTML();
  const s = V.set;
  return `<div class="card" id="settings"><h3>⚙️ Game settings</h3>
  <div class="lbl">Where are you playing?</div>
  <div class="seg" id="sRoom"><button data-v="1">🛋️ Same room</button><button data-v="0">🌍 Online</button></div>
  <p class="small muted" id="roomHint" style="margin:4px 0 12px"></p>
  <div class="sgrid">
    <label>🗣️ Discussion time<select id="sDisc">${[2,3,4,5,6,7,8].map(m => `<option value="${m}" ${s.disc == m ? 'selected' : ''}>${m} minutes</option>`).join('')}</select></label>
    <label>🔪 Imposters<select id="sImps"><option value="auto">Auto (1 per 3 beans)</option>${[1,2,3,4].map(n => `<option value="${n}" ${s.imps == n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>📈 Difficulty now<select id="sLvl">${[1,2,3,4,5].map(l => `<option value="${l}" ${V.level == l ? 'selected' : ''}>Level ${l} — ${lvlName(l)} ${lvlEmoji(l)}</option>`).join('')}</select></label>
    <label>⬆️ Level up every<select id="sEvery">${[1,2,3].map(n => `<option value="${n}" ${s.every == n ? 'selected' : ''}>${n} round${n > 1 ? 's' : ''}</option>`).join('')}</select></label>
  </div>
  <label class="tog"><input type="checkbox" id="sDares" ${s.dares ? 'checked' : ''}> 🎲 Loser gets a dare</label>
  <label class="tog"><input type="checkbox" id="sPlay" ${s.hostPlays ? 'checked' : ''}> 🎮 I'm playing too (I get zero secret info — same screen as everyone)</label>
  </div>`;
}
function patchLobby(){
  const ps = V.players, playing = ps.filter(p => !p.spec), heads = V.mode === 'heads', words = V.mode === 'words', char = V.mode === 'charades', cards = V.mode === 'cards', hungry = V.mode === 'hungry', party = V.mode === 'party', need = party ? pyNeed() : heads || words || char || cards || hungry ? 2 : 3;
  $('#pcount').textContent = `(${playing.length}${playing.length < need ? ` — need ${need}+` : ''})`;
  $('#plist').innerHTML = ps.map(p => plHTML(p, { kick: V.isHost && p.pid !== V.hostPid })).join('');
  bindKicks('#plist');
  if ($('#lvlNext')) $('#lvlNext').innerHTML = `Next round: <b>LEVEL ${V.level}</b> · ${lvlName(V.level)} ${lvlEmoji(V.level)}`;
  if ($('#score')) $('#score').innerHTML = scoreHTML();
  if (V.mode === 'party') pyPatchLobby();
  if (V.isHost) {
    if (heads) {
      $$('[data-hcategory]').forEach(el => { el.checked = (V.set.hcategories || {})[el.dataset.hcategory] !== false; });
      hdPkCount();
    }
    if ($('#sImps')) $('#sImps').value = String(V.set.imps); if ($('#sLvl')) $('#sLvl').value = String(V.level);
    const n = playing.filter(p => p.on && (p.pid !== V.hostPid || V.set.hostPlays)).length;
    $('#startBtn').disabled = n < need;
    const k = impCount(n, V.set);
    $$('#sRoom button').forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === !!V.set.room));
    if ($('#roomHint')) $('#roomHint').textContent = heads ? HD_ROOM_HINT[V.set.room ? 1 : 0] : char ? cgRoomHint(V.set.room) : cards ? KD_ROOM_HINT[V.set.room ? 1 : 0] : V.set.room ? 'Answers stay on each phone. After the real question flashes up, everyone turns their screen around to show their answer.' : 'Answers show up on everyone’s screen. Best when you’re in different places, e.g. on a video call.';
    $('#startHint').textContent = n < need ? `Waiting for at least ${need} players (${n} right now)` : heads ? `${n} players · ${V.set.hturn || 2} min max per turn` : words ? wsStartHint(n) : char ? cgStartHint(n) : cards ? kdStartHint(n) : hungry ? gbStartHint(n) : party ? pyStartHint(n) : `${n} players · ${k} imposter${k > 1 ? 's' : ''} · ${V.set.disc} min to argue`;
    if (words) { wsDictNote(); wsPatchLobby(); }
    if (cards) kdPatchLobby();
    if (hungry) gbPatchLobby();
  } else if ($('#rules') && words) {
    $('#rules').innerHTML = wsRulesHTML(); wsPatchLobby();
  } else if ($('#rules') && char) {
    $('#rules').innerHTML = cgRulesHTML();
  } else if ($('#rules') && cards) {
    $('#rules').innerHTML = kdRulesHTML(); kdPatchLobby();
  } else if ($('#rules') && hungry) {
    $('#rules').innerHTML = gbRulesHTML(); gbPatchLobby();
  } else if ($('#rules') && heads) {
    $('#rules').innerHTML = `${V.set.room ? '🛋️ <b>Same room</b> — phones on foreheads' : '🌍 <b>Online</b>'} · ⏱ <b>${V.set.hturn || 2} min</b> max per turn · dares <b>${V.set.dares ? 'on' : 'off'}</b> · level up every <b>${V.set.every}</b> round${V.set.every > 1 ? 's' : ''}`;
  } else if ($('#rules')) {
    $('#rules').innerHTML = `${V.set.room ? '🛋️ <b>Same room</b>' : '🌍 <b>Online</b>'} · ⚙️ <b>${V.set.disc} min</b> discussion · imposters: <b>${V.set.imps === 'auto' ? 'auto' : V.set.imps}</b> · dares <b>${V.set.dares ? 'on' : 'off'}</b> · level up every <b>${V.set.every}</b> round${V.set.every > 1 ? 's' : ''}`;
  }
}
const pcol = av => `--pc:${COLORS[validAv(av).c]}`;
function plHTML(p, o = {}){
  const me = p.pid === ME.pid, isNew = !UI.seenPl.has(p.pid); UI.seenPl.add(p.pid);
  const badge = p.host ? '👑' : p.spec ? '📺' : p.wait ? '⏳' : '';
  const dl = (p.pid.charCodeAt(p.pid.length - 1) % 10) / 10;
  return `<div class="pl${p.on ? '' : ' off'}${me ? ' me' : ''}${isNew ? ' new' : ''}${o.dim ? ' dim' : ''}" style="${pcol(p.av)}">${badge ? `<span class="badge">${badge}</span>` : ''}${o.kick ? `<button class="kick" data-pid="${esc(p.pid)}" data-name="${esc(p.name)}" title="Kick ${esc(p.name)}">✕</button>` : ''}<div style="animation-delay:-${dl}s" class="bob">${beanSVG(p.av)}</div><div class="nm">${esc(p.name)}${me ? ' (you)' : ''}</div><div class="sc">${p.on ? '' : '📴 offline · '}${p.score} pts</div>${o.tick ? '<span class="tick">✅</span>' : ''}</div>`;
}
function bindKicks(sel){
  $$(sel + ' [data-pid].kick, ' + sel + ' [data-kick]').forEach(b => b.onclick = async e => {
    e.stopPropagation();
    const pid = b.dataset.pid || b.dataset.kick, name = b.dataset.name || P(pid).name;
    if (await ask(`Kick ${esc(name)}?`, 'They get booted from this lobby and can’t rejoin it.', '👢 Kick', 'Cancel')) { send({ t: 'kick', pid }); sfx('boing'); }
  });
}
function scoreHTML(deltas){
  const ps = V.players.filter(p => !p.spec).slice().sort((a, b) => b.score - a.score);
  return `<div class="scores">${ps.map((p, i) => `<div class="srow"><div class="rk">${i === 0 && p.score > 0 ? '👑' : i + 1}</div>${beanSVG(p.av)}<div>${esc(p.name)}${p.pid === ME.pid ? ' <span class="muted small">(you)</span>' : ''}</div><div class="pt">${p.score}${deltas && deltas[p.pid] ? `<span class="d">+${deltas[p.pid]}</span>` : ''}</div></div>`).join('')}</div>`;
}
function joinURL(code){ return location.origin + location.pathname + '?room=' + code; }
function makeQR(url){
  const el = $('#qr'); if (!el) return; el.innerHTML = '';
  try { new QRCode(el, { text: url, width: 140, height: 140, colorDark: '#2b1d3a', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M }); } catch (e) { el.style.display = 'none'; }
}
function shareInvite(url){
  const text = `Join my ${V.mode === 'heads' ? 'Bean Heads' : V.mode === 'words' ? wsGameName() : V.mode === 'charades' ? 'Charades' : V.mode === 'cards' ? 'Bean Cards' : V.mode === 'hungry' ? 'Hungry Beans' : V.mode === 'party' ? 'Bean Party' : 'Suspicious Beans'} game! Room password: ${V.code}`;
  if (navigator.share) navigator.share({ title: 'Suspicious Beans', text, url }).catch(() => {}); else copyText(url);
}
function copyText(t){ (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('📋 Link copied!')).catch(() => toast(t)); }
async function confirmEnd(){
  if (await ask('🛑 End the lobby?', 'Everyone gets signed out and the scores are wiped.', 'End it', 'Keep playing')) { closeSheet(); send({ t: 'endlobby' }); }
}

/* ---------- answer phase ---------- */
function roundBanner(){
  const r = V.r;
  return `<div class="center" style="margin-top:6px"><span class="chip">Round ${r.n}</span> <span class="chip">LEVEL ${r.level} · ${lvlName(r.level)} ${lvlEmoji(r.level)}</span>${r.twist ? ` <span class="chip">${TWIST_SHORT[r.twist]}</span>` : ''}${r.room ? ' <span class="chip">🛋️ Same room</span>' : ''}</div>`;
}
function drawAnswer(){
  const r = V.r, me = V.me; UI.seenPl = new Set();
  let h = roundBanner();
  if (me.inR && me.ans == null) {
    const T = TYPES[r.type] || TYPES.w;
    h += `<div class="card center">
      <div class="shh">🤫 DON'T SHOW ANYONE THIS</div>
      <div class="qbox hid" id="qbox"><div class="qt">${esc(me.q)}</div><div class="cover">👀 Hide your screen, then tap</div></div>
      <div class="hint">${T[0]} Answer with ${T[1]}</div>
      <input id="ans" maxlength="40" placeholder="Type your answer…" autocomplete="off" value="${esc(UI.draft)}">
      <button class="btn pink big" id="sendAns" style="margin-top:12px">🔒 Lock it in</button>
      <div class="timer" data-ends="${r.ends}"></div>
      <p class="small muted">Nobody knows who the imposter is yet — not even the imposter. 😶</p>
    </div>`;
  } else if (me.inR) {
    h += `<div class="card center"><div class="big-emoji">🔒</div><h2>Answer locked in!</h2><p>You said: <b class="accent" style="font-size:20px">${esc(me.ans)}</b></p>
      <div class="qbox hid sm" id="qbox"><div class="qt">${esc(me.q)}</div><div class="cover">👀 Tap to peek at your question</div></div>
      <div class="timer" data-ends="${r.ends}"></div></div>`;
  } else {
    h += `<div class="card center"><div class="big-emoji wiggle">🤫</div><h2>Everyone's answering in secret…</h2>
      <p class="muted">${me.wait ? 'You joined mid-round — you’re in the next one!' : me.spec ? '' : V.isHost && !V.set.hostPlays ? 'You’re just hosting this round.' : 'Sit tight.'}</p><div class="timer big" data-ends="${r.ends}"></div></div>`;
  }
  h += `<div class="card"><h3>Who's done? <span id="doneCount" class="muted"></span></h3><div id="plist" class="plist" style="margin-top:8px"></div></div>`;
  $('#app').innerHTML = h;
  const qb = $('#qbox'); if (qb) qb.onclick = () => { qb.classList.toggle('hid'); sfx('pop'); };
  const inp = $('#ans');
  if (inp) {
    inp.oninput = () => UI.draft = inp.value;
    const go = () => { const t = inp.value.trim(); if (!t) { toast('Type an answer first ✍️'); inp.focus(); return; } if (send({ t: 'answer', text: t })) { UI.draft = ''; sfx('pop'); vib(30); } };
    $('#sendAns').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  }
}
function patchAnswer(){
  const inR = V.players.filter(p => p.inR);
  $('#doneCount').textContent = `${inR.filter(p => p.ans).length}/${inR.length}`;
  $('#plist').innerHTML = inR.map(p => plHTML(p, { tick: p.ans })).join('');
}

/* ---------- discussion ---------- */
function drawDiscuss(){
  const r = V.r;
  if (r.room) return drawRoomDiscuss();
  let h = `<div class="card qcard"><div class="lbl">The real question was</div><h2>${esc(r.q)}</h2></div>
  <div class="row" style="justify-content:center;gap:14px"><div class="timer big" data-ends="${r.ends}"></div>${V.me.inR ? `<button class="chip rolechip" id="roleChip">🫣 My role</button>` : ''}</div>
  <div class="answers" id="answers">${r.order.map((pid, i) => { const p = P(pid), a = r.answers.find(x => x.pid === pid); return `<div class="ans" data-pid="${esc(pid)}" style="${pcol(p.av)};animation-delay:${(i * .35).toFixed(2)}s">${beanSVG(p.av)}<div class="a">${esc(a ? a.a : '')}</div><div class="nm">${esc(p.name)}${pid === ME.pid ? ' (you)' : ''}</div></div>`; }).join('')}</div>
  <div class="card center" id="spot"></div>
  ${V.me.inR ? `<div class="center"><button class="btn big mint" id="readyBtn">🗳️ I'm ready to vote</button></div>` : ''}
  <p class="center small muted" id="readyCount"></p>`;
  $('#app').innerHTML = h;
  r.order.forEach((_, i) => setTimeout(() => sfx('flip'), i * 350));
  if ($('#roleChip')) $('#roleChip').onclick = () => roleModal(true);
  if ($('#readyBtn')) $('#readyBtn').onclick = () => { send({ t: 'ready', v: !V.me.ready }); sfx('click'); };
  UI.lastSpk = null;
  setTimeout(() => roleModal(false), Math.min(2500, r.order.length * 350 + 400));
}
/* same room: the real question flashes up privately, then vanishes */
function drawPeek(){
  const r = V.r, me = V.me;
  let h = roundBanner();
  if (me.inR && !me.seen) {
    const imp = me.role === 'imp';
    h += `<div class="card center"><div class="shh">🤫 KEEP YOUR SCREEN HIDDEN</div>
      <div class="big-emoji" style="margin-top:12px">${imp ? '😈' : '😇'}</div>
      <h2 style="color:${imp ? '#ff4b4b' : '#2fbf7f'}">${imp ? "YOU'RE THE IMPOSTER!" : "You're CREW"}</h2>
      ${imp ? `<p>Your question was:</p><div class="qmini">${esc(me.myQ)}</div><p>The <b>REAL</b> question everyone else got:</p>` : '<p>The question was:</p>'}
      <div class="qmini hot" style="font-size:24px">${esc(r.q)}</div>
      <p>Your answer: <b class="accent" style="font-size:20px">${esc(me.ans)}</b></p>
      <p class="small muted">${imp ? 'Memorise it — it disappears in a few seconds. Next, everyone takes a turn explaining why they put their answer, you too. Make yours sound like it fits. 🧢' : 'Next, everyone takes a turn explaining why they put their answer. ' + (r.impN > 1 ? r.impN + ' imposters' : 'One imposter') + ' answered a different question. Spot the answer that doesn’t fit!'}</p>
      <div class="timer" data-ends="${r.ends}"></div>
      <button class="btn mint big" id="seenBtn" style="margin-top:8px">✅ Got it — hide it</button></div>`;
  } else if (me.inR) {
    h += `<div class="card center"><div class="big-emoji">🙈</div><h2>Question hidden!</h2><p class="muted">Waiting for everyone to finish peeking… next, you turn your screen around.</p><div class="timer" data-ends="${r.ends}"></div></div>`;
  } else {
    h += `<div class="card center"><div class="big-emoji wiggle">👀</div><h2>Everyone's peeking at the real question…</h2><p class="muted">Screens down! The debate starts in a moment.</p><div class="timer big" data-ends="${r.ends}"></div></div>`;
  }
  h += `<p class="center muted" id="doneCount"></p>`;
  $('#app').innerHTML = h;
  if ($('#seenBtn')) $('#seenBtn').onclick = () => { send({ t: 'seen' }); sfx('pop'); };
}
function patchPeek(){
  const inR = V.players.filter(p => p.inR);
  $('#doneCount').textContent = `${inR.filter(p => p.seen).length}/${inR.length} done peeking`;
}
/* same room: your phone shows only YOUR answer, huge, for turning around */
function drawRoomDiscuss(){
  const r = V.r, me = V.me;
  let h;
  if (me.inR) {
    // nothing but the timer and your answer: turn the phone around and explain
    const p = P(ME.pid), txt = String(me.ans || ''), len = [...txt].length;
    // fill the screen: fit by area (it wraps), but never let the longest word overflow
    const longest = Math.max(1, ...txt.split(/\s+/).map(w => [...w].length));
    const W = Math.min(innerWidth, 900) - 32, Hh = Math.max(240, innerHeight - 220);
    const fs = Math.round(Math.max(34, Math.min(180, W / (0.62 * longest), Math.sqrt(0.45 * W * Hh / (0.58 * Math.max(1, len))))));
    h = `<div class="roomshow" style="background:${COLORS[validAv(p.av).c]}"><div class="timer" data-ends="${r.ends}"></div><div class="giant" style="font-size:${fs}px">${esc(txt)}</div></div>`;
  } else {
    h = `<div class="center"><div class="timer big" data-ends="${r.ends}"></div></div>
      <div class="card center"><div class="big-emoji wiggle">🗣️</div><h2>Debate time!</h2><p class="muted">Everyone's showing their answer on their phone and taking a turn to explain why they put it. Then accuse away.</p></div>
      <p class="center small muted">When the timer runs out, voting starts.</p>`;
  }
  $('#app').innerHTML = h;
  UI.lastSpk = null;
}
function patchDiscuss(){
  const r = V.r, spk = r.spk >= 0 ? r.order[r.spk] : null;
  $$('#answers .ans').forEach(el => el.classList.toggle('spk', el.dataset.pid === spk));
  if (spk !== UI.lastSpk) { if (UI.lastSpk !== null) sfx('ding'); UI.lastSpk = spk; }
  let s;
  if (spk) {
    const p = P(spk), mine = spk === ME.pid;
    const turns = r.order.map((id, i) => `<span class="chip ${i < r.spk ? 'done' : i === r.spk ? 'now' : ''}">${i < r.spk ? '✅' : i === r.spk ? '🎤' : '⏳'} ${esc(P(id).name)}${id === ME.pid ? ' (you)' : ''}</span>`).join('');
    s = `<div class="lbl">🎤 Turn ${r.spk + 1} of ${r.order.length} · everyone explains their answer</div>
      <h2>${mine ? 'YOUR TURN! Why did you put that?' : `${esc(p.name)}, why did you put that?`}</h2>
      <p class="small muted">${mine ? 'Tell everyone why you picked your answer, then tap done.' : 'Everyone takes a turn, crew and imposters alike. Ask them questions!'}</p>
      <div class="turns">${turns}</div>`;
    if (mine) s += `<button class="btn mint" id="doneBtn" style="margin-top:12px">✅ I'm done explaining</button>`;
    else if (V.isHost) s += `<button class="btn sm white" id="doneBtn" style="margin-top:12px">⏭ Next person</button>`;
  } else s = `<div class="lbl">🔥 Open floor</div><h2>Everyone's explained. Now argue it out!</h2><p class="small muted">Point fingers. Ask questions. Trust no bean.</p>`;
  if ($('#spot')) $('#spot').innerHTML = s;
  if ($('#doneBtn')) $('#doneBtn').onclick = () => { send({ t: 'done' }); sfx('click'); };
  const inR = V.players.filter(p => p.inR), rd = inR.filter(p => p.rdy).length;
  if ($('#readyCount')) $('#readyCount').textContent = `${rd}/${inR.length} ready to vote — when everyone’s ready, voting starts early`;
  const b = $('#readyBtn'); if (b) { b.textContent = V.me.ready ? '✋ Wait, I’m not ready' : '🗳️ I’m ready to vote'; b.className = 'btn big ' + (V.me.ready ? 'white' : 'mint'); }
}
function roleModal(force){
  const r = V.r, me = V.me; if (!me.inR || !me.role || !r) return;
  const k = V.code + ':' + V.round;
  if (!force && UI.roleShown[k]) return; UI.roleShown[k] = 1;
  if (V.phase !== 'discuss' && !force) return;
  if (me.role === 'imp') modal(`<div class="lbl">🤫 private — don't show anyone</div><div class="big-emoji">😈</div><h2 style="color:#ff4b4b">YOU'RE THE IMPOSTER!</h2>
    <p>Your question was different:</p><div class="qmini">${esc(me.myQ)}</div><p>Everyone else got:</p><div class="qmini hot">${esc(r.q)}</div>
    <p class="small muted">Everyone explains why they put their answer, you too. Make yours sound like it fits the real question. Lie. Smile. Blame someone. 🧢</p><button class="btn pink full" data-close>😏 I got this</button>`);
  else modal(`<div class="lbl">🤫 private</div><div class="big-emoji">😇</div><h2 style="color:#2fbf7f">You're CREW</h2>
    <p>You got the real question. ${r.impN > 1 ? `${r.impN} imposters` : 'One imposter'} answered something else… and now they know the real question too.</p>
    <p class="small muted">Everyone takes a turn explaining why they put their answer. Find the one that doesn’t fit!</p><button class="btn mint full" data-close>🕵️ Let's catch them</button>`);
  if (!force) { sfx(me.role === 'imp' ? 'boing' : 'ding'); vib(me.role === 'imp' ? [60, 40, 60] : 40); }
}

/* ---------- vote ---------- */
function drawVote(){
  const r = V.r, me = V.me; UI.voteSel = []; UI.seenPl = new Set();
  const need = Math.min(r.impN, Math.max(1, r.order.length - 1));
  let h = `<div class="card center"><h2>🔪 Who's the imposter?</h2><p class="muted">${need > 1 ? `Pick ${need} suspects.` : 'Pick one suspect.'} You can’t vote for yourself. Imposters vote too 😈</p><div class="timer big" data-ends="${r.ends}"></div><p class="small muted">The real question: ${esc(r.q)}</p></div>`;
  if (me.inR && !me.vote) {
    h += `<div class="vgrid">${r.order.filter(id => id !== ME.pid).map(pid => { const p = P(pid), a = r.answers.find(x => x.pid === pid); return `<button class="vopt" data-pid="${esc(pid)}" style="${pcol(p.av)}">${beanSVG(p.av)}<div class="nm">${esc(p.name)}</div><div class="a">“${esc(a ? a.a : '')}”</div></button>`; }).join('')}</div>
    <button class="btn big pink" id="lockVote" disabled>🔒 Lock in vote</button>`;
  } else if (me.inR) {
    h += `<div class="card center"><div class="big-emoji">🗳️</div><h2>Vote locked!</h2><p>You voted for <b>${me.vote.map(id => esc(P(id).name)).join(' & ')}</b>. No take-backs.</p></div>`;
  } else h += `<div class="card center"><div class="big-emoji wiggle">🗳️</div><h2>The beans are voting…</h2></div>`;
  h += `<div class="card"><h3>Votes in <span id="doneCount" class="muted"></span></h3><div id="plist" class="plist" style="margin-top:8px"></div></div>`;
  $('#app').innerHTML = h;
  $$('.vopt').forEach(b => b.onclick = () => {
    const id = b.dataset.pid, i = UI.voteSel.indexOf(id);
    if (i >= 0) UI.voteSel.splice(i, 1); else { UI.voteSel.push(id); if (UI.voteSel.length > need) UI.voteSel.shift(); }
    $$('.vopt').forEach(x => x.classList.toggle('sel', UI.voteSel.includes(x.dataset.pid)));
    $('#lockVote').disabled = UI.voteSel.length !== need; sfx('click');
  });
  if ($('#lockVote')) $('#lockVote').onclick = () => { if (send({ t: 'vote', ids: UI.voteSel })) { sfx('thud'); vib(40); } };
}
function patchVote(){
  const inR = V.players.filter(p => p.inR);
  $('#doneCount').textContent = `${inR.filter(p => p.voted).length}/${inR.length}`;
  $('#plist').innerHTML = inR.map(p => plHTML(p, { tick: p.voted })).join('');
}

/* ---------- the big reveal ---------- */
function drawReveal(){
  const r = V.r, rv = r.rv;
  const ids = r.order.length ? r.order : Object.keys(rv.tally);
  $('#app').innerHTML = `
  <div class="card stage" id="stage">
    <h2 class="center" id="stTitle">📊 Counting the votes…</h2>
    <div class="bars" id="bars">${ids.map(pid => { const p = P(pid); return `<div class="bar" data-pid="${esc(pid)}">${beanSVG(p.av)}<div class="nm">${esc(p.name)}</div><div class="track"><div class="fill"></div></div><div class="cnt">0</div></div>`; }).join('')}</div>
    <div class="lineup hidden" id="lineup">${ids.map(pid => { const p = P(pid); return `<div class="sus" data-pid="${esc(pid)}"><span class="tag"></span><div class="bw">${beanSVG(p.av)}</div><div class="bomb">💣</div><div class="nm">${esc(p.name)}</div></div>`; }).join('')}</div>
    <div id="verdict"></div>
    <button class="skipA" id="skipA">⏩ skip animation</button>
  </div>
  <div id="after" class="hidden">${afterHTML()}</div>`;
  $('#skipA').onclick = () => UI.anim && UI.anim.skip();
  bindAfter();
  runReveal();
}
function afterHTML(){
  const r = V.r, rv = r.rv, me = V.me, myD = rv.deltas[ME.pid];
  let h = `<div class="card center"><div class="lbl">The imposter's question</div><h3>${esc(rv.impQ)}</h3><div class="lbl" style="margin-top:10px">The crew's question</div><h3>${esc(rv.crewQ)}</h3></div>`;
  if (myD != null) h += `<div class="card center"><div class="lbl">Your round</div><div class="pts">+${myD}</div>${rv.lucky.includes(ME.pid) ? '<div class="small">🍀 Lucky Coin ×1.5</div>' : ''}${r.twist === 'double' ? '<div class="small">💰 Double points round</div>' : ''}${starHTML(true)}</div>`;
  if (me.drop) h += `<div class="card center" id="lootCard"><div class="loot"><button class="lootbox" id="lootBtn">🎁</button><b>You found loot! Tap to open</b></div></div>`;
  if (rv.dare) h += `<div class="card dare center"><div class="lbl">🎲 Dare time for</div><h2>${esc(P(rv.dare.pid).name)}${rv.dare.pid === ME.pid ? ' (YOU 😬)' : ''}</h2><p class="dtext">${esc(rv.dare.text)}</p></div>`;
  if (rv.awards.length) h += `<div class="card"><h3>🏅 Awards</h3><div class="awards">${rv.awards.map(a => `<div class="aw" style="${pcol(P(a.pid).av)}">${beanSVG(P(a.pid).av)}<div><b>${a.e} ${a.t}</b><div class="small muted">${esc(P(a.pid).name)}</div></div></div>`).join('')}</div></div>`;
  h += `<div class="card"><h3>🏆 Scores</h3>${scoreHTML(rv.deltas)}</div>`;
  const vb = Object.entries(rv.votesBy);
  h += `<details class="card"><summary>🕵️ Who voted for who</summary><div class="vby">${vb.length ? vb.map(([v, ts]) => `<div>${esc(P(v).name)} ${rv.dbl.includes(v) ? '🎯×2' : ''} ➜ ${ts.map(t => `<b>${esc(P(t).name)}</b>${rv.imps.includes(t) ? ' 😈' : ''}`).join(' & ')}</div>`).join('') : '<div class="muted">Nobody voted 🙄</div>'}</div></details>`;
  if (V.isHost) h += `<button class="btn big pink" id="nextBtn">▶ Next round — Level ${V.nextLevel} ${lvlEmoji(V.nextLevel)}</button>
    <div class="row" style="margin-top:12px"><button class="btn grow white" id="lobbyBtn">🏠 Back to lobby</button><button class="btn grow red" id="endBtn2">🛑 End lobby</button></div>`;
  else h += `<p class="center muted">⏳ Waiting for the host to start the next round…</p>`;
  return h;
}
function starHTML(after){
  const n = V.me.stars || 0, g = V.me.starGain || 0, amImp = !!(V.r && V.r.rv && (V.r.rv.imps || []).includes(ME.pid));
  const meter = '⭐'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));
  let line = `${3 - n} more ⭐ until a guaranteed loot box`;
  if (after) line = (g ? `+${g} ⭐ for ${amImp ? 'escaping' : 'a correct vote'}! ` : 'No stars this round. ') + (V.me.drop ? 'You found loot! 🎁' : line);
  return `<div style="margin-top:10px"><div class="lbl">Loot meter</div><div class="stars">${meter}</div><div class="small">${line}</div></div>`;
}
function bindAfter(){
  if ($('#nextBtn')) $('#nextBtn').onclick = () => { sfx('pop'); send({ t: 'next' }); };
  if ($('#lobbyBtn')) $('#lobbyBtn').onclick = () => send({ t: 'tolobby' });
  if ($('#endBtn2')) $('#endBtn2').onclick = confirmEnd;
  if ($('#lootBtn')) $('#lootBtn').onclick = () => {
    const b = $('#lootBtn'); if (b.classList.contains('open')) return;
    b.classList.add('open'); sfx('drum');
    setTimeout(() => {
      const id = V.me.drop, p = PERKS[id], rr = RAR[p.r];
      $('#lootCard').innerHTML = `<div class="lbl">You got</div><div class="perkcard ${p.r} reveal-in" style="max-width:260px;margin:8px auto"><div class="pe">${p.e}</div><div class="pn">${p.n}</div><span class="rar" style="background:${rr.c}">${rr.l}</span><div class="pd">${p.d}</div></div><p class="small muted">Added to your 🎒. Use it in any round of this lobby. Perks vanish when the lobby ends.</p>`;
      sfx('loot'); if (p.r === 'epic' || p.r === 'legendary') { confetti(220); sfx('fanfare'); } else confetti(60);
    }, 1300);
  };
}
function runReveal(){
  const r = V.r, rv = r.rv, key = rv.at;
  if (UI.anim) UI.anim.cancel();
  const timers = []; const ev = [];
  const A = { key, cancel(){ timers.forEach(clearTimeout); }, skip(){ A.cancel(); ev.forEach(e => { if (!e.done) { e.done = true; e.f(false); } }); } };
  UI.anim = A;
  const counts = {}; Object.keys(rv.tally).forEach(id => counts[id] = 0);
  const raw = {}; rv.seq.forEach(([, t, w]) => raw[t] = (raw[t] || 0) + w);
  const maxRaw = Math.max(1, ...Object.values(raw));
  const title = t => { const el = $('#stTitle'); if (el) { el.textContent = t; el.classList.remove('reveal-in'); void el.offsetWidth; el.classList.add('reveal-in'); } };
  const bar = id => $(`#bars .bar[data-pid="${CSS.escape(id)}"]`);
  const sus = id => $(`#lineup .sus[data-pid="${CSS.escape(id)}"]`);
  const fly = (el, txt) => { if (!el) return; const s = document.createElement('div'); s.className = 'flytxt'; s.textContent = txt; s.style.right = '50px'; s.style.top = '0'; el.style.position = 'relative'; el.appendChild(s); setTimeout(() => s.remove(), 1300); };
  const setBar = (id, live, txt) => {
    const b = bar(id); if (!b) return;
    b.querySelector('.fill').style.width = (Math.max(0, counts[id]) / maxRaw * 100) + '%';
    b.querySelector('.cnt').textContent = Math.max(0, counts[id]);
    if (live) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    if (txt) fly(b, txt);
  };
  let t = 700;
  ev.push({ at: 0, f: live => { if (live) sfx('drum'); } });
  const STEP = rv.seq.length > 12 ? 420 : 640;
  rv.seq.forEach(([, tg, w]) => { ev.push({ at: t, f: live => { counts[tg] += w; setBar(tg, live, w > 1 ? '🎯×2' : ''); if (live) { sfx('thud'); vib(20); } } }); t += STEP; });
  if (!rv.seq.length) { ev.push({ at: t, f: () => title('🙄 Nobody voted?!') }); t += 1400; }
  t += 400;
  Object.entries(rv.blocked).forEach(([id, n]) => {
    ev.push({ at: t, f: live => { counts[id] -= n; setBar(id, live, rv.veto.includes(id) ? '🛡️ VETO!' : '🧄 −1'); title(rv.veto.includes(id) ? `🛡️ ${P(id).name} used a GOLDEN VETO!` : `🧄 ${P(id).name}'s garlic breath blocked a vote!`); if (live) sfx('whoosh'); } });
    t += 1500;
  });
  ev.push({ at: t, f: live => {
    const mx = Math.max(0, ...Object.values(counts));
    if (mx > 0) { $$('#bars .bar').forEach(b => b.classList.toggle('top', counts[b.dataset.pid] === mx)); title(`😬 Most sus: ${Object.keys(counts).filter(k => counts[k] === mx).map(k => P(k).name).join(' & ')}`); }
    else title('🤷 No suspects… awkward');
    if (live) sfx('thud');
  } });
  t += 2800;
  ev.push({ at: t, f: live => { $('#bars').classList.add('hidden'); $('#lineup').classList.remove('hidden'); title('💣 Fuses lit! Innocent beans fizzle… imposters go BOOM'); if (live) sfx('whoosh'); } });
  t += 2400;
  rv.early.forEach(id => { ev.push({ at: t, f: live => { const s = sus(id); if (s) { s.classList.add('safe'); s.querySelector('.tag').textContent = '😮‍💨 INNOCENT'; } if (live) sfx('phew'); } }); t += 1500; });
  const finalN = rv.imps.length + rv.late.length;
  ev.push({ at: t, f: () => { title(rv.imps.length > 1 ? `❓ ${rv.imps.length} of these ${finalN} are imposters…` : `❓ One of these ${finalN} is the imposter…`); $$('#lineup .sus:not(.safe)').forEach(e => e.classList.add('tense')); } });
  let hb = t + 500, gap = 950;
  while (hb < t + 5400) { ev.push({ at: hb, f: live => { if (live) { sfx('heart'); vib(35); const st = $('#stage'); if (st) { st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake'); } } } }); hb += gap; gap = Math.max(240, gap * .78); }
  t += 5800;
  rv.late.forEach(id => ev.push({ at: t, f: live => { const s = sus(id); if (s) { s.classList.remove('tense'); s.classList.add('safe'); s.querySelector('.tag').textContent = '😇 NOT THEM!'; } if (live) sfx('phew'); } }));
  t += 1300;
  ev.push({ at: t, f: live => {
    rv.imps.forEach(id => { const s = sus(id); if (!s) return; s.classList.remove('tense'); s.classList.add('evil'); s.querySelector('.bw').innerHTML = beanSVG(P(id).av, { evil: true }); s.querySelector('.tag').textContent = '😈 IMPOSTER'; if (live) { const b = document.createElement('div'); b.className = 'boomfx'; b.textContent = '💥'; s.appendChild(b); setTimeout(() => b.remove(), 900); } });
    title(rv.imps.length > 1 ? '😈 THE IMPOSTERS!' : '😈 THE IMPOSTER!');
    if (live) { sfx('boom'); vib([90, 40, 220]); flash(); const st = $('#stage'); if (st) { st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake'); } }
  } });
  t += 1800;
  ev.push({ at: t, f: live => verdict(live) });
  t += 2300;
  ev.push({ at: t, f: live => { const a = $('#after'); if (a) a.classList.remove('hidden'); const sk = $('#skipA'); if (sk) sk.remove(); claimDrop(); if (live && a) a.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  const elapsed = hostNow() - rv.at;
  for (const e of ev) {
    if (e.at <= elapsed) { e.done = true; e.f(false); }
    else timers.push(setTimeout(() => { if (UI.anim !== A || e.done || !$('#stage')) return; e.done = true; e.f(true); }, e.at - elapsed));
  }
}
function verdict(live){
  const rv = V.r.rv, all = rv.caught.length === rv.imps.length, none = rv.caught.length === 0;
  const amImp = rv.imps.includes(ME.pid), inR = V.me.inR;
  let txt, cls, sub;
  if (all) { txt = rv.imps.length > 1 ? '🚔 ALL CAUGHT!' : '🚔 CAUGHT!'; cls = 'win'; sub = 'The crew sniffed out the bad bean' + (rv.imps.length > 1 ? 's' : '') + '.'; }
  else if (none) { txt = '🏃💨 GOT AWAY!'; cls = 'lose'; sub = 'The imposter' + (rv.imps.length > 1 ? 's' : '') + ' fooled you all. Ouch.'; }
  else { txt = '😬 ONE ESCAPED!'; cls = 'mid'; sub = 'You caught some… but not all.'; }
  let mine = null;
  if (inR) mine = amImp ? !rv.caught.includes(ME.pid) : all;
  if (inR && amImp) sub = mine ? 'You fooled them. Absolute menace. 😎' : 'You got caught red-handed. 🫵';
  const el = $('#verdict'); if (el) el.innerHTML = `<div class="verdict ${cls}">${txt}<small>${esc(sub)}</small></div>`;
  if (!live) return;
  if (mine === true || (mine === null && all)) { sfx('fanfare'); confetti(); }
  else if (mine === false) sfx('sad');
  else sfx('ding');
}
function claimDrop(){
  const k = V.code + ':' + V.round; if (UI.claimed.includes(k)) return;
  UI.claimed.push(k); LS.set('claimed', UI.claimed.slice(-200));
  if (V.me.inR) {
    const rv = V.r.rv, st = LS.get('stats', { g: 0, w: 0, i: 0 }), amImp = rv.imps.includes(ME.pid);
    st.g++; if (amImp) st.i++;
    if (amImp ? !rv.caught.includes(ME.pid) : rv.caught.length === rv.imps.length) st.w++;
    LS.set('stats', st);
  }
  renderDock();
}

/* ---------- dock, sheets, modals ---------- */
function renderDock(){
  const d = $('#dock');
  if (!inRoom() || !V || (V.mode === 'mature' && !H.S && !LS.get('adult', false))) { d.innerHTML = ''; return; }
  const ph = V.phase; let h = '';
  if (V.isHost && ph !== 'lobby') h += `<button class="btn sm purple" id="dAdmin">👑</button>`;
  if (!V.me.spec && !NO_PERKS.includes(V.mode) && !document.body.classList.contains('showmode')) h += `<button class="btn sm white" id="dBag">🎒 ${bag().length}</button>`;
  if ((ph === 'vote' || ph === 'reveal' || ph === 'hres' || ph === 'wres' || ph === 'cres' || ph === 'kplay' || ph === 'kfin' || ph === 'kres' || ph === 'gplay' || ph === 'gres' || ph === 'pplay' || ph === 'pres' || ((ph === 'discuss' || ph === 'hplay' || (ph === 'cplay' && !V.me.act)) && !(V.r && V.r.room))) && !V.me.spec) h += REACTS[V.mode].map(e => `<button class="rx" data-e="${e}">${e}</button>`).join('');
  if (!h) { d.innerHTML = ''; return; }
  const many = h.split('class="rx"').length > 9 || V.mode === 'party';          // nine emojis have to shrink a little to fit on a phone
  d.innerHTML = `<div class="in${many ? ' many' : ''}${many && V.isHost ? ' crown' : ''}">${h}</div>`;
  if ($('#dBag')) $('#dBag').onclick = () => bagSheet();
  if ($('#dAdmin')) $('#dAdmin').onclick = () => adminSheet();
  $$('#dock .rx').forEach(b => b.onclick = () => { send({ t: 'react', e: b.dataset.e }); });
}
function sheet(html){ $('#sheet').innerHTML = `<button class="sheetX" id="sheetX">✕</button>` + html; const w = $('#sheetWrap'); w.classList.remove('hidden'); w.onclick = e => { if (e.target === w) closeSheet(); }; $('#sheetX').onclick = closeSheet; }
function closeSheet(){ $('#sheetWrap').classList.add('hidden'); }
function modal(html, opts = {}){ $('#modal').innerHTML = html; const w = $('#modalWrap'); w.classList.remove('hidden'); w.onclick = e => { if (e.target === w && !opts.sticky) closeModal(); }; $$('#modal [data-close]').forEach(b => b.onclick = closeModal); }
function closeModal(){ $('#modalWrap').classList.add('hidden'); $('#modal').innerHTML = ''; }
function modalMsg(title, html){ modal(`<h2>${title}</h2><p>${html}</p><button class="btn pink full" data-close style="margin-top:12px">OK</button>`); }
function ask(title, text, yes, no){
  return new Promise(res => {
    modal(`<h2>${title}</h2><p>${text}</p><div class="row" style="margin-top:14px"><button class="btn white grow" id="askNo">${no || 'Cancel'}</button><button class="btn pink grow" id="askYes">${yes || 'Yes'}</button></div>`);
    $('#askNo').onclick = () => { closeModal(); res(false); }; $('#askYes').onclick = () => { closeModal(); res(true); };
  });
}
function toast(msg, big){
  const box = $('#toasts'), el = document.createElement('div');
  el.className = 'toast' + (big ? ' big' : ''); el.textContent = msg; box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 450); }, big ? 3400 : 2700);
}
function floatReact(e, pid){
  const el = document.createElement('div'); el.className = 'floater';
  el.style.left = (6 + ri(82)) + '%'; el.style.setProperty('--rot', (ri(50) - 25) + 'deg');
  el.innerHTML = `${esc(e)}<small>${esc(P(pid).name)}</small>`;
  $('#floaters').appendChild(el); setTimeout(() => el.remove(), 2700);
}
function adminSheet(){
  const skip = { answer: '⏭ Stop waiting — show the answers now', peek: '⏭ Hide the question — start the debate now', discuss: '⏭ End the discussion — start voting', vote: '⏭ Close the vote — reveal now', hclue: '⏭ Stop waiting — start the turns now', hplay: '⏭ Skip this player’s turn', wpick: '⏭ Stop waiting — let the game pick the letters', wplay: V.r && V.r.game === 'chain' ? '⏭ Skip this player (they’re out)' : '⏭ End this round now (nobody wins)', kplay: '⏭ Skip this player (they pick a card)', kfin: '⏭ Turn the last card over now', gplay: '⏭ Skip this player’s turn', pplay: '⏭ Move on to the next part now', cready: '⏭ Skip this actor — next bean', cplay: '⏭ End this turn now' }[V.phase];
  sheet(`<h2>👑 Host controls</h2><p class="small muted">You're playing too, so nothing here shows you secret info.</p>
    ${skip ? `<button class="btn full blue" id="aSkip" style="margin-top:8px">${skip}</button>` : ''}
    <h3 style="margin-top:16px">Beans</h3>
    <div id="alist">${V.players.filter(p => p.pid !== V.hostPid).map(p => `<div class="arow">${beanSVG(p.av)}<span class="grow">${esc(p.name)} ${p.on ? '' : '📴'} ${p.spec ? '📺' : ''}</span><button class="btn sm red" data-kick="${esc(p.pid)}" data-name="${esc(p.name)}">👢 Kick</button></div>`).join('') || '<p class="muted">Nobody else is here.</p>'}</div>
    <button class="btn full white" id="aLobby" style="margin-top:16px">🏠 Cancel round → back to lobby</button>
    <button class="btn full red" id="aEnd" style="margin-top:10px">🛑 End lobby for everyone</button>`);
  if ($('#aSkip')) $('#aSkip').onclick = async () => { if (await ask('Skip ahead?', 'Anyone who hasn’t finished gets skipped.', '⏭ Skip', 'Wait')) { send({ t: 'skip' }); closeSheet(); } };
  bindKicks('#alist');
  $('#aLobby').onclick = async () => { if (await ask('Cancel this round?', 'Nobody scores for it. Back to the lobby.', '🏠 Back to lobby', 'Keep playing')) { send({ t: 'tolobby' }); closeSheet(); } };
  $('#aEnd').onclick = confirmEnd;
}
function bagSheet(){
  const b = bag(), counts = {}; b.forEach(id => counts[id] = (counts[id] || 0) + 1);
  const ids = Object.keys(PERKS).filter(id => counts[id]);
  const canUse = id => V && V.me && V.me.inR && V.r && !V.me.perk && !UI.pendingPerk && PERKS[id].ph.includes(V.phase) && (PERKS[id].g || 'sus') === (V.mode === 'heads' ? 'heads' : 'sus');
  let note = '';
  if (!inRoom() || !V) note = `<p class="small">🎒 Perks only exist inside a lobby. Join or host one and you start with 1 free perk; win rounds to earn more. When the lobby ends, they’re gone.</p>`;
  else if (V.me && V.me.inR && V.me.perk) note = `<p class="small">✅ You used ${PERKS[V.me.perk].e} ${PERKS[V.me.perk].n} this round. One perk per round!</p>`;
  else if (!V || !V.r) note = `<p class="small muted">Perks can be used during a round. Each one says when.</p>`;
  sheet(`<h2>🎒 Your perks</h2><p class="small muted">Small sneaky advantages. One per round. They only last for this lobby.</p>${note}
    ${ids.length ? `<div class="perkgrid">${ids.map(id => { const p = PERKS[id], rr = RAR[p.r]; return `<div class="perkcard ${p.r}"><span class="cnt">${counts[id]}</span><div class="pe">${p.e}</div><div class="pn">${p.n}</div><span class="rar" style="background:${rr.c}">${rr.l}</span><div class="pd">${p.d}<br><i>${p.g === 'heads' ? 'For 🧠 Bean Heads, before your turn ends' : 'When: ' + p.ph.map(x => ({ answer: 'answering', discuss: 'discussion', vote: 'voting' })[x]).join(' / ')}</i></div>${canUse(id) ? `<button class="btn sm pink" data-use="${id}">Use it</button>` : ''}</div>`; }).join('')}</div>`
      : `<div class="center" style="padding:20px"><div class="big-emoji">🕸️</div><p>Empty! Win rounds to find loot.</p></div>`}
    <h3 style="margin-top:18px">How to get more</h3>
    <p class="small">Win rounds to fill your ⭐ loot meter: a correct vote = 1 star, escaping as the imposter = 2 stars. <b>3 stars = a guaranteed loot box.</b> Every win also has a small chance of a surprise bonus drop. Imposter boxes and Level 4+ boxes roll luckier. In 🧠 Bean Heads, winning a round = 1 star.</p>${V && V.me && !V.me.spec && inRoom() ? `<div class="center">${starHTML(false)}</div>` : ''}
    <div class="odds">${Object.values(RAR).map(r => `<div style="border-color:${r.c}"><b style="color:${r.c}">${r.l}</b><br>${r.p}%</div>`).join('')}</div>
    ${V && !V.isHost && inRoom() ? `<button class="btn full white" id="bagLeave" style="margin-top:18px">🚪 Leave this lobby</button>` : ''}`);
  $$('[data-use]').forEach(btn => btn.onclick = () => usePerkUI(btn.dataset.use));
  if ($('#bagLeave')) $('#bagLeave').onclick = async () => { if (await ask('Leave the lobby?', 'You can rejoin with the room password.', '🚪 Leave', 'Stay')) { send({ t: 'leave' }); setTimeout(() => { leaveRoom(); render(); }, 300); } };
}
function usePerkUI(id){
  const p = PERKS[id];
  if (p.tg) {
    const opts = V.players.filter(x => x.inR && x.pid !== ME.pid);
    sheet(`<h2>${p.e} ${p.n}</h2><p>Who goes in the hot seat?</p><div class="tgt">${opts.map(x => `<button class="vopt" data-t="${esc(x.pid)}">${beanSVG(x.av)}<div class="nm">${esc(x.name)}</div></button>`).join('')}</div>`);
    $$('[data-t]').forEach(b => b.onclick = () => { UI.pendingPerk = id; send({ t: 'perk', id, target: b.dataset.t }); closeSheet(); setTimeout(() => { UI.pendingPerk = null; }, 5000); });
    return;
  }
  UI.pendingPerk = id; send({ t: 'perk', id }); closeSheet(); setTimeout(() => { UI.pendingPerk = null; }, 5000);
}
function avatarSheet(inLobby){
  const draw = () => {
    const a = ME.av;
    sheet(`<h2>🎨 Your bean</h2><div class="center">${beanSVG(a, { cls: 'mascot' })}</div>
      <div class="lbl">Name</div><input id="avName" maxlength="14" value="${esc(ME.name)}" style="margin-bottom:12px">
      <div class="lbl">Colour</div><div class="swatches" style="margin:6px 0 14px">${COLORS.map((c, i) => `<button class="sw${a.c === i ? ' on' : ''}" data-k="c" data-v="${i}" style="background:${c}"></button>`).join('')}</div>
      <div class="lbl">Hat</div><div class="opts">${HATS.map((_, i) => `<button class="opt${a.h === i ? ' on' : ''}" data-k="h" data-v="${i}">${beanSVG(Object.assign({}, a, { h: i }))}</button>`).join('')}</div>
      <div class="lbl">Eyes</div><div class="opts">${EYES.map((_, i) => `<button class="opt${a.e === i ? ' on' : ''}" data-k="e" data-v="${i}">${beanSVG(Object.assign({}, a, { e: i }))}</button>`).join('')}</div>
      <div class="lbl">Mouth</div><div class="opts">${MOUTHS.map((_, i) => `<button class="opt${a.m === i ? ' on' : ''}" data-k="m" data-v="${i}">${beanSVG(Object.assign({}, a, { m: i }))}</button>`).join('')}</div>
      <button class="btn pink full" id="avDone">Looking good ✨</button>`);
    $$('#sheet [data-k]').forEach(b => b.onclick = () => { ME.av = Object.assign({}, ME.av, { [b.dataset.k]: +b.dataset.v }); LS.set('av', ME.av); sfx('pop'); const sc = $('#sheet').scrollTop; draw(); $('#sheet').scrollTop = sc; });
    $('#avName').oninput = e => { ME.name = cleanName(e.target.value); LS.set('name', ME.name); };
    $('#avDone').onclick = () => {
      closeSheet();
      if (inRoom() && V) send({ t: 'profile', name: ME.name, av: ME.av });
      else { lastKey = ''; render(); }
    };
  };
  draw();
}
function howSheet(){
  sheet(`<h2>❓ How to play</h2><ol class="steps">
    <li><b class="n">1</b><div>👑 One person taps <b>Host</b> and enters the admin password. They get a 5-letter <b>room password</b> (and a QR code).</div></li>
    <li><b class="n">2</b><div>📱 Everyone else opens this site on their own phone and types the room password. A laptop or TV can join as a big screen.</div></li>
    <li><b class="n">3</b><div>🤫 Everyone gets the same secret question… except the <b>imposter(s)</b>, who get a different one. Nobody knows who’s who — not even the imposter!</div></li>
    <li><b class="n">4</b><div>✍️ Type a short answer. When everyone’s in, the <b>real question</b> and <b>all answers</b> appear. Now the imposter knows they’re the imposter…</div></li>
    <li><b class="n">5</b><div>🎤 Everyone takes a turn explaining WHY they put their answer, crew and imposters alike. Imposters: make yours sound like it fits.</div></li>
    <li><b class="n">6</b><div>🗳️ Vote for who you think got the different question. Imposters vote too.</div></li>
    <li><b class="n">7</b><div>💣 The reveal: vote count first, then the fuse lineup. Innocent beans fizzle out… imposters go BOOM.</div></li>
    <li><b class="n">8</b><div>⭐ Win rounds to fill your loot meter. 3 stars = a loot box with a perk you can use for the rest of that lobby (perks vanish when the lobby ends). Legendary ones are super rare.</div></li>
    <li><b class="n">🛋️</b><div><b>Same room mode:</b> answers aren’t shown on the site. After everyone locks in, the real question flashes up on your phone for a few seconds (imposters find out here), then it vanishes and your phone shows just your answer, huge. Turn your screen around and debate until the timer runs out.</div></li>
    <li><b class="n">9</b><div>📈 Every couple of rounds the level goes up: the two questions get closer and sneakier, timers get shorter, and twists appear.</div></li></ol>
    <div class="card small"><b>How many imposters?</b> 3–5 beans → 1 · 6–8 → 2 · 9–11 → 3 · 12+ → 4 (the host can change it).<br><br>
    <b>Scoring:</b> crew get +100 for each correct vote and +50 per imposter caught. Imposters get +50 for every bean they fool and +200 for escaping. Higher levels multiply points.</div>`);
}

/* ---------- timers & wake lock ---------- */
function ticker(){
  const now = hostNow();
  $$('[data-ends]').forEach(el => { const s = Math.max(0, Math.ceil((+el.dataset.ends - now) / 1000)); el.textContent = '⏱ ' + fmtTime(s); el.classList.toggle('hurry', s <= 10 && s > 0); });
  if (V && V.r && ['answer', 'peek', 'discuss', 'vote'].includes(V.phase) && V.r.ends) {
    const s = Math.ceil((V.r.ends - now) / 1000);
    if (s <= 5 && s > 0 && s !== UI.lastTick) { UI.lastTick = s; sfx('tick'); }
  }
  if (typeof hdTicker === 'function') hdTicker(now);
  if (typeof wsTicker === 'function') wsTicker(now);
  if (typeof cgTicker === 'function') cgTicker(now);
  if (typeof kdTicker === 'function') kdTicker(now);
  if (typeof gbTicker === 'function') gbTicker(now);
  if (typeof pyTicker === 'function') pyTicker(now);
}
let WL = null;
async function wake(){ try { if ('wakeLock' in navigator && document.visibilityState === 'visible' && !WL) { WL = await navigator.wakeLock.request('screen'); WL.addEventListener('release', () => WL = null); } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && inRoom()) wake(); });

/* ---------- boot ---------- */
function boot(){
  document.addEventListener('pointerdown', () => SFX.init(), { capture: true });
  setMode('family');
  if (typeof Peer === 'undefined') { $('#app').innerHTML = '<div class="card center"><h2>😵 Couldn’t load the multiplayer engine</h2><p>Check your internet connection and refresh.</p></div>'; return; }
  const hostSave = SS.get('host', null), room = SS.get('room', null);
  if (hostSave && hostSave.hostPid === ME.pid) hostStart(hostSave.mode, hostSave);
  else if (room && room.code) joinRoom(room.code, room.spec);
  else render();
  setInterval(ticker, 250);
}
document.addEventListener('DOMContentLoaded', boot);
