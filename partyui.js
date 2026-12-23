'use strict';
/* =====================================================================
   BEAN PARTY — the screens of the eight games in party.js
   PYU[game] has draw(r, me) = the html under the header, and sometimes bind(r, me), patch(r, me) = small updates while
   a step is running, key(r, me) = when to draw again, and res(r, me, at) = the result.
   Anything secret sits in a card that opens with a tap and looks the same for everybody, so a glance gives nothing away.
   ===================================================================== */
const PYG = {
  wrong: { tag: 'Pretend you knew it', mins: 2, how: ['Everyone secretly answers the same easy question.', 'The screen only says how many got it wrong. If that is most of you, hunt the few who knew it.', 'Everyone acts like they got it right. Talk, ask, accuse.', 'Then vote. Catch the fakers, or get away with it.'] },
  poker: { tag: 'Bet on your own guess', mins: 3, how: ['Secretly guess the answer to a number question.', 'Bet, raise or fold. A new hint comes out after every round of betting.', 'The closest guess still in takes the pot.', 'If everyone else folds, you win. Even with a terrible guess.'] },
  liars: { tag: 'One of them really knows', mins: 3, how: ['Three people go on stage with one question.', 'Only one of their phones shows the real answer.', 'All three explain “their” answer, one after another.', 'Everyone else votes for the one who really knows.'] },
  twins: { tag: 'Find your other half', mins: 3, how: ['Your phone shows half of a pair, like France and Paris.', 'Walk around and find your other half. Never say your word!', 'Tap the person you want. When they tap you too, you are linked.', 'Some people have no twin. They fake it and try to steal yours.'] },
  bean: { tag: 'Get rid of the bomb', mins: 2, how: ['One phone is secretly holding the hot bean.', 'Answer right and you may throw it to someone.', 'Everybody throws, but only one throw is real. Watch faces!', 'Think you know who has it? Accuse them before it explodes. You get one go.'] },
  dealer: { tag: 'Fact for sale', mins: 1, how: ['The dealer gets a “fact” to sell. Only their phone says if it is true.', 'They do anything they can to sell it to you.', 'Buy it if you believe it. A true one pays 100.', 'Buy a lie and you lose 50. The dealer earns from every buyer.'] },
  customs: { tag: 'What is in the bag?', mins: 4, how: ['Travellers walk to an officer and say which country they come from.', 'Honest ones have facts about their country. Smugglers only know its name.', 'The officer asks questions, then searches the bag or lets them through.', 'At the end every bag is opened.'] },
  tea: { tag: 'Drink it or refuse it', mins: 3, how: ['Everyone has a cup of tea. Some of them are poisoned.', 'A right answer lets you peek into a cup or swap any two.', 'Everyone sees who peeked and who swapped, but not what they saw.', 'Talk about it. Then drink your cup, or refuse it.'] },
  mix: { tag: 'A new game every round', mins: 0, how: ['A different game every round, in a random order.', 'You play all eight before any of them comes back.', 'The scores carry on from game to game.'] },
};
const PY_ALL = [...PY_ORDER, 'mix'];
const PY_TOPIC = { E: '🦁 East Africa', A: '🌍 Africa', L: '🎖️ Leaders today', P: '⭐ Famous people', H: '📜 History', W: '🗺️ Around the world', S: '🔬 Science', N: '🌿 Nature', F: '⚽ Sport', M: '🎵 Music and film', B: '⛪ Bible and Christmas', K: '🍲 Food', T: '🧩 Everyday life' };
const PY_ASK = ['how did you know that?', 'where did you learn it?', 'say it with a straight face', 'why are you smiling?', 'how sure are you, from 1 to 10?', 'who do you think is lying?', 'swear on your Christmas dinner', 'what was your first thought?'];
const PY_CITY = ['What is the capital city?', 'What money do you use?', 'Which language do people speak?', 'Which country is next door?', 'What is your country famous for?'];

/* ---------- small pieces ---------- */
const pyP = pid => V.players.find(p => p.pid === pid) || { pid, name: 'Someone', av: { c: 14, h: 0, e: 2, m: 0 }, gone: true };
const pyMe = pid => pid === ME.pid;
const pyN = pid => pyMe(pid) ? 'You' : esc(pyP(pid).name);
const pyBean = (pid, cls) => beanSVG(pyP(pid).av, { cls: cls || '' });
const pyAZ = ids => ids.slice().sort((a, b) => pyP(a).name.localeCompare(pyP(b).name));
const pyAct = (a, more) => send(Object.assign({ t: 'py', q: V.r.seq, a }, more || {}));
const pyNum = (n, unit) => unit === 'year' ? String(n) : Number(n).toLocaleString('en-US');
const pySet = (sel, html) => { const el = $(sel); if (el && el._py !== html) { el._py = html; el.innerHTML = html; } };
const pyList = ids => { const L = ids.map(pyN); return L.length < 2 ? L[0] || 'nobody' : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1]; };
const pyS = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const pyTile = (pid, cls, extra) => `<button class="pytile ${cls || ''}" data-p="${pid}" style="${pcol(pyP(pid).av)}">${pyBean(pid)}<b>${pyN(pid)}</b>${extra || ''}</button>`;
function pyHead(title){
  const r = V.r, tot = r.ends ? Math.max(1000, r.ends - r.start) : 0, gone = Math.max(0, hostNow() - r.start);
  return `<header class="pyh"><div class="pyart">${pyArt(r.g)}</div><div class="pyht"><small>${PY_NAMES[r.g]}</small><h2>${title}</h2></div>
    ${tot ? `<div class="timer" data-ends="${r.ends}"></div>` : ''}<button class="pyhelp" id="pHelp" aria-label="How to play">?</button>
    ${tot ? `<div class="pytrack"><i style="animation-duration:${tot}ms;animation-delay:-${gone}ms"></i></div>` : ''}</header>`;
}
const pyQ = (q, c, cls) => `<div class="pyq ${cls || ''}">${c ? `<span class="pytopic">${PY_TOPIC[c]}</span>` : ''}<p>${esc(q)}</p></div>`;
const pyOpts = (opts, mine, ans, off) => `<div class="pyopts">${opts.map((o, i) => `<button class="pyopt o${i}${mine === i ? ' mine' : ''}${ans === i ? ' right' : ''}" data-i="${i}" ${off || mine != null ? 'disabled' : ''}><i>${'ABCD'[i]}</i><span>${esc(o)}</span></button>`).join('')}</div>`;
// a card that opens and closes with a tap; it stays the way you left it for the whole round
function pySecret(html, cover){
  const k = `${V.code}:${V.round}`, open = UI.pySec === k;
  return `<button class="pysec${open ? ' open' : ''}" id="pSec" aria-expanded="${open}"><span class="pycov"><b>${cover || 'Your secret'}</b><small>👆 Tap to look. Keep your screen to yourself.</small></span><span class="pyin">${html}<small>Tap to hide</small></span></button>`;
}
const pyWho = (ids, word) => `<div class="pywho" id="pWho" data-w="${word}"><p><b id="pCount">0</b> of ${ids.length} ${word}</p><div>${ids.map(id => `<span data-p="${id}" title="${esc(pyP(id).name)}">${pyBean(id)}</span>`).join('')}</div></div>`;
function pyWhoPatch(){
  const w = $('#pWho'); if (!w) return; let n = 0;
  for (const s of w.querySelectorAll('span')) { const on = V.r.acted.includes(s.dataset.p), p = pyP(s.dataset.p); s.classList.toggle('on', on); s.classList.toggle('off', !p.on && !on); if (on) n++; }
  $('#pCount').textContent = n;
}
const pyWatch = me => me.inR ? '' : `<p class="pynote">${me.wait ? '⏳ You came in during a round. You play in the next one!' : me.spec ? '📺 Watching' : '👑 You are hosting this one, not playing'}</p>`;
const pyTap = (sel, f) => $$(sel).forEach(b => { b.onclick = () => f(b); });
const pyBtn = (id, txt, cls) => `<button class="btn big ${cls || 'pink'}" id="${id}">${txt}</button>`;

/* ---------- pictures: a scene for every game, drawn with the same beans as the players ---------- */
const PYI = 'stroke="#2b1d3a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const pyB = (c, h, e, m, x, y, w, flip) => `<g transform="translate(${flip ? x + w : x} ${y})${flip ? ' scale(-1 1)' : ''}">${beanSVG({ c, h, e, m }).replace('<svg class="bean"', `<svg class="pyb" width="${w}" height="${Math.round(w * 1.22)}"`)}</g>`;
const pyChips = (x, y, n, c) => Array.from({ length: n }, (_, i) => `<g transform="translate(${x} ${y - i * 6})"><path d="M-14 0v5a14 6 0 0 0 28 0v-5" fill="${c}" ${PYI}/><ellipse rx="14" ry="6" fill="${c}" ${PYI}/><ellipse rx="7" ry="2.6" fill="#fff" opacity=".75"/></g>`).join('');
function pyCup(col, st){
  const tea = st === 'bad' ? '#7ed321' : st === 'none' ? '#f4e6d2' : '#a5521f';
  return `<svg class="pycup" viewBox="0 0 100 92" aria-hidden="true"><ellipse cx="46" cy="82" rx="36" ry="7" fill="#fff" ${PYI}/><path d="M76 34h7a12 12 0 0 1 0 25h-10" fill="none" stroke="#2b1d3a" stroke-width="10"/><path d="M76 34h7a12 12 0 0 1 0 25h-10" fill="none" stroke="${col}" stroke-width="4.5"/><path d="M12 26c0 30 9 52 34 52s34-22 34-52z" fill="${col}" ${PYI}/><path d="M17 45c8 6 16-5 26 1s20-5 32 0" fill="none" stroke="#fff" stroke-width="4" opacity=".7"/><ellipse cx="46" cy="26" rx="34" ry="10" fill="#fff" ${PYI}/><ellipse cx="46" cy="27" rx="27" ry="6.5" fill="${tea}"/>${st === 'bad' ? '<g fill="#4c8a0c"><circle cx="38" cy="26" r="2.4"/><circle cx="52" cy="28" r="3"/></g><text x="46" y="68" text-anchor="middle" font-size="22">☠️</text>' : st === 'ok' ? '<text x="46" y="68" text-anchor="middle" font-size="20">💚</text>' : ''}</svg>`;
}
const PY_ART = {
  wrong: () => `<g transform="rotate(-12 34 62)"><rect x="10" y="38" width="46" height="46" rx="12" fill="#3ddc97" ${PYI}/><path d="M21 62l9 9 16-19" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></g><g transform="rotate(12 128 60)"><rect x="104" y="36" width="46" height="46" rx="12" fill="#ff5257" ${PYI}/><path d="M117 49l20 20M137 49l-20 20" stroke="#fff" stroke-width="7" stroke-linecap="round"/></g>${pyB(3, 9, 0, 1, 44, 22, 72)}<path d="M110 30q7 9 0 13q-7-4 0-13zM122 18q5 7 0 10q-5-3 0-10z" fill="#9fe3ff" ${PYI}/>`,
  poker: () => `<g transform="translate(80 66)">${[[-34, '#ff5257'], [0, '#ffd23f'], [34, '#4ba3f0']].map(([a, c]) => `<g transform="rotate(${a} 0 34)"><rect x="-19" y="-58" width="38" height="54" rx="7" fill="#fff" ${PYI}/><ellipse cx="0" cy="-32" rx="8" ry="11" transform="rotate(24 0 -32)" fill="${c}" ${PYI}/></g>`).join('')}</g>${pyB(5, 4, 5, 4, 48, 32, 66)}${pyChips(24, 106, 5, '#ff5257')}${pyChips(136, 106, 3, '#8f62ff')}${pyChips(120, 111, 2, '#3ddc97')}`,
  liars: () => `<path d="M80 -6L22 104h116z" fill="#fff3b0" opacity=".8"/><ellipse cx="80" cy="106" rx="62" ry="9" fill="#c98a4b" ${PYI}/>${pyB(2, 0, 0, 5, 26, 50, 44)}${pyB(4, 7, 6, 0, 91, 50, 44)}${pyB(1, 1, 1, 1, 54, 34, 54)}<path d="M-4 -4h40q-2 30-14 46t-10 70h-16z" fill="#d8263a" ${PYI}/><path d="M164 -4h-40q2 30 14 46t10 70h16z" fill="#d8263a" ${PYI}/><path d="M8 0q0 50-4 100M22 0q-2 26-10 50M152 0q0 50 4 100M138 0q2 26 10 50" fill="none" stroke="#8f1424" stroke-width="3"/>`,
  twins: () => `<path d="M80 52C50 34 52 4 72 8q8 2 8 11z" fill="#ff5c9f" ${PYI}/><path d="M80 52C110 34 108 4 88 8q-8 2-8 11z" fill="#3ddc97" ${PYI}/><path d="M80 18l-5 9 9 7-7 8 3 10" fill="none" stroke="#fff" stroke-width="4"/>${pyB(10, 5, 0, 0, 16, 38, 60)}${pyB(10, 5, 0, 0, 84, 38, 60, true)}<path d="M72 96q8 9 16 0" fill="none" ${PYI}/>`,
  bean: () => `<g>${pyB(6, 0, 4, 5, 42, 26, 76).split(COLORS[6]).join('#4b3560')}</g><path d="M80 48c0-16 6-24 20-22s16-8 14-14" fill="none" stroke="#2b1d3a" stroke-width="9" stroke-linecap="round"/><path d="M80 48c0-16 6-24 20-22s16-8 14-14" fill="none" stroke="#e8c48a" stroke-width="4" stroke-linecap="round" stroke-dasharray="5 5"/><path d="M114 -7l5 10 11-4-4 11 10 6-11 4 3 11-11-5-7 9-2-12-11 0 8-8-6-10 11 2z" fill="#ffd23f" ${PYI}/><circle cx="114" cy="12" r="5" fill="#ff5a1f"/>`,
  dealer: () => `${pyB(7, 3, 5, 4, 46, 14, 68)}<path d="M10 82h140v26q0 8-8 8H18q-8 0-8-8z" fill="#d99a52" ${PYI}/><path d="M10 95h140" stroke="#2b1d3a" stroke-width="2.5" opacity=".5"/><path d="M12 6v80M148 6v80" ${PYI}/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${5 + i * 25} -2h25v22a12.5 10 0 0 1-25 0z" fill="${i % 2 ? '#fff' : '#ff5257'}" ${PYI}/>`).join('')}<g transform="rotate(-8 80 96)"><path d="M54 84h46l10 12-10 12H54z" fill="#ffd23f" ${PYI}/><circle cx="100" cy="96" r="3" fill="#2b1d3a"/><text x="75" y="102" text-anchor="middle" font-family="Lilita One" font-size="17" fill="#2b1d3a">FACT!</text></g>`,
  customs: () => `${pyB(3, 0, 1, 4, 18, 26, 70)}<path d="M30 50q-4-26 24-26t24 26q-24-9-48 0z" fill="#234a86" ${PYI}/><path d="M27 52q27-13 54 0q-27 8-54 0z" fill="#16305c" ${PYI}/><circle cx="54" cy="36" r="6" fill="#ffd23f" ${PYI}/><path d="M106 62v-9q0-6 6-6h14q6 0 6 6v9" fill="none" stroke="#2b1d3a" stroke-width="6"/><rect x="84" y="62" width="68" height="46" rx="9" fill="#c2743a" ${PYI}/><path d="M99 62v46M137 62v46" ${PYI}/><g transform="rotate(-10 118 84)"><rect x="104" y="75" width="28" height="18" rx="4" fill="#fff" ${PYI}/><path d="M112 80q3-4 6 0t-3 6v1" fill="none" stroke="#ff5257" stroke-width="3" stroke-linecap="round"/></g><g transform="rotate(14 128 26)"><rect x="112" y="6" width="32" height="40" rx="5" fill="#3b8f5a" ${PYI}/><circle cx="128" cy="23" r="8" fill="none" stroke="#ffd23f" stroke-width="3"/><path d="M119 38h18" stroke="#ffd23f" stroke-width="3" stroke-linecap="round"/></g>`,
  tea: () => `<path d="M58 34q-12-12 0-22t-2-18M84 32q12-12 0-22t2-16" fill="none" stroke="#7ed321" stroke-width="6" stroke-linecap="round" opacity=".85"/><ellipse cx="74" cy="108" rx="58" ry="10" fill="#fff" ${PYI}/><path d="M124 52h10a16 16 0 0 1 0 34h-16" fill="none" stroke="#2b1d3a" stroke-width="13"/><path d="M124 52h10a16 16 0 0 1 0 34h-16" fill="none" stroke="#ff8c42" stroke-width="6"/><path d="M20 42c0 42 14 64 54 64s54-22 54-64z" fill="#ff8c42" ${PYI}/><path d="M26 88q12-9 24 0t24 0 24 0 22-3" fill="none" stroke="#ffd23f" stroke-width="5"/><ellipse cx="74" cy="42" rx="54" ry="14" fill="#fff" ${PYI}/><ellipse cx="74" cy="43" rx="44" ry="9.5" fill="#7ed321"/><circle cx="54" cy="42" r="3.5" fill="#c6f58c"/><circle cx="92" cy="44" r="4.5" fill="#c6f58c"/><circle cx="58" cy="67" r="8" fill="#fff" ${PYI}/><circle cx="90" cy="67" r="8" fill="#fff" ${PYI}/><circle cx="60" cy="68" r="3.5" fill="#2b1d3a"/><circle cx="88" cy="68" r="3.5" fill="#2b1d3a"/><path d="M66 82q8 6 16 0" fill="none" ${PYI}/>`,
  mix: () => `${pyB(0, 2, 7, 1, 24, 6, 50)}${pyB(2, 11, 0, 2, 84, 8, 50)}<rect x="22" y="58" width="116" height="54" rx="8" fill="#8f62ff" ${PYI}/><rect x="14" y="46" width="132" height="22" rx="7" fill="#a884ff" ${PYI}/><rect x="70" y="46" width="20" height="66" fill="#ffd23f" ${PYI}/><path d="M80 46q-26-4-22-17t22 17q26-4 22-17t-22 17z" fill="#ffd23f" ${PYI}/><text x="46" y="102" text-anchor="middle" font-family="Lilita One" font-size="32" fill="#fff" stroke="#2b1d3a" stroke-width="4" paint-order="stroke">?</text><text x="114" y="102" text-anchor="middle" font-family="Lilita One" font-size="32" fill="#fff" stroke="#2b1d3a" stroke-width="4" paint-order="stroke">?</text>`,
};
const pyArt = g => `<svg class="pysvg" viewBox="-2 -10 164 130" aria-hidden="true">${PY_ART[g]()}</svg>`;
// what is behind the cards: a Christmas night on the savannah in the lobby, and somewhere else for every game
const PY_TREE = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 0c2-26-1-38-16-52l4-3c10 7 14 14 16 22 2-10 8-19 20-27l4 4c-15 12-19 28-17 56z"/><path d="M-62-52c4-16 26-20 40-16 8-12 38-12 46-1 16-5 38 2 40 15-20 6-40-1-60 1s-46 7-66 1z"/></g>`;
const PY_SAV = `<svg class="pysav" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice"><path d="M0 150q160-60 330-20t330-14 540 10v140H0z" fill="#4a1d56" opacity=".75"/><g fill="#24103c">${PY_TREE(170, 176, 1.25)}${PY_TREE(620, 168, .8)}${PY_TREE(1010, 180, 1.45)}<path d="M0 176q260-30 560-4t640-6v100H0z"/><path d="M420 172l3-40q-2-24 6-52l-9-3q-2-6 5-7l9 1 2-7 2 8q7 3 5 10-5 22-3 42 20-2 34 6 7 4 8 20l1 22h-5l-3-22-4 22h-5l1-26q-14 3-28 0l-2 26h-5l-2-20-3 20z"/></g></svg>`;
const PY_CLOUD = (x, y, s, d) => `<svg class="pycloud" style="left:${x}%;top:${y}%;width:${s}px;animation-delay:-${d}s" viewBox="0 0 120 60"><path d="M22 54a18 18 0 0 1 2-36 26 26 0 0 1 48-6 20 20 0 0 1 26 20 12 12 0 0 1 0 22z" fill="#fff"/></svg>`;
function pyScene(g){
  g = g || document.body.dataset.pg || 'lobby'; document.body.dataset.pg = g;
  if (g === 'lobby' || g === 'mix') return `<i class="pystars"></i><i class="pymoon"></i>${PY_SAV}<i class="pywire"></i><i class="pywire b"></i>`;
  if (g === 'customs') return PY_CLOUD(-4, 12, 190, 3) + PY_CLOUD(70, 26, 230, 20) + PY_CLOUD(8, 58, 210, 34) + PY_CLOUD(76, 76, 170, 9);
  if (g === 'liars') return '<i class="pybeam l"></i><i class="pybeam r"></i><i class="pycurt l"></i><i class="pycurt r"></i>';
  if (g === 'dealer') return '<i class="pyawn"></i>';
  return '';
}
function pySceneFor(v){ const g = v.r && v.phase !== 'lobby' ? v.r.g : 'lobby'; if (document.body.dataset.pg !== g) $('#bg').innerHTML = pyScene(g); document.body.dataset.heat = v.r && v.r.g === 'bean' && v.phase === 'pplay' ? v.r.heat || 0 : ''; }

/* ---------- lobby ---------- */
const pyBrand = () => '🎄 Bean Party';
const pyGame = () => V.set.pgame || 'wrong';
const pyNeed = () => pyGame() === 'mix' ? 3 : PY[pyGame()].min;
const pyLogoHTML = () => `<div class="pylogo" aria-label="Bean Party">${[...'BEAN'].map((c, i) => `<b style="--i:${i}">${c}</b>`).join('')}<em></em>${[...'PARTY'].map((c, i) => `<b style="--i:${i + 4}">${c}</b>`).join('')}</div>`;
const pyHow = g => `<ol class="pyhow">${PYG[g].how.map(t => `<li>${t}</li>`).join('')}</ol>`;
function pyPickHTML(){
  if (!V.isHost) return '<div class="card pynow" id="pNow"></div>';
  return `<div class="card" id="pCard"><h3>Pick a game</h3><div class="pypick" id="pPick">${PY_ALL.map(g => `<button data-g="${g}" class="pyc-${g}"><span class="pyart">${pyArt(g)}</span><b>${PY_NAMES[g]}</b><small>${PYG[g].tag}</small></button>`).join('')}</div>
    <div class="pynow" id="pNow"></div><button class="btn big pink" id="startBtn">▶ Start</button><p class="center small muted" id="startHint"></p></div>`;
}
function pyPatchLobby(){
  const g = pyGame(), G = PYG[g];
  $$('#pPick button').forEach(b => { b.classList.toggle('on', b.dataset.g === g); b.setAttribute('aria-pressed', b.dataset.g === g); });
  pySet('#pNow', `${V.isHost ? '' : `<div class="lbl">Up next</div><div class="pyart pyc-${g}">${pyArt(g)}</div>`}<h2>${PY_NAMES[g]}</h2><p class="muted">${G.mins ? `About ${pyS(G.mins, 'minute')} a round. ${PY[g].min} beans or more.` : 'Best with 5 beans or more.'}</p>${pyHow(g)}`);
  if ($('#startBtn')) $('#startBtn').textContent = `▶ Start ${PY_NAMES[g].replace('Two Liars, One Genius', 'Two Liars')}`;
}
const pyStartHint = n => `${n} beans ready. The more, the better!`;
function pySettingsHTML(){
  const s = V.set;
  return `<div class="card" id="settings"><h3>⚙️ Settings</h3>
  <div class="sgrid">${kdOpt('sPSpeed', '⏱ Time to think and talk', [['fast', 'Quick'], ['normal', 'Normal'], ['slow', 'Relaxed']], s.pspeed || 'normal')}</div>
  <label class="tog"><input type="checkbox" id="sDares" ${s.dares ? 'checked' : ''}> 🎲 Dares for losers and caught bluffers</label>
  <label class="tog"><input type="checkbox" id="sPlay" ${s.hostPlays ? 'checked' : ''}> 🎮 I'm playing too</label></div>`;
}
const pyHelp = () => { const g = V.r.g; sheet(`<div class="pyart pyc-${g} pyhero">${pyArt(g)}</div><h2>${PY_NAMES[g]}</h2>${pyHow(g)}`); };

/* ---------- a step of a game ---------- */
const PYU = {};
function pyScreenKey(base){ const r = V.r, U = PYU[r.g]; return `${base}|${r.g}|${r.seq}|${V.phase === 'pres' ? r.rv.at : `${!!V.me.did}|${U.key ? U.key(r, V.me) : ''}`}`; }
function drawPPlay(){
  const r = V.r, me = V.me, U = PYU[r.g], fresh = UI.pySeq !== r.start + ':' + r.seq; UI.pySeq = r.start + ':' + r.seq; if (fresh) scrollTo(0, 0);
  $('#app').innerHTML = `<div class="py${fresh ? ' fresh' : ''} py-${r.g}">${pyWatch(me)}${U.draw(r, me)}</div>`;
  if ($('#pSec')) $('#pSec').onclick = () => { const el = $('#pSec'), open = el.classList.toggle('open'); el.setAttribute('aria-expanded', open); UI.pySec = open ? `${V.code}:${V.round}` : ''; sfx('flip'); };
  if ($('#pHelp')) $('#pHelp').onclick = pyHelp;
  if (U.bind) U.bind(r, me);
}
function patchPPlay(){ pyWhoPatch(); const U = PYU[V.r.g]; if (U.patch) U.patch(V.r, V.me); }

/* ---------- the result of a game ---------- */
function pyScores(d){
  const ps = V.players.filter(p => !p.spec).slice().sort((a, b) => b.score - a.score);
  return `<div class="scores pyscores">${ps.map((p, i) => `<div class="srow${pyMe(p.pid) ? ' me' : ''}"><div class="rk">${i === 0 && p.score > 0 ? '👑' : i + 1}</div>${beanSVG(p.av)}<div class="nm">${esc(p.name)}${pyMe(p.pid) ? ' <span class="muted small">(you)</span>' : ''}</div><div class="pt">${d[p.pid] ? `<span class="d${d[p.pid] < 0 ? ' dn' : ''}">${d[p.pid] > 0 ? '+' : '−'}${Math.abs(d[p.pid])}</span>` : ''}${p.score}</div></div>`).join('')}</div>`;
}
const pyDare = x => `<div class="lbl">🎲 Dare time for</div><div class="pydare">${pyBean(x.pid)}<h2>${esc(pyP(x.pid).name)}${pyMe(x.pid) ? ' (you 😬)' : ''}</h2></div><p class="pywhy">${esc(x.why)}</p><p class="dtext">${esc(x.text)}</p>${(pyMe(x.pid) || V.isHost) && x.k < 5 ? '<button class="btn sm white" id="pRe">🔄 Give a different dare</button>' : ''}`;
function drawPRes(){
  const r = V.r, rv = r.rv, me = V.me, gone = hostNow() - rv.at; scrollTo(0, 0); closeSheet();
  const at = (ms, cls) => `class="kshow ${cls || ''}" style="animation-delay:${Math.round(ms - gone)}ms"`, R = PYU[r.g].res(r, me, at), T = R.T, mine = rv.deltas[ME.pid] || 0;
  let h = `<div class="py py-${r.g} pyres">${R.html.replace('</header>', '</header><div class="pyL">')}</div><div class="pyR">`;
  if (me.inR) h += `<p ${at(T, 'pymine')}><b>${mine > 0 ? '+' : mine < 0 ? '−' : ''}${Math.abs(mine)}</b> ${mine > 0 ? 'points for you' : mine < 0 ? 'points. Ouch!' : 'points this time'}</p>`;
  if (rv.dare) h += `<div ${at(T + 700, 'card dare center')} id="pDare"></div>`;
  h += V.isHost ? `<button class="btn big pink" id="nextBtn">▶ ${V.set.pgame === 'mix' ? 'Next game' : 'Play again'}</button><div class="row" style="margin-top:12px"><button class="btn grow white" id="lobbyBtn">🎮 Pick another game</button><button class="btn grow red" id="endBtn2">🛑 End lobby</button></div>` : '<p class="pynote">⏳ Waiting for the host to start the next one</p>';
  h += `<div class="card"><h3>🏆 Scores</h3>${pyScores(rv.deltas)}</div></div></div>`;
  $('#app').innerHTML = h; bindAfter(); if ($('#pHelp')) $('#pHelp').onclick = pyHelp;
  const key = lastKey, later = (ms, f) => { if (ms - gone > -400) setTimeout(() => { if (lastKey === key) f(); }, Math.max(0, ms - gone)); };
  for (const [ms, f] of R.fx || []) later(ms, f);
  if (!R.quiet) later(T, () => { if (mine > 0) { sfx('fanfare'); confetti(mine >= 100 ? 180 : 80); vib([90, 40, 160]); } else sfx(me.inR ? 'sad' : 'fanfare'); });
  if (rv.dare) later(T + 700, () => { sfx('drum'); if (pyMe(rv.dare.pid)) vib([200, 80, 200]); });
  const k = V.code + ':' + V.round;
  if (!UI.claimed.includes(k)) { UI.claimed.push(k); LS.set('claimed', UI.claimed.slice(-200)); if (me.inR) { const st = LS.get('stats', { g: 0, w: 0, i: 0 }); st.g++; if (mine >= 50) st.w++; LS.set('stats', st); } }
}
function patchPRes(){ const x = V.r.rv.dare; if (!x) return; pySet('#pDare', pyDare(x)); if ($('#pRe')) $('#pRe').onclick = () => { send({ t: 'py', a: 'redare' }); sfx('flip'); }; }

/* ---------- sounds and things that move with the clock ---------- */
function pyOnView(prev, v){
  pySceneFor(v); const r = v.r, was = prev && prev.r && prev.r.kind === 'party' ? prev.r : null;
  if (!r) { if (prev && prev.phase !== 'lobby' && v.phase === 'lobby' && v.isHost) setTimeout(() => { const c = $('#pCard'); if (c) scrollTo({ top: c.offsetTop - 60 }); }, 60); return; }
  if (v.phase !== 'pplay') return;
  if (!was || was.start !== r.start || was.seq !== r.seq) {
    UI.pyPick = []; UI.pyHow = null; if (!was || was.n !== r.n) { UI.pyNum = ''; UI.pyAcc = false; }
    if ($('#sheetWrap') && was && was.g === r.g) closeSheet();
    sfx('whoosh'); if (v.me.inR && r.must && r.must.includes(ME.pid) && !v.me.did) { setTimeout(() => sfx('ding'), 250); vib(70); }
  }
  if (r.g === 'bean' && was && was.g === 'bean' && was.n === r.n && was.throws !== r.throws) { sfx('boing'); vib(90); }
  if (r.g === 'twins' && prev && prev.me && !prev.me.mate && v.me.mate) { sfx('loot'); confetti(60); vib([60, 40, 120]); }
}
function pyTicker(now){
  if (!inRoom() || !V || V.mode !== 'party' || V.phase !== 'pplay' || !V.r) return; const r = V.r, left = Math.ceil((r.ends - now) / 1000), U = PYU[r.g];
  if (r.ends && left > 0 && left <= 5 && V.me.inR && r.must && r.must.includes(ME.pid) && !V.me.did && UI.pyTk !== r.seq + ':' + left) { UI.pyTk = r.seq + ':' + left; sfx('tick'); vib(30); }
  if (U.tick) U.tick(r, V.me, now);
}

/* ================= WHO GOT IT WRONG? ================= */
PYU.wrong = {
  draw(r, me){
    const q = r.q;
    if (r.step === 'ask') return pyHead(me.did ? 'Locked in' : 'Answer in secret') + `<div class="card pymain">${pyQ(q.q, q.c)}${me.inR ? pyOpts(q.opts, me.pick) : `<div class="pyopts">${q.opts.map((o, i) => `<div class="pyopt o${i}"><i>${'ABCD'[i]}</i><span>${esc(o)}</span></div>`).join('')}</div>`}<p class="pysay">${me.did ? 'Now practise your innocent face 😇' : me.inR ? 'Nobody will see what you pick.' : 'Everyone is answering on their own phone.'}</p></div>${pyWho(r.players, 'answered')}`;
    const few = r.flip ? 'right' : 'wrong';
    if (r.step === 'talk') {
      const a = esc(q.opts[r.ans] || ''), s = me.right ? ['You got it right', r.flip ? 'Most people did not. Act as lost as they are!' : 'Help the room find the ones who did not.'] : ['You got it wrong', r.flip ? 'So did most people. Find the ones who knew.' : 'Act like you always knew it!'];
      return pyHead('Talk it out') + `<div class="card pybig pymain"><strong>${r.count}</strong><h2>of you got this ${few} ${r.flip ? '🧠' : '😬'}</h2>${pyQ(q.q, 0, 'mini')}</div>
        ${me.inn ? pySecret(`<b>${s[0]}</b><span>The answer is <mark>${a}</mark></span><span>${s[1]}</span>`, 'Did you get it?') : ''}
        <div class="card pyhot" id="pHot"></div>${me.inn ? (me.did ? '<p class="pysay">Waiting for the others to finish talking…</p>' : pyBtn('pGo', '🗳️ I’m ready to vote', 'mint')) : ''}${pyWho(r.inn, 'ready to vote')}`;
    }
    const L = pyAZ(r.inn.filter(id => !pyMe(id)));
    return pyHead('Who got it ' + few + '?') + `<div class="card pymain"><p class="pysay">${me.votes ? `You picked ${pyList(me.votes)}.` : me.inn ? `${pyS(r.count, 'person', 'people')} got it ${few}. Pick up to ${r.max}.` : 'Everyone is voting.'}</p>${me.inn && !me.votes ? `<div class="pygrid" id="pGrid">${L.map(id => pyTile(id)).join('')}</div>` : ''}</div>${me.inn && !me.votes ? pyBtn('pGo', '🗳️ Vote') : ''}${pyWho(r.inn, 'voted')}`;
  },
  bind(r){
    pyTap('.pyopt[data-i]', b => { pyAct('pick', { i: +b.dataset.i }); sfx('pop'); });
    if (r.step === 'talk' && $('#pGo')) $('#pGo').onclick = () => { pyAct('ready'); sfx('click'); };
    if (r.step === 'vote' && $('#pGo')) { $('#pGo').disabled = !UI.pyPick.length; pyTap('#pGrid .pytile', b => { const id = b.dataset.p, L = UI.pyPick; if (L.includes(id)) L.splice(L.indexOf(id), 1); else { if (L.length >= r.max) L.shift(); L.push(id); } $$('#pGrid .pytile').forEach(x => x.classList.toggle('sel', L.includes(x.dataset.p))); $('#pGo').disabled = !L.length; sfx('click'); }); $('#pGo').onclick = () => { pyAct('vote', { ids: UI.pyPick }); sfx('pop'); }; }
  },
  tick(r, me, now){ if (r.step !== 'talk' || !r.hot || !r.hot.length) return; const k = Math.max(0, Math.floor((now - r.start) / 12000)), id = r.hot[k % r.hot.length]; pySet('#pHot', `<div class="lbl">🔥 On the hot seat</div><div class="pyrow">${pyBean(id)}<p><b>${pyMe(id) ? 'You!' : esc(pyP(id).name) + ','}</b> ${PY_ASK[(k + r.n) % PY_ASK.length]}</p></div>`); },
  patch(r, me){ this.tick(r, me, hostNow()); },
  res(r, me, at){
    const rv = r.rv, q = r.q, few = r.flip ? 'right' : 'wrong', L = rv.hunt.slice().sort((a, b) => (rv.count[b] || 0) - (rv.count[a] || 0)), T = rv.how === 'vote' ? 1500 + L.length * 420 : 900;
    const top = `<div class="card">${pyQ(q.q, q.c)}<div ${at(300, 'pyans')}>${esc(q.opts[r.ans])}</div></div>`;
    if (rv.how !== 'vote') return { T, html: pyHead(rv.how === 'none' ? 'Everybody knew it!' : 'Nobody knew it!') + top + `<p ${at(700, 'pysay big')}>${rv.how === 'none' ? 'No fakers this time. 50 points for everyone 👏' : 'Not one of you got it. No votes needed 😂'}</p>` };
    return { T, fx: L.map((id, i) => [1100 + i * 420, () => { sfx(rv.caught.includes(id) ? 'thud' : 'boing'); vib(30); }]), html: pyHead(rv.caught.length ? `${rv.caught.length} of ${L.length} caught` : 'They all got away!') + top + `<div class="card"><h3>They got it ${few}</h3><div class="pyline">${L.map((id, i) => { const c = rv.caught.includes(id); return `<div ${at(1100 + i * 420, c ? 'caught' : 'free')}>${pyBean(id)}<b>${pyN(id)}</b><small>${r.flip ? 'knew it' : id in r.picks ? 'said ' + esc(q.opts[r.picks[id]]) : 'did not answer'}</small><em>${c ? 'Caught' : 'Got away'}</em><small>${pyS(rv.count[id] || 0, 'vote')}</small></div>`; }).join('')}</div><p class="small muted center">It takes ${pyS(rv.bar, 'vote')} to catch someone.</p></div>` };
  }
};

/* ================= BEAN POKER ================= */
PYU.poker = {
  seats(r){ return `<div class="pyseats">${r.players.map(id => { const o = r.out[id], did = r.acted.includes(id), up = r.step === 'call' && (r.up || []).includes(id); return `<div class="${o ? 'out' : ''}${up ? ' up' : ''}${did && !o ? ' did' : ''}" data-p="${id}">${pyBean(id)}<b>${pyN(id)}</b><small>${o ? (o === 'slow' ? 'no guess' : 'folded') : `${r.stake[id]} in`}</small></div>`; }).join('')}</div>`; },
  table(r){ return `<div class="card pyfelt pymain">${pyQ(r.q.q, 0)}<div class="pypot"><svg viewBox="0 0 90 50" aria-hidden="true">${pyChips(20, 40, 3, '#ff5257')}${pyChips(45, 42, 5, '#ffd23f')}${pyChips(70, 40, 2, '#8f62ff')}</svg><strong>${r.pot}</strong><small>beans in the pot</small></div><div class="pyhints">${[0, 1].map(i => r.hints[i] ? `<div class="on${i === r.hints.length - 1 && r.step === 'bet' ? ' new' : ''}"><small>Hint ${i + 1}</small>${r.hints[i]}</div>` : `<div><small>Hint ${i + 1}</small>${i === r.hints.length ? 'after this bet' : 'later'}</div>`).join('')}</div></div>`; },
  draw(r, me){
    const mine = me.inR ? r.chips[ME.pid] : 0;
    if (r.step === 'guess') {
      if (!me.inR || me.did) return pyHead(me.inR ? 'Locked in' : 'Everyone is guessing') + `<div class="card pyfelt pymain">${pyQ(r.q.q, 0)}${me.did ? `<p class="pysay">Your secret guess</p><div class="pyguess">${pyNum(me.guess, r.q.unit)} <small>${esc(r.q.unit)}</small></div>` : ''}</div>${pyWho(r.players, 'locked in')}`;
      return pyHead('Guess the number') + `<div class="card pyfelt pymain">${pyQ(r.q.q, 0)}<div class="pyguess" id="pNum" aria-live="polite"></div><div class="pypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0].map(k => `<button data-k="${k}" ${k === '⌫' ? 'aria-label="Delete"' : ''}>${k}</button>`).join('')}<button data-k="ok" id="pGo">OK</button></div>${r.loan.includes(ME.pid) ? '<p class="pysay">You ran out of beans, so the house lent you some. You have 50 again.</p>' : ''}</div>${pyWho(r.players, 'locked in')}`;
    }
    const turn = me.inR && !me.out && r.must.includes(ME.pid) && !me.did, owe = me.owe || 0;
    const mineBox = me.inR ? `<div class="pyhand"><div><small>Your guess</small><b>${me.guess == null ? 'none' : pyNum(me.guess, r.q.unit)}</b></div><div><small>Your beans</small><b>${mine}</b></div></div>` : '';
    const say = me.out ? 'You are out of this one. Watch their faces!' : r.step === 'call' && !owe ? `Waiting for ${pyList(r.must.filter(id => !r.acted.includes(id)))}.` : !turn && me.inR ? 'Waiting for the others.' : '';
    return pyHead(r.step === 'call' ? `${r.up.length > 2 ? r.up.length + ' people' : pyList(r.up)} raised ${r.top}` : `Bet ${r.k + 1} of 3`) + this.table(r)
      + (turn && r.step === 'bet' ? `<div class="pybets"><button class="btn white" data-a="check">✋ Stay<small>bet nothing</small></button><button class="btn mint" data-a="r10">Raise ${Math.min(10, mine)}</button><button class="btn" data-a="r20">Raise ${Math.min(20, mine)}</button><button class="btn red" data-a="fold">🏳️ Fold<small>give up</small></button></div>` : '')
      + (turn && r.step === 'call' ? `<div class="pybets"><button class="btn mint" data-a="match">Match it<small>pay ${Math.min(owe, mine)}</small></button><button class="btn red" data-a="fold">🏳️ Fold<small>give up</small></button></div>` : '')
      + mineBox + (say ? `<p class="pysay on">${say}</p>` : '') + `<div class="card" id="pSeats"></div>`;
  },
  bind(r){
    pyTap('.pybets .btn', b => { pyAct(b.dataset.a); sfx(b.dataset.a === 'fold' ? 'whoosh' : 'pop'); });
    if (!$('#pNum')) return; const show = () => { const n = UI.pyNum || ''; $('#pNum').innerHTML = n ? `${pyNum(+n, r.q.unit)} <small>${esc(r.q.unit)}</small>` : `<small>${r.q.unit === 'year' ? 'Type a year' : 'How many ' + esc(r.q.unit) + '?'}</small>`; $('#pGo').disabled = !n; }; show();
    pyTap('.pypad button', b => { const k = b.dataset.k; let n = UI.pyNum || ''; if (k === 'ok') { if (n) { pyAct('guess', { n: +n }); sfx('pop'); } return; } n = k === '⌫' ? n.slice(0, -1) : n.length < 9 ? String(+(n + k)) : n; UI.pyNum = n; show(); sfx('click'); });
  },
  patch(r){ pySet('#pSeats', this.seats(r)); },
  res(r, me, at){
    const rv = r.rv, u = r.q.unit, off = id => Math.abs(r.guess[id] - r.q.ans), inn = r.players.filter(id => !r.out[id]).sort((a, b) => off(a) - off(b)), out = r.players.filter(id => r.out[id]).sort((a, b) => (a in r.guess ? off(a) : 1e12) - (b in r.guess ? off(b) : 1e12));
    const row = (id, i, o) => `<div ${at(900 + i * 110, (rv.win.includes(id) ? 'win ' : '') + (o ? 'out' : ''))}>${pyBean(id)}<b>${pyN(id)}</b><span>${id in r.guess ? pyNum(r.guess[id], u) : 'no guess'}</span><small>${rv.win.includes(id) ? '🏆 won ' + rv.share : o ? (r.out[id] === 'slow' ? 'too slow' : 'folded') : id in r.guess ? `${pyNum(off(id))} off` : ''}</small></div>`;
    return { T: 1300 + Math.min(12, r.players.length) * 60, html: pyHead(rv.how === 'none' ? 'Nobody guessed' : rv.how === 'fold' ? `${pyList(rv.win)} scared everyone off!` : `${pyList(rv.win)} ${rv.win.length > 1 || pyMe(rv.win[0]) ? 'win' : 'wins'} ${rv.pot} beans`) + `<div class="card pyfelt">${pyQ(r.q.q, 0)}<div ${at(300, 'pyans')}>${pyNum(r.q.ans, u)} <small>${u === 'year' ? '' : esc(u)}</small></div><p class="pyfun">${esc(r.q.fun)}</p></div>${rv.exact ? `<p ${at(900, 'pysay big')}>🎯 Exactly right! 50 extra points</p>` : ''}<div class="card"><h3>All the guesses</h3><div class="pytable">${inn.map((id, i) => row(id, i)).join('')}${out.map((id, i) => row(id, i + inn.length, true)).join('')}</div></div>` };
  }
};

/* ================= TWO LIARS, ONE GENIUS ================= */
PYU.liars = {
  stage(r, o){ return `<div class="pystage">${r.stage.map((id, i) => `<${o.pick ? 'button' : 'div'} class="${r.spk === i ? 'spk' : ''}${r.step === 'talk' && r.spk !== i ? ' dim' : ''}${o.sel === id ? ' sel' : ''}" data-p="${id}">${pyBean(id)}<b>${pyN(id)}</b>${r.step === 'talk' && r.spk === i ? '<em>🎤 talking</em>' : ''}</${o.pick ? 'button' : 'div'}>`).join('')}</div>`; },
  draw(r, me){
    const sec = me.stage ? pySecret(me.genius ? `<b>You are the genius</b><span><mark>${esc(me.ans)}</mark></span><span>Explain it. But do not look too clever!</span>` : '<b>You are a liar</b><span>You have no idea what the answer is.</span><span>Make something up, and say it like you mean it!</span>', 'Are you the genius?') : '';
    if (r.step === 'ready') return pyHead(me.stage ? 'You’re on stage!' : `${pyList(r.stage)} on stage`) + `<div class="card pyboards pymain">${pyQ(r.q, 0)}${this.stage(r, {})}</div>${sec}${me.stage ? (me.did ? '<p class="pysay on">Waiting for the others on stage…</p>' : pyBtn('pGo', '👍 I’m ready')) : '<p class="pysay on">Only one of them knows the answer. Listen carefully!</p>'}`;
    if (r.step === 'talk') { const s = r.stage[r.spk], my = pyMe(s); return pyHead(my ? 'Your turn. Explain!' : `Listen to ${pyN(s)}`) + `<div class="card pyboards pymain">${pyQ(r.q, 0)}${this.stage(r, {})}</div>${sec}${my ? pyBtn('pGo', '✅ I’m done') : ''}`; }
    const can = me.inR && !me.stage; return pyHead('Who really knows?') + `<div class="card pyboards pymain">${pyQ(r.q, 0)}${this.stage(r, { pick: can && !me.did, sel: me.vote })}<p class="pysay">${me.vote ? `You believe ${pyN(me.vote)}.` : can ? 'Tap the one you believe.' : me.stage ? 'Look honest. They are voting!' : 'Everyone is voting.'}</p></div>${pyWho(r.players.filter(id => !r.stage.includes(id)), 'voted')}`;
  },
  bind(r){ if ($('#pGo')) $('#pGo').onclick = () => { pyAct(r.step === 'talk' ? 'done' : 'ready'); sfx('click'); }; pyTap('.pystage button', b => { pyAct('vote', { to: b.dataset.p }); sfx('pop'); }); },
  res(r, me, at){
    const v = r.rv.votes, by = id => Object.keys(v).filter(x => v[x] === id), g = r.genius, n = by(g).length, all = Object.keys(v).length;
    return { T: 2100, fx: [[1200, () => { sfx('drum'); }]], html: pyHead(`${pyN(g)} ${pyMe(g) ? 'are' : 'is'} the genius!`) + `<div class="card pyboards">${pyQ(r.q, 0)}<div class="pystage">${r.stage.map((id, i) => `<div class="${id === g ? 'gen' : 'lie'}">${pyBean(id)}<b>${pyN(id)}</b><em ${at(1300 + (id === g ? 500 : i * 150))}>${id === g ? '👑 Genius' : '🤥 Liar'}</em></div>`).join('')}</div></div>
      <div ${at(1900, 'card')}><div class="lbl">The real answer</div><p class="pytrue">${esc(r.a)}</p></div><div class="card"><h3>${n} of ${all} believed the right one</h3><div class="pyvotes">${r.stage.map(id => `<div class="${id === g ? 'ok' : ''}"><b>${pyN(id)}</b><span>${by(id).map(x => pyBean(x)).join('') || '<small>no votes</small>'}</span><strong>${by(id).length}</strong></div>`).join('')}</div></div>` };
  }
};

/* ================= SECRET TWINS ================= */
PYU.twins = {
  key: (r, me) => me.mate || '',
  word(r, me){ return me.fake ? pySecret('<b>You have no twin</b><span>Find someone who does, and make them believe it is you.</span>', 'Your half of the pair') : pySecret(`<b>Your word</b><span class="pyword">${esc(me.word || '')}</span><span>Never say it out loud. Give clues!</span>`, 'Your half of the pair'); },
  draw(r, me){
    const th = `<div class="card pytheme"><div class="lbl">Every pair is from</div><h2>${r.theme.e} ${esc(r.theme.name)}</h2><p>${r.fakes === 1 ? 'One person here has' : `${r.fakes} people here have`} no twin 🎭</p></div>`;
    if (r.step === 'look') return pyHead('Look at your half') + th.replace('pytheme', 'pytheme pymain') + (me.inR ? this.word(r, me) : '') + '<p class="pysay on">In a moment, stand up and start asking around!</p>';
    if (me.mate) return pyHead('You’re linked!') + `<div class="card pylinked pymain"><div class="pyduo">${pyBean(ME.pid)}<i>💞</i>${pyBean(me.mate)}</div><h2>You and ${pyN(me.mate)}</h2><p>Is it really your twin? You’ll find out when everyone is done.</p></div>${this.word(r, me)}${th}<div class="card" id="pLinks"></div>`;
    return pyHead(me.inR ? 'Find your twin' : 'They are looking for their twins') + (me.inR ? this.word(r, me) : '') + `<div class="card pymain"><p class="pysay" id="pFans"></p><div class="pygrid" id="pGrid">${pyAZ(r.players.filter(id => !pyMe(id))).map(id => pyTile(id)).join('')}</div></div>${th}`;
  },
  bind(r, me){ if (me.inR && !me.mate) pyTap('#pGrid .pytile', b => { pyAct('want', { to: b.dataset.p }); sfx('click'); }); },
  patch(r, me){
    const L = r.linked.flat(), n = r.linked.length;
    pySet('#pLinks', `<h3>${pyS(n, 'pair')} linked so far</h3><div class="pypairs">${r.linked.map(([a, b]) => `<span>${pyBean(a)}${pyBean(b)}</span>`).join('')}</div>`);
    if (!$('#pGrid')) return; const fans = me.fans || [];
    $$('#pGrid .pytile').forEach(b => { const id = b.dataset.p, t = L.includes(id); b.classList.toggle('gone', t); b.classList.toggle('sel', me.want === id); b.classList.toggle('fan', fans.includes(id)); b.disabled = t || !me.inR; });
    pySet('#pFans', !me.inR ? `${pyS(n, 'pair')} linked so far` : fans.length ? `💗 ${pyList(fans)} picked you! Tap back if you believe ${fans.length > 1 ? 'one of them' : 'them'}.` : me.want ? `You picked ${pyN(me.want)}. Now they have to pick you too.` : 'Sure about someone? Tap them. They must tap you too.');
  },
  res(r, me, at){
    const rv = r.rv, W = id => r.fake.includes(id) ? '<small class="fk">had no word</small>' : `<small>${esc(r.word[id] || '')}</small>`, tag = l => l.how === 'twins' ? `Twins! +${l.pts}` : l.how === 'stolen' ? `Stolen by ${pyN(l.thief)}!` : l.how === 'fakes' ? 'Two fakers 😂' : 'Not twins';
    const T = 1100 + rv.links.length * 420, good = rv.links.filter(l => l.how === 'twins').length;
    return { T, fx: rv.links.map((l, i) => [800 + i * 420, () => sfx(l.how === 'twins' ? 'ding' : l.how === 'stolen' ? 'buzz' : 'boing')]), html: pyHead(`${pyS(good, 'pair')} of real twins`) + `<div class="card"><div class="lbl">${r.theme.e} ${esc(r.theme.name)}</div>${rv.links.length ? `<div class="pylinks">${rv.links.map((l, i) => `<div ${at(800 + i * 420, l.how)}><span>${pyBean(l.a)}<b>${pyN(l.a)}</b>${W(l.a)}</span><em>${tag(l)}</em><span>${pyBean(l.b)}<b>${pyN(l.b)}</b>${W(l.b)}</span></div>`).join('')}</div>` : '<h2>Nobody linked with anybody!</h2>'}</div>${rv.alone.length ? `<div ${at(T, 'card')}><h3>Still looking</h3><div class="pyalone">${rv.alone.map(id => `<span>${pyBean(id)}<b>${pyN(id)}</b>${W(id)}</span>`).join('')}</div></div>` : ''}` };
  }
};

/* ================= HOT BEAN ================= */
PYU.bean = {
  heat: ['Still cool', 'Getting hot', 'About to blow!'],
  draw(r, me){
    if (r.step === 'look') return pyHead('Someone has it') + `<div class="card pybomb pymain">${pyArt('bean')}<h2>One of you is holding the hot bean</h2><p>Answer right to throw it. Everyone throws, so watch their faces!</p></div>${me.inR ? pySecret(me.hot ? '<b>It is you!</b><span>Get rid of it before it explodes.</span>' : '<b>You are safe</b><span>For now. Answer questions and pretend to throw.</span>', 'Is it you?') : ''}`;
    return pyHead('<span id="pHeat"></span>') + (me.inR ? `<p class="pystat" id="pStat"></p><div class="card pymain" id="pArea"></div><button class="btn full white" id="pAcc"></button>` : `<div class="card pybomb pymain">${pyArt('bean')}<h2 id="pThrown"></h2><p>Somebody in this room is holding it right now.</p></div>`) + '<div class="card" id="pLog"></div>';
  },
  bind(r){ if ($('#pAcc')) $('#pAcc').onclick = () => { sheet(`<h2>🫵 Who has the hot bean?</h2><p>You only get one go. If you are right, you win the round.</p><div class="pygrid" id="pWhoHas">${pyAZ(r.players.filter(id => !pyMe(id))).map(id => pyTile(id)).join('')}</div>`); pyTap('#pWhoHas .pytile', b => { closeSheet(); pyAct('accuse', { to: b.dataset.p }); }); }; },
  patch(r, me){
    if (r.step !== 'play') return; if ($('#pHeat')) $('#pHeat').textContent = this.heat[r.heat]; if ($('#pThrown')) $('#pThrown').textContent = r.throws ? `Thrown ${pyS(r.throws, 'time')}` : 'Not thrown yet';
    pySet('#pLog', r.log.length ? `<h3>Accused</h3>${r.log.map(l => `<p class="pyl">🫵 <b>${pyN(l.by)}</b> said it was <b>${pyMe(l.to) ? 'you' : pyN(l.to)}</b>. Wrong!</p>`).join('')}` : ''); if ($('#pLog')) $('#pLog').hidden = !r.log.length;
    if (!me.inR || !me.p) return; const p = me.p; pySet('#pStat', me.hot ? '🫘 <b>You have the hot bean!</b>' : '😌 <b>You don’t have it</b>');
    const k = `${p.n}${p.m}`; if (UI.pyArea !== k || !$('#pArea').firstChild) {
      UI.pyArea = k;
      if (p.m === 'q') { $('#pArea').innerHTML = `${p.bad ? `<p class="pybad">Not quite. It was <b>${esc(p.bad)}</b></p>` : ''}${pyQ(p.q, p.c)}${pyOpts(p.opts, null)}`; pyTap('#pArea .pyopt', b => { if (hostNow() < p.until) return; $$('#pArea .pyopt').forEach(x => x.disabled = true); b.classList.add('mine'); pyAct('ans', { n: p.n, i: +b.dataset.i }); sfx('click'); }); }
      else { $('#pArea').innerHTML = `<h2 class="center">${me.hot ? 'Right! Throw it to someone' : 'Right! Pretend to throw'}</h2><div class="pygrid${r.players.length > 16 ? ' four' : ''}">${pyAZ(r.players.filter(id => !pyMe(id))).map(id => pyTile(id, pyP(id).on ? '' : 'gone')).join('')}</div>`; pyTap('#pArea .pytile', b => { pyAct('throw', { n: p.n, to: b.dataset.p }); sfx('whoosh'); }); }
    }
    this.tick(r, me, hostNow());
  },
  tick(r, me, now){
    if (r.step !== 'play') return; const b = $('#pAcc'), wait = Math.ceil((r.open - now) / 1000);
    if (b) { b.disabled = !!me.acc || wait > 0; const t = me.acc ? `You accused ${pyMe(me.acc) ? 'yourself' : pyP(me.acc).name}` : wait > 0 ? `🫵 You can accuse in ${wait}s` : '🫵 Accuse someone'; if (b.textContent !== t) b.textContent = t; }
    if (me.p && me.p.m === 'q' && $('#pArea')) $('#pArea').classList.toggle('wait', now < me.p.until);
    if ((V.isHost || me.spec) && now - (UI.pyBeat || 0) > [1000, 500, 250][r.heat] - 20) { UI.pyBeat = now; sfx('tick'); }          // only the host's phone and the TV tick, or the room would be too loud
  },
  res(r, me, at){
    const rv = r.rv, boom = rv.how === 'boom', chain = rv.path;
    return { T: 1500, quiet: boom && pyMe(rv.lose), fx: boom ? [[250, () => { sfx('boom'); flash(); vib([300, 80, 300]); $('#app').classList.add('shake'); setTimeout(() => $('#app').classList.remove('shake'), 500); }]] : [[250, () => { sfx('buzz'); }]], html: pyHead(boom ? 'BOOM!' : 'Caught!') + `<div class="card pyboom ${boom ? 'bang' : ''}"><div ${at(250)}>${pyBean(rv.lose, boom ? 'burnt' : '')}</div><h2>${boom ? `${pyN(rv.lose)} ${pyMe(rv.lose) ? 'were' : 'was'} holding it` : `${pyN(rv.hero)} caught ${pyMe(rv.lose) ? 'you' : pyN(rv.lose)} with it`}</h2>${rv.hero ? '<p>100 extra points for the detective 🕵️</p>' : ''}</div>
      <div class="card"><h3>Where the bean went</h3>${chain.length ? `<div class="pychain">${rv.throws > chain.length ? '<i>…</i>' : ''}<span>${pyBean(chain[0][0])}<b>${pyN(chain[0][0])}</b></span>${chain.map(([, b]) => `<i>➜</i><span>${pyBean(b)}<b>${pyN(b)}</b></span>`).join('')}</div>` : `<p>Nowhere! ${pyN(rv.lose)} had it from the start.</p>`}</div>` };
  }
};

/* ================= DODGY DEALER ================= */
PYU.dealer = {
  stall: (r, o = {}) => `<div class="card pystall pymain"><div class="pyseller">${pyBean(r.dealer)}<b>${pyN(r.dealer)}</b></div><div class="pypaper"><small>Fact for sale</small><p>${esc(r.claim)}</p>${o.stamp || ''}</div></div>`,
  draw(r, me){
    const sec = me.dealer ? pySecret(`<b>${r.t ? 'It is TRUE' : 'It is a LIE'}</b><span>${esc(r.why)}</span><span>${r.t ? 'You earn 20 for every buyer.' : 'You earn 40 for every buyer. Sell it!'}</span>`, 'Is your fact true?') : '';
    if (r.step === 'pitch') return pyHead(me.dealer ? 'Sell it!' : `${pyN(r.dealer)} is selling`) + this.stall(r) + sec + (me.dealer ? pyBtn('pGo', '🛎️ Open the shop') : '<p class="pysay on">Listen, ask questions, and decide if you believe it.</p>');
    const can = me.inR && !me.dealer && !me.did; return pyHead(me.dealer ? 'They are deciding' : 'Do you buy it?') + this.stall(r) + (can ? '<div class="pybets two"><button class="btn mint" data-v="1">🤝 Buy it<small>I believe it</small></button><button class="btn red" data-v="0">🙅 No way<small>it is a lie</small></button></div><p class="pysay on">True: buyers win 100. Lie: buyers lose 50 and the others win 50.</p>' : `<p class="pysay on">${me.dealer ? 'Smile. Nothing suspicious here.' : me.buy === 1 ? 'You bought it 🤝' : me.buy === 0 ? 'You said no way 🙅' : 'Everyone is deciding.'}</p>`) + sec + pyWho(r.players.filter(id => id !== r.dealer), 'decided');
  },
  bind(){ if ($('#pGo')) $('#pGo').onclick = () => { pyAct('done'); sfx('ding'); }; pyTap('.pybets .btn', b => { pyAct('buy', { v: +b.dataset.v }); sfx('pop'); }); },
  res(r, me, at){
    const rv = r.rv, face = L => L.map(id => `<span>${pyBean(id)}<b>${pyN(id)}</b></span>`).join('') || '<small>nobody</small>';
    return { T: 1500, fx: [[600, () => { sfx('thud'); vib(80); }]], html: pyHead(r.t ? 'It was true!' : 'It was a lie!') + this.stall(r, { stamp: `<em ${at(600, 'pystamp ' + (r.t ? 't' : 'f'))}>${r.t ? 'TRUE' : 'LIE'}</em>` }) + `<div ${at(1100, 'card')}><p class="pytrue">${esc(r.why)}</p><p class="small muted">${pyN(r.dealer)} earned ${rv.earn} from ${pyS(rv.yes.length, 'buyer')}.</p></div><div class="pysides"><div class="card ${r.t ? 'ok' : 'no'}"><h3>🤝 Bought it</h3><p class="small">${r.t ? '+100 each' : '−50 each'}</p><div class="pyfaces">${face(rv.yes)}</div></div><div class="card ${r.t ? '' : 'ok'}"><h3>🙅 Said no</h3><p class="small">${r.t ? 'nothing' : '+50 each'}</p><div class="pyfaces">${face(rv.no)}</div></div></div>` };
  }
};

/* ================= CUSTOMS CHECK ================= */
PYU.customs = {
  key: (r, me) => `${me.off ? me.k : ''}|${r.ends}`,
  pass(b){ return b.smug ? `<b>You are a smuggler</b><span>You say you come from</span><span class="pyword">${esc(b.land)}</span><span>That is all you know. Make up the rest!</span><span class="pyloot">${b.item[0]} Hidden in your bag: ${esc(b.item[1])}</span>` : `<b>You are honest</b><span>You come from</span><span class="pyword">${esc(b.land)}</span><span class="pyfacts">${['Capital', 'Money', 'Language', 'Next door', 'Famous for'].map((t, i) => `<i>${t}</i><u>${esc(b.facts[i])}</u>`).join('')}</span><span class="pyloot">${b.item[0]} In your bag: ${esc(b.item[1])}</span>`; },
  board(r){ return `<h3>🛃 The desks</h3>${r.desks.map(k => `<div class="pydesk"><span class="pyoff">${pyBean(k.off)}<b>${pyN(k.off)}</b></span><div>${k.q.map((id, i) => `<span class="${i < k.i ? (r.call[id] === 'search' ? 'srch' : 'thru') : i === k.i && r.step === 'desk' ? 'now' : ''}">${pyBean(id)}<b>${pyN(id)}</b><small>${i < k.i ? (r.call[id] === 'search' ? 'searched' : 'through') : i === k.i && r.step === 'desk' ? 'at the desk' : 'waiting'}</small></span>`).join('')}</div></div>`).join('')}`; },
  draw(r, me){
    const bag = me.pack ? pySecret(this.pass(me.pack), 'Your passport and bag') : '';
    if (r.step === 'pack') return pyHead(me.off ? 'You are an officer' : me.pack ? 'Check your passport' : 'Everyone is packing') + (me.off ? '<div class="card center"><h2>Sit down at your desk 🪑</h2><p>Travellers will come to you one by one. Ask about their country. Honest ones have the answers on their phone. Smugglers do not.</p></div>' : bag) + '<div class="card pymain" id="pBoard"></div>';
    if (me.off && me.cur) { const c = me.cur; return pyHead(`${pyN(c.pid)} is here`) + `<div class="card pypass"><div class="pyphoto">${pyBean(c.pid)}</div><div><small>${esc(pyP(c.pid).name)} says</small><h2>I come from ${esc(c.land)}</h2></div></div><div class="pybets two"><button class="btn red" data-v="search">🔎 Search</button><button class="btn mint" data-v="wave">👋 Let through</button></div><div class="card pymain"><h3>Ask them</h3><dl class="pyask">${PY_CITY.map((q, i) => `<dt>${q}</dt><dd>${esc(c.facts[i])}</dd>`).join('')}</dl></div>`; }
    return pyHead('<span id="pWhere"></span>') + `<p class="pysay on" id="pSay"></p>` + bag + '<div class="card pymain" id="pBoard"></div>';
  },
  bind(r, me){ pyTap('.pybets .btn', b => { pyAct('stamp', { k: me.k, v: b.dataset.v }); sfx('thud'); }); if ($('.pybets')) { $$('.pybets .btn').forEach(b => b.disabled = true); setTimeout(() => $$('.pybets .btn').forEach(b => b.disabled = false), 1600); } },
  patch(r, me){
    pySet('#pBoard', this.board(r)); if (r.step !== 'desk' || !$('#pWhere')) return; const k = r.desks.find(x => x.q.includes(ME.pid)), i = k ? k.q.indexOf(ME.pid) : -1, o = k ? pyN(k.off) : '';
    const [a, b] = me.off ? ['Your desk is closed', 'You have seen all your travellers. The other desks are still busy.'] : !k ? ['Passports, please!', 'Officers are asking questions right now.'] : i < k.i ? [r.call[ME.pid] === 'search' ? 'They searched you!' : 'They let you through!', 'Keep quiet about your bag until everyone is done 🤐'] : i === k.i ? [`Go to ${o} now!`, 'Say which country you come from, and answer the questions.'] : ['Wait in line', `${pyS(i - k.i, 'person', 'people')} before you at ${o}’s desk.`];
    if ($('#pWhere').textContent !== a) { $('#pWhere').innerHTML = a; if (k && i === k.i) { sfx('ding'); vib([80, 50, 80]); } } pySet('#pSay', b);
  },
  res(r, me, at){
    const L = r.rv.list, bad = L.filter(x => x.smug), got = bad.filter(x => x.search).length, step = L.length > 12 ? 260 : 380, T = 900 + L.length * step;
    return { T, fx: L.map((x, i) => [500 + i * step, () => sfx(x.smug ? (x.search ? 'ding' : 'boing') : 'pop')]), html: pyHead(`${got} of ${pyS(bad.length, 'smuggler')} caught`) + `<div class="card"><h3>The bags are open</h3><div class="pybags">${L.map((x, i) => `<div ${at(500 + i * step, x.smug ? (x.search ? 'got' : 'away') : 'fine')}>${pyBean(x.pid)}<div><b>${pyN(x.pid)}</b> <small>from ${esc(x.land)}</small><p>${x.item[0]} ${esc(x.item[1])}</p></div><em>${x.smug ? (x.search ? 'Smuggler caught' : 'Smuggler got away') : x.search ? 'Searched for nothing' : 'Honest'}</em><small class="by">${x.search ? 'searched' : 'let through'} by ${pyMe(x.off) ? 'you' : pyN(x.off)}</small></div>`).join('')}</div></div>` };
  }
};

/* ================= POISONED TEA ================= */
const PY_CUPS = ['#ff8c42', '#4ba3f0', '#ff5c9f', '#3ddc97', '#8f62ff', '#ffd23f', '#ff5257', '#2ec4b6'];
const pyCupOf = (id, st) => pyCup(PY_CUPS[validAv(pyP(id).av).c % PY_CUPS.length], st);
PYU.tea = {
  log(r){ return r.log.length ? `<h3>Who did what</h3>${r.log.map(l => `<p class="pyl">${l.e === 'peek' ? `👀 <b>${pyN(l.by)}</b> peeked into <b>${pyMe(l.to) ? 'your' : pyN(l.to) + '’s'}</b> cup` : `🔀 <b>${pyN(l.by)}</b> swapped the cups of <b>${pyN(l.x)}</b> and <b>${pyN(l.y)}</b>`}</p>`).join('')}` : '<h3>Who did what</h3><p class="muted">Nobody has touched a cup yet.</p>'; },
  saw(me){ return (me.saw || []).length ? `<b>What you saw</b>${me.saw.map(x => `<span>${pyN(x.to)}’s cup was <mark class="${x.bad ? 'bad' : ''}">${x.bad ? 'poisoned ☠️' : 'safe'}</mark></span>`).join('')}` : '<b>You have not seen any cup</b><span>But you can say that you did…</span>'; },
  cups(ids, cls){ return `<div class="pygrid" id="pGrid">${pyAZ(ids).map(id => `<button class="pytile cup ${cls || ''}" data-p="${id}">${pyCupOf(id)}<b>${pyMe(id) ? 'Your cup' : pyN(id)}</b></button>`).join('')}</div>`; },
  draw(r, me){
    const n = `<p class="pysay on">☠️ ${pyS(r.bad, 'cup')} of ${r.players.length} ${r.bad === 1 ? 'is' : 'are'} poisoned</p>`;
    if (r.step === 'ask') return pyHead(me.did ? 'Locked in' : `Question ${r.k + 1} of 2`) + `<div class="card pymain">${pyQ(r.q.q, r.q.c)}${me.inR ? pyOpts(r.q.opts, me.pick) : ''}<p class="pysay">${me.did ? 'Fingers crossed 🤞' : 'Get it right to peek into a cup, or swap two.'}</p></div>${n}${pyWho(r.players, 'answered')}`;
    if (r.step === 'act') {
      const a = `<p class="pysay on">The answer was <b>${esc(r.q.opts[r.ans])}</b></p>`;
      if (me.right && !me.did) return pyHead('Right! What will you do?') + a + `<div class="card pymain"><div class="seg" id="pMode"><button data-m="peek">👀 Peek into one</button><button data-m="swap">🔀 Swap two</button></div><p class="pysay" id="pDo"></p>${this.cups(r.players)}<button class="btn full white" id="pPass">Do nothing</button></div>`;
      return pyHead(me.right ? 'Done!' : r.right.length ? 'Cups are being moved' : 'Nobody got it right!') + a + (me.right && me.saw.length && r.log.some(l => l.by === ME.pid && l.k === r.k && l.e === 'peek') ? pySecret(this.saw(me), 'What did you see?') : '') + (!me.right && me.inR ? '<p class="pysay on">No powers for you this time. Watch who does what.</p>' : '') + '<div class="card pymain" id="pLog"></div>';
    }
    if (r.step === 'talk') return pyHead('Talk about it') + n + (me.inR ? pySecret(this.saw(me), 'What did you see?') : '') + '<div class="card pymain" id="pLog"></div>' + (me.inR ? (me.did ? '<p class="pysay on">Waiting for the others…</p>' : pyBtn('pGo', '🍵 I’m ready to choose', 'mint')) : '') + pyWho(r.players, 'ready');
    return pyHead('Drink it or refuse it?') + `<div class="card pydrink pymain">${me.inR ? `${pyCupOf(ME.pid)}<h2>${me.sip ? (me.sip === 'drink' ? 'Down it goes…' : 'No thank you!') : 'This is your cup'}</h2>` : `${pyCup('#ff8c42')}<h2>Everyone is choosing</h2>`}</div>${me.inR && !me.sip ? '<div class="pybets two"><button class="btn mint" data-a="drink">🍵 Drink it</button><button class="btn red" data-a="refuse">🙅 Refuse</button></div><p class="pysay on">Safe tea: 60 for drinking it. Poison: 60 for refusing it.</p>' : ''}${pyWho(r.players, 'chose')}`;
  },
  bind(r, me){
    pyTap('.pyopt[data-i]', b => { pyAct('pick', { i: +b.dataset.i }); sfx('pop'); }); if ($('#pGo')) $('#pGo').onclick = () => { pyAct('ready'); sfx('click'); }; pyTap('.pybets .btn', b => { pyAct(b.dataset.a); sfx('pop'); });
    if (!$('#pMode')) return; const mode = m => { UI.pyHow = m; UI.pyPick = []; $$('#pMode button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); $$('#pGrid .pytile').forEach(b => { b.classList.remove('sel'); b.disabled = m === 'peek' && pyMe(b.dataset.p); }); $('#pDo').textContent = m === 'peek' ? 'Tap a cup to look inside. Not your own!' : 'Tap two cups to swap them. Yours can be one of them.'; };
    mode(UI.pyHow || 'peek'); pyTap('#pMode button', b => { mode(b.dataset.m); sfx('click'); }); $('#pPass').onclick = () => { pyAct('pass'); sfx('click'); };
    pyTap('#pGrid .pytile', b => { const id = b.dataset.p, L = UI.pyPick; sfx('click'); if (UI.pyHow === 'peek') { UI.pySec = `${V.code}:${V.round}`; pyAct('peek', { to: id }); return; } if (L.includes(id)) L.splice(L.indexOf(id), 1); else L.push(id); b.classList.toggle('sel', L.includes(id)); if (L.length === 2) pyAct('swap', { x: L[0], y: L[1] }); });
  },
  patch(r){ pySet('#pLog', this.log(r)); },
  res(r, me, at){
    const rv = r.rv, D = id => rv.drank.includes(id), ill = rv.drank.filter(id => rv.cup[id]), L = r.players.filter(id => id in rv.cup).sort((a, b) => (D(b) - D(a)) || (rv.cup[b] - rv.cup[a])), step = L.length > 14 ? 180 : 260, T = 900 + L.length * step;
    return { T, fx: L.map((id, i) => [500 + i * step, () => sfx(D(id) && rv.cup[id] ? 'buzz' : 'pop')]), html: pyHead(ill.length ? `${pyS(ill.length, 'bean')} drank poison!` : 'Nobody was poisoned!') + `<div class="card"><h3>What was in the cups</h3><div class="pyteas">${L.map((id, i) => { const b = rv.cup[id], d = D(id); return `<div ${at(500 + i * step, d && b ? 'ill' : 'fine')}>${pyBean(id, d && b ? 'green' : '')}${pyCupOf(id, b ? 'bad' : 'ok')}<b>${pyN(id)}</b><small>${d ? (b ? 'drank poison 🤢' : 'drank it, safe') : b ? 'refused poison 👏' : 'refused good tea'}</small></div>`; }).join('')}</div></div>${Object.keys(rv.sly).length ? `<p ${at(T, 'pysay on')}>🤫 ${pyList(Object.keys(rv.sly))} saw the poison and somebody still drank it. Extra points!</p>` : ''}<div class="card">${this.log(r)}</div>` };
  }
};
