'use strict';
/* =====================================================================
   HUNGRY BEANS — tic-tac-toe where bigger beans swallow smaller ones
   (loaded after game.js, which calls the gb* functions; borrows kdSet, kdOpt and kdElig from cards.js).
   Two sides, three sizes. Three of your color in a row wins. A bean can also be moved,
   but lifting it frees whatever is hiding underneath.
   The host's device checks every move; players are only sent the beans they could see on a real table.
   ===================================================================== */
const GB_INTRO_MS = 1500, GB_TIMES = [15, 30, 45, 60, 90], GB_MISSES = 3, GB_MAX = 90;
const GB_SIDES = { r: ['Red', '#f2452f', '🔴'], b: ['Blue', '#1e9be8', '🔵'] };
const GB_SIZES = ['', 'small', 'medium', 'big'];
const GB_CELLS = ['top left', 'top middle', 'top right', 'middle left', 'middle', 'middle right', 'bottom left', 'bottom middle', 'bottom right'];
const GB_LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const gbOther = s => s === 'r' ? 'b' : 'r';

/* =====================================================================
   THE RULES
   A bean is { s: side, z: size 1-3 }. "tops" is the board as everyone sees it: the top bean of each square, or null.
   A move goes from "h2" (a medium bean still off the board) or "c4" (your bean on square 4) to a square.
   ===================================================================== */
const gbTops = r => r.cells.map(c => c[c.length - 1] || null);
function gbSize(tops, hand, s, from){
  const m = /^(?:h([1-3])|c([0-8]))$/.exec(from); if (!m) return 0;
  if (m[1]) return hand[m[1] - 1] > 0 ? +m[1] : 0;
  const top = tops[m[2]]; return top && top.s === s ? top.z : 0;
}
function gbOk(tops, hand, s, from, to){
  const z = gbSize(tops, hand, s, from);
  if (!z || !Number.isInteger(to) || to < 0 || to > 8 || from === 'c' + to) return false;
  return !tops[to] || tops[to].z < z;
}
const gbTargets = (tops, hand, s, from) => GB_CELLS.map((_, i) => i).filter(i => gbOk(tops, hand, s, from, i));
const gbCanMove = (tops, hand, s) => ['h1', 'h2', 'h3', ...GB_CELLS.map((_, i) => 'c' + i)].some(f => gbTargets(tops, hand, s, f).length);
const gbLines = (tops, s) => GB_LINES.filter(l => l.every(i => tops[i] && tops[i].s === s));

/* =====================================================================
   HOST
   ===================================================================== */
const gbNm = pid => (H.S.players[pid] || {}).name || 'Someone';
const gbOnline = pid => !!(H.S.players[pid] && H.S.players[pid].online);
const gbNote = (pid, t) => { const r = H.S.r; r.log.push({ pid, t }); r.log = r.log.slice(-6); };
const gbSideName = s => { const r = H.S.r; return r.mode === 'teams' ? `The ${GB_SIDES[s][0]} team` : gbNm(r.teams[s][0]); };
// who plays, and on which side
function gbTeams(S, parts){
  const n = parts.length;
  if (n > 2 && S.settings.gmode !== 'king') { const L = shuffle(parts), k = Math.floor(n / 2); S.gQ = null; return { mode: 'teams', r: L.slice(0, k), b: L.slice(k) }; }
  if (n > 2) {                                              // winner stays on; everyone else waits in line
    const q = (S.gQ || []).filter(id => parts.includes(id)); for (const id of parts) if (!q.includes(id)) q.push(id);
    const champ = q.includes(S.gChamp) ? S.gChamp : null, line = q.filter(id => id !== champ), a = line[0], b = champ || line[1];
    S.gQ = [b, a, ...q.filter(id => id !== a && id !== b)];
    return { mode: 'king', r: [a], b: [b] };                // the challenger starts
  }
  const a = parts.find(id => id !== S.gRed && S.gRed) || pick(parts); S.gQ = null;       // two players: take turns going first
  return { mode: 'duel', r: [a], b: [parts.find(id => id !== a)] };
}
function gbStart(){
  const S = H.S, st = S.settings; for (const id of S.order) S.players[id].waiting = false;
  const parts = kdElig(S);
  if (parts.length < 2) { fxTo(S.hostPid, { kind: 'toast', msg: 'You need at least 2 beans online to play 🫘' }); queueBroadcast(); return false; }
  const t = gbTeams(S, parts), each = +st.gset === 2 ? 2 : 3, now = Date.now(); S.gRed = t.r[0];
  S.r = { kind: 'hungry', mode: t.mode, n: ++S.round, level: 1, room: false, players: [...t.r, ...t.b], teams: { r: t.r, b: t.b }, at: { r: -1, b: -1 },
          cells: GB_CELLS.map(() => []), hand: { r: [each, each, each], b: [each, each, each] }, hint: !!st.ghint, limit: (st.gtime || 30) * 1000,
          start: now + GB_INTRO_MS, ends: 0, side: 'r', turn: null, moves: 0, been: {}, miss: { r: 0, b: 0 }, seq: 1, last: null, log: [], rv: null };
  S.phase = 'gplay'; gbSeat('r'); queueBroadcast(); return true;
}
// give the turn to the next player on this side (teams take turns; anyone offline is passed over)
function gbSeat(s){
  const S = H.S, r = S.r, L = r.teams[s], n = L.length; let i = (r.at[s] + 1) % n;
  for (let k = 0; k < n; k++) if (gbOnline(L[(r.at[s] + 1 + k) % n])) { i = (r.at[s] + 1 + k) % n; break; }
  r.at[s] = i; r.side = s; r.turn = L[i]; r.seq++;
  r.ends = Math.max(Date.now(), r.start) + (gbOnline(r.turn) ? r.limit : 5000);
}
function gbNext(){
  const r = H.S.r, tops = gbTops(r), s = gbOther(r.side);
  if (gbCanMove(tops, r.hand[s], s)) return gbSeat(s);
  if (!gbCanMove(tops, r.hand[r.side], r.side)) return gbEnd(null, 'stuck', []);
  gbNote(r.turn, `goes again, because ${GB_SIDES[s][0]} can’t move anything`); gbSeat(r.side);
}
function gbNo(pid, msg){ fxTo(pid, { kind: 'toast', msg, sound: 'buzz' }); return false; }
function gbMove(pid, from, to){
  const S = H.S, r = S.r, s = r.side, tops = gbTops(r), z = gbSize(tops, r.hand[s], s, from);
  if (!z) return gbNo(pid, 'You can’t use that one.');
  if (!gbOk(tops, r.hand[s], s, from, to)) return gbNo(pid, from === 'c' + to ? 'Put it on a different square.' : 'Only a bigger bean can go there.');
  const ate = tops[to]; let freed = null;
  if (from[0] === 'h') r.hand[s][z - 1]--;
  else { const c = r.cells[+from[1]]; c.pop(); freed = c[c.length - 1] || null; }
  r.cells[to].push({ s, z }); r.miss[s] = 0; r.moves++;
  r.last = { pid, s, z, from, to, ate, freed, k: r.moves };
  gbNote(pid, `${from[0] === 'h' ? 'put' : 'moved'} a ${GB_SIZES[z]} bean ${from[0] === 'h' ? 'in' : 'to'} the ${GB_CELLS[to]}${ate ? ` and swallowed a ${GB_SIZES[ate.z]} ${GB_SIDES[ate.s][0].toLowerCase()} one` : ''}`);
  // a line that was hiding underneath was there first, so it beats the one just made
  const now = gbTops(r), theirs = gbLines(now, gbOther(s)), mine = gbLines(now, s);
  if (theirs.length) gbEnd(gbOther(s), 'reveal', theirs);
  else if (mine.length) gbEnd(s, 'line', mine);
  else {
    const key = gbOther(s) + r.cells.map(c => c.map(x => x.s + x.z).join('')).join('|') + r.hand.r + r.hand.b;
    r.been[key] = (r.been[key] || 0) + 1;
    if (r.been[key] >= 3 || r.moves >= GB_MAX) gbEnd(null, 'repeat', []); else gbNext();
  }
  queueBroadcast(); return true;
}
// out of time, or skipped by the host: the turn is lost. Three in a row loses the game
function gbAuto(){
  const r = H.S.r, s = r.side; r.miss[s]++; gbNote(r.turn, 'ran out of time');
  if (r.miss[s] >= GB_MISSES) gbEnd(gbOther(s), 'time', []);
  else { fxAll({ kind: 'toast', msg: `⌛ ${gbNm(r.turn)} ran out of time` }); gbNext(); }
  queueBroadcast();
}
function gbEnd(win, how, lines){
  const S = H.S, r = S.r, lose = win && gbOther(win), deltas = {};
  for (const pid of win ? r.teams[win] : r.players) if (S.players[pid]) { deltas[pid] = win ? 100 : 30; S.players[pid].score += deltas[pid]; }
  let streak = 0, next = null;
  if (r.mode !== 'teams') {
    const w = win && r.teams[win][0], l = win && r.teams[lose][0];
    S.gStreak = !w ? 0 : S.gChamp === w ? (S.gStreak || 0) + 1 : 1; S.gChamp = w || null; streak = S.gStreak;
    if (r.mode === 'king') {
      const out = win ? [l] : r.players; S.gQ = S.gQ.filter(id => !out.includes(id)).concat(out);
      const line = S.gQ.filter(id => id !== w && S.players[id]); next = w ? [line[0], w] : line.slice(0, 2);
    }
  } else S.gChamp = null;
  const pool = (window.DARES || {}).hungry || [], losers = win ? r.teams[lose].filter(id => S.players[id]) : [];
  const dare = S.settings.dares && pool.length && losers.length ? { pid: pick(losers), text: pick(pool) } : null;
  r.rv = { win, how, cells: [...new Set(lines.flat())], by: r.turn, name: win ? gbSideName(win) : '', loser: win ? r.lost || gbSideName(lose) : '', deltas, dare, streak, next, at: Date.now() + 200 };
  r.seq++; S.phase = 'gres'; S.done++;
}
function gbTick(now){ if (H.S.phase === 'gplay' && now > H.S.r.ends) gbAuto(); }
function gbSkip(){ if (H.S.phase === 'gplay') gbAuto(); }
function gbRemove(pid, name){
  const S = H.S, r = S.r, s = r.teams.r.includes(pid) ? 'r' : 'b', L = r.teams[s], i = L.indexOf(pid), mine = r.turn === pid;
  if (S.phase !== 'gplay') { r.players = r.players.filter(x => x !== pid); return; }
  if (L.length === 1) { r.lost = r.mode === 'teams' ? gbSideName(s) : name; r.players = r.players.filter(x => x !== pid); gbEnd(gbOther(s), 'gone', []); return; }
  L.splice(i, 1); r.players = r.players.filter(x => x !== pid);
  if (i <= r.at[s]) r.at[s]--;
  if (mine) gbSeat(s);                                      // a teammate takes over the turn
}
/* messages from players; returns true when the view changed. d.q is the turn they were looking at, so a double tap can't move twice */
function gbRecv(pid, d){
  const S = H.S, r = S.r; if (!r || r.kind !== 'hungry' || S.phase !== 'gplay' || d.t !== 'gmove') return false;
  return r.turn === pid && d.q === r.seq && gbMove(pid, String(d.from), +d.to);
}
/* what everyone may see. Swallowed beans are left out unless the host turned hints on */
function gbView(v, pid){
  const S = H.S, r = S.r;
  const R = v.r = { kind: 'hungry', mode: r.mode, n: r.n, level: 1, room: false, start: r.start, limit: r.limit, seq: r.seq, side: r.side, turn: r.turn,
    teams: r.teams, tops: gbTops(r), hand: r.hand, hint: r.hint, last: r.last, log: r.log };
  if (r.hint) R.under = r.cells.map(c => c.slice(0, -1).map(x => x.s));
  v.me.side = r.teams.r.includes(pid) ? 'r' : r.teams.b.includes(pid) ? 'b' : null;
  v.me.turn = S.phase === 'gplay' && r.turn === pid;
  if (r.mode === 'king' && !v.me.side) { const i = (S.gQ || []).filter(id => !r.players.includes(id)).indexOf(pid); v.me.line = i < 0 ? 0 : i + 1; }
  if (S.phase === 'gplay') R.ends = r.ends;
  if (S.phase === 'gres') R.rv = r.rv;
}
/* the host's choices in the lobby */
function gbSettings(st, s){
  if (s.gmode === 'teams' || s.gmode === 'king') st.gmode = s.gmode;
  if (GB_TIMES.includes(+s.gtime)) st.gtime = +s.gtime;
  if (s.gset === '2' || s.gset === '3') st.gset = +s.gset;
  if (s.ghint === '0' || s.ghint === '1') st.ghint = s.ghint === '1';
}

/* =====================================================================
   THE BEANS (all drawn here, no pictures)
   ===================================================================== */
function gbBean(s, z, cls){
  const col = GB_SIDES[s][1], st = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  // red ones have little horns, blue ones have feelers, so you can also tell them apart without the color
  let g = s === 'r' ? `<path d="M22 27Q14 10 22 0Q32 6 42 14Z" fill="#ffd23f" ${st}/><path d="M78 27Q86 10 78 0Q68 6 58 14Z" fill="#ffd23f" ${st}/>`
    : `<path d="M40 14Q36 2 27 1M60 14Q64 2 73 1" fill="none" ${st}/><circle cx="25" cy="2" r="6" fill="#ffd23f" ${st}/><circle cx="75" cy="2" r="6" fill="#ffd23f" ${st}/>`;
  g += `<path d="M11 114V52C11 26 27 9 50 9S89 26 89 52V114Q50 124 11 114Z" fill="${col}" ${st}/><path d="M22 60V50C22 36 29 25 40 21" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="7" stroke-linecap="round"/><path d="M13.500 100V112Q50 121 86.500 112V100Q50 110 13.500 100Z" fill="#000" fill-opacity=".13"/>`;
  if (z === 1) g += W(37, 56, 12) + W(63, 56, 12) + `<g class="pupil">${PU(39, 58, 6)}${PU(61, 58, 6)}</g><path d="M40 78Q50 88 60 78" fill="none" ${st}/><path d="M46 82H54V90H46Z" fill="#fff" stroke="${INK}" stroke-width="2.500"/>`;
  else if (z === 2) g += W(35, 50, 10) + W(63, 47, 14) + `<g class="pupil">${PU(37, 52, 5)}${PU(61, 49, 7)}</g><path d="M28 72Q50 78 72 70Q73 98 50 99Q29 98 28 72Z" fill="#5a1226" ${st}/><path d="M37 92Q50 80 63 92Q58 98 50 98T37 92Z" fill="#ff7d92"/><path d="M36 75L41 84L47 76M56 75L61 83L66 73" fill="#fff" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"/>`;
  else g += W(35, 42, 11) + W(65, 42, 11) + `<g class="pupil">${PU(38, 44, 5.5)}${PU(62, 44, 5.5)}</g><path d="M21 27L43 34M79 27L57 34" fill="none" ${st}/><path d="M19 62Q50 54 81 62Q86 106 50 107Q14 106 19 62Z" fill="#5a1226" ${st}/><path d="M31 97Q50 78 69 97Q62 105 50 105T31 97Z" fill="#ff7d92"/><path d="M22 61L30 75L39 59L50 74L61 59L70 75L78 61Q50 54 22 61Z" fill="#fff" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"/>`;
  return `<svg class="gb gz${z} ${cls || ''}" viewBox="0 -8 100 130" role="img" aria-label="${GB_SIZES[z]} ${GB_SIDES[s][0].toLowerCase()} bean">${g}</svg>`;
}

/* =====================================================================
   CLIENT
   ===================================================================== */
Object.assign(UI, { gSel: null, gTick: '' });
const GB_MODE_HINT = { teams: 'Two teams, shuffled every game. Teammates take turns, and you can help each other out loud.', king: 'Two beans play and everyone else watches. The winner stays on, and the loser goes to the back of the line.' };
const gbMode = () => V && V.set && V.set.gmode === 'king' ? 'king' : 'teams';
const gbLogoHTML = () => `<div class="glogo"><div>${gbBean('r', 1)}${gbBean('b', 2)}${gbBean('r', 3)}</div><span>HUNGRY BEANS</span></div>`;
function gbSettingsHTML(){
  const s = V.set;
  return `<div class="card" id="settings"><h3>⚙️ Game settings</h3>
  <div class="lbl">With 3 or more players</div>
  <div class="seg" id="sGMode"><button data-g="teams">🔴 Teams 🔵</button><button data-g="king">👑 Winner stays</button></div>
  <p class="small muted" id="gModeHint" style="margin:4px 0 12px"></p>
  <div class="sgrid">
    ${kdOpt('sGTime', '⏱ Time for each turn', GB_TIMES.map(t => [t, `${t} seconds`]), s.gtime || 30)}
    ${kdOpt('sGSet', '🫘 Beans for each side', [['3', '9 (three of each size)'], ['2', '6 (two of each size)']], s.gset || 3)}
    ${kdOpt('sGHint', '👀 Swallowed beans', [['0', 'Stay hidden'], ['1', 'Show as dots']], s.ghint ? 1 : 0)}
  </div>
  <label class="tog"><input type="checkbox" id="sDares" ${s.dares ? 'checked' : ''}> 🎲 The loser gets a dare</label>
  <label class="tog"><input type="checkbox" id="sPlay" ${s.hostPlays ? 'checked' : ''}> 🎮 I'm playing too</label>
  <button class="btn sm white" id="gRules" style="margin-top:14px">📖 How to play</button>
  </div>`;
}
const gbStartHint = n => n === 2 ? '2 players · one against one' : gbMode() === 'king' ? `${n} players · two play, ${n - 2} in line` : `${n} players · teams of ${Math.floor(n / 2)} and ${Math.ceil(n / 2)}`;
function gbRulesHTML(){
  const s = V.set;
  return `<b>🫘 Hungry Beans:</b> get three of your color in a row. Bigger beans swallow smaller ones.<br>With 3 or more players: <b>${gbMode() === 'king' ? 'winner stays on' : 'two teams'}</b> · ⏱ <b>${s.gtime || 30} s</b> a turn · <b>${s.gset === 2 ? 6 : 9}</b> beans each side · swallowed beans <b>${s.ghint ? 'leave a dot' : 'are hidden'}</b> · dares <b>${s.dares ? 'on' : 'off'}</b><br><button class="btn sm white" id="gRules" style="margin-top:10px">📖 How to play</button>`;
}
function gbPatchLobby(){
  $$('#sGMode button').forEach(b => b.classList.toggle('on', b.dataset.g === gbMode()));
  if ($('#gModeHint')) $('#gModeHint').textContent = GB_MODE_HINT[gbMode()];
  if ($('#gRules')) $('#gRules').onclick = gbRulesSheet;
}
function gbRulesSheet(){
  const row = (pic, t) => `<div class="grule"><div class="gpic">${pic}</div><div>${t}</div></div>`;
  sheet(`<h2>🫘 Hungry Beans</h2><p>Tic-tac-toe, but the beans are hungry. Get <b>three of your color in a row</b>: across, down or diagonal.</p>
    ${row(gbBean('r', 1) + gbBean('r', 2) + gbBean('r', 3), '<b>Three sizes.</b> On your turn, put any bean you have left on the board. You can start with a big one.')}
    ${row(gbBean('r', 3) + '<b>›</b>' + gbBean('b', 2), '<b>Swallow.</b> A bean can go on top of any <b>smaller</b> bean, theirs or your own. Same size doesn’t work, and nothing covers a big one.')}
    ${row('<b>↪</b>' + gbBean('b', 2), '<b>Move.</b> Instead of adding a bean, you can move one of yours that’s already on the board to any square it fits.')}
    ${row(gbBean('b', 3, 'glift') + gbBean('r', 1), '<b>Careful!</b> When you move a bean, whatever it swallowed is back. If that gives the other side three in a row, <b>they win</b>, even if you just made a line too. So remember what’s under there.')}
    ${row('<b>⌛</b>', `Run out of time and you lose your turn. Miss ${GB_MISSES} in a row and you lose the game. If the same position comes up three times, it’s a tie.`)}
    <div class="card small"><b>Points:</b> 100 for a win (everyone on the team gets it), 30 each for a tie.</div>`);
}

/* ---------- the board ---------- */
const gbBanner = () => `<div class="center gban"><span class="chip">Game ${V.r.n}</span> <button class="chip" id="gRules">📖 Rules</button></div>`;
const gbBoard = () => `<div class="gboard" id="gBoard"><i class="gv"></i><i class="gv g2"></i><i class="gh"></i><i class="gh g2"></i>${GB_CELLS.map((n, i) => `<button class="gcell" data-c="${i}" aria-label="${n}"></button>`).join('')}</div>`;
const gbTeam = s => V.r.mode === 'teams' ? `${GB_SIDES[s][0]} team` : V.r.teams[s][0] === ME.pid ? 'You' : P(V.r.teams[s][0]).name;
function drawGPlay(){
  const r = V.r, me = V.me; scrollTo(0, 0);
  $('#app').innerHTML = `${gbBanner()}
    <div class="card gtable${me.side ? '' : ' gwatch'}"><div class="gvs" id="gVs"></div>${gbBoard()}
      <div class="gstat" id="gStat"><div class="gturn" id="gTurn"></div><div class="timer" data-ends="${r.ends}"></div></div><p class="gneed" id="gNeed"></p></div>
    ${me.side ? '<div class="gtray" id="gTray"></div>' : `<div class="card center"><p class="muted" style="margin:0" id="gWatch"></p></div>`}
    <div class="card"><h3>📜 What happened</h3><div id="gLog"></div><button class="btn sm white" id="gRules2" style="margin-top:12px">📖 How to play</button></div>`;
  $('#gRules').onclick = $('#gRules2').onclick = gbRulesSheet;
  $$('#gBoard .gcell').forEach(b => b.onclick = () => gbTapCell(+b.dataset.c));
}
// what stands on each square, with the last move acted out
function gbPatchBoard(){
  const r = V.r, l = r.last;
  r.tops.forEach((t, i) => {
    const el = $(`.gcell[data-c="${i}"]`), to = l && l.to === i, from = l && l.from === 'c' + i, dots = r.under && r.under[i].length ? `<span class="gdots">${r.under[i].map(s => `<u class="${s}"></u>`).join('')}</span>` : '';
    kdSet(`.gcell[data-c="${i}"]`, `${to && l.ate ? gbBean(l.ate.s, l.ate.z, 'geaten') : ''}${t ? gbBean(t.s, t.z, to ? 'gdrop' : from ? 'grise' : '') : ''}${dots}${to && l.ate ? `<b class="gulp" data-k="${l.k}">GULP!</b>` : to ? `<!--${l.k}-->` : ''}`);
    el.setAttribute('aria-label', `${GB_CELLS[i]}: ${t ? `${GB_SIZES[t.z]} ${GB_SIDES[t.s][0].toLowerCase()} bean` : 'empty'}`);
    el.classList.toggle('last', !!(to || from));
  });
}
function patchGPlay(){
  const r = V.r, me = V.me, nm = esc(P(r.turn).name), mine = me.side, teams = r.mode === 'teams';
  kdSet('#gVs', ['r', 'b'].map(s => {
    const on = r.side === s, p = P(on ? r.turn : r.teams[s][0]), off = p.on === false;
    return `<div class="gside ${s}${on ? ' on' : ''}${off ? ' off' : ''}">${teams ? `<span class="gheads">${r.teams[s].slice(0, 4).map(id => `<span class="${id === r.turn ? 'now' : ''}">${beanSVG(P(id).av)}</span>`).join('')}${r.teams[s].length > 4 ? `<em>+${r.teams[s].length - 4}</em>` : ''}</span>` : beanSVG(p.av)}<div class="gwho"><div class="nm">${esc(gbTeam(s))}</div><div class="gleft">${[3, 2, 1].map(z => `<span class="${r.hand[s][z - 1] ? '' : 'none'}">${gbBean(s, z)}${r.hand[s][z - 1]}</span>`).join('')}</div></div></div>`;
  }).join(''));
  gbPatchBoard();
  kdSet('#gTurn', me.turn ? '👉 Your turn!' : `${GB_SIDES[r.side][2]} ${nm}’s turn`);
  $('#gStat').className = 'gstat' + (me.turn ? ' mine ' + r.side : '');
  if (me.side) {
    kdSet('#gTray', `<div class="ghead"><b>${teams ? `${GB_SIDES[mine][0]} team` : `You’re ${GB_SIDES[mine][0]}`}</b><span>${me.turn ? 'or move one on the board' : ''}</span></div><div class="gtrow">${[1, 2, 3].map(z => { const n = r.hand[mine][z - 1]; return `<button class="gpc" data-z="${z}" ${n ? '' : 'disabled'} aria-label="${n} ${GB_SIZES[z]} left">${gbBean(mine, z)}<b>${n}</b></button>`; }).join('')}</div>`);
    $$('#gTray .gpc').forEach(b => b.onclick = () => gbTapHand(+b.dataset.z)); $('#gTray').classList.toggle('wait', !me.turn);
  } else kdSet('#gWatch', me.spec ? '📺 You’re watching on the big screen.' : me.line ? `🍿 You’re watching. ${me.line === 1 ? 'You’re next!' : `${me.line - 1} ${me.line === 2 ? 'bean' : 'beans'} in front of you.`}` : '⏳ You join in on the next game.');
  kdSet('#gLog', r.log.length ? r.log.slice().reverse().map(l => `<div class="glog"><b>${l.pid === ME.pid ? 'You' : esc(P(l.pid).name)}</b> ${esc(l.t)}</div>`).join('') : '<p class="small muted" style="margin:0">Nothing yet. Red goes first.</p>');
  gbMarks();
}
// what's picked up, and where it could go
function gbMarks(){
  const r = V.r, me = V.me, sel = me.turn ? UI.gSel : null, can = sel ? gbTargets(r.tops, r.hand[me.side], me.side, sel) : [];
  $$('#gBoard .gcell').forEach((el, i) => { el.classList.toggle('sel', sel === 'c' + i); el.classList.toggle('can', can.includes(i)); el.classList.toggle('mine', !!(me.turn && !sel && r.tops[i] && r.tops[i].s === me.side && gbTargets(r.tops, r.hand[me.side], me.side, 'c' + i).length)); });
  $$('#gTray .gpc').forEach(b => b.classList.toggle('sel', sel === 'h' + b.dataset.z));
  kdSet('#gNeed', me.turn ? (sel ? (sel[0] === 'c' ? 'Tap a green square. Remember what’s under it!' : 'Tap a green square') : 'Tap a bean, then a square') : me.side && r.side === me.side ? 'Your teammate is playing. Help them out!' : r.mode === 'teams' ? `Playing for the ${GB_SIDES[r.side][0]} team` : 'Three in a row wins');
}
const gbWait = () => toast(V.me.side ? `Hold on, it’s ${P(V.r.turn).name}’s turn` : 'You’re watching this one 🍿');
function gbShake(el){ sfx('buzz'); if (el) { el.classList.remove('shakeX'); void el.offsetWidth; el.classList.add('shakeX'); } }
function gbTapHand(z){
  const r = V.r, me = V.me, from = 'h' + z; if (!me.turn) return gbWait();
  if (UI.gSel === from) UI.gSel = null;
  else if (!gbTargets(r.tops, r.hand[me.side], me.side, from).length) { gbShake($(`.gpc[data-z="${z}"]`)); toast(`There’s nowhere to put a ${GB_SIZES[z]} one right now`); return; }
  else UI.gSel = from;
  sfx('click'); vib(15); gbMarks();
}
function gbTapCell(i){
  const r = V.r, me = V.me, top = r.tops[i], el = $(`.gcell[data-c="${i}"]`), from = 'c' + i; if (!me.turn) return gbWait();
  const own = top && top.s === me.side, free = own && gbTargets(r.tops, r.hand[me.side], me.side, from).length;
  if (UI.gSel === from) { UI.gSel = null; sfx('click'); return gbMarks(); }                    // put it back down
  if (UI.gSel && gbOk(r.tops, r.hand[me.side], me.side, UI.gSel, i)) { if (send({ t: 'gmove', q: r.seq, from: UI.gSel, to: i })) UI.gSel = null; return; }
  if (free) { UI.gSel = from; sfx('click'); vib(15); return gbMarks(); }
  gbShake(el);
  toast(!UI.gSel ? (own ? 'That one can’t go anywhere right now' : top ? 'That one isn’t yours' : 'Pick one of your beans first') : 'Only a bigger bean can go there');
}

/* ---------- results ---------- */
function drawGRes(){
  const r = V.r, rv = r.rv, side = V.me.side, won = !!rv.win && side === rv.win, gone = hostNow() - rv.at, teams = r.mode === 'teams', you = side && rv.win && !teams; scrollTo(0, 0);
  const T = rv.cells.length ? 1500 : 500, at = (ms, cls) => ` class="kshow ${cls || ''}" style="animation-delay:${Math.round(ms - gone)}ms"`, nm = id => id === ME.pid ? 'You' : esc(P(id).name);
  const who = you && won ? 'You' : esc(rv.name), lost = you && !won ? 'You' : esc(rv.loser);
  const head = { line: `${who} got three in a row!`, reveal: `😱 ${nm(rv.by)} lifted the wrong bean!`, time: `⌛ ${lost} ran out of time`, gone: `👋 ${lost} left the game`, repeat: '🔁 Round and round you go', stuck: '🤷 Nobody can move' }[rv.how];
  const sub = { line: '', reveal: 'There was a line hiding underneath<br>', time: `${GB_MISSES} missed turns in a row<br>`, gone: '', repeat: 'That could go on forever<br>', stuck: '' }[rv.how];
  let h = `${gbBanner()}<div class="card gtable gend"><h2>${head}</h2>${gbBoard()}
    <div${at(T)}><div class="verdict ${rv.win ? 'win' : 'mid'}">${rv.win ? `🏆 ${teams && won ? 'Your team wins' : `${who} win${you && won ? '' : 's'}`}!` : '🤝 It’s a tie!'}<small>${sub}+${rv.win ? 100 : 30} points${teams || !rv.win ? ' each' : ''}</small></div>${rv.streak > 1 ? `<p class="gstreak">🔥 ${rv.streak} wins in a row</p>` : ''}</div></div>`;
  if (rv.dare) h += `<div${at(T + 700, 'card dare center')}><div class="lbl">🎲 Dare time for</div><h2>${esc(P(rv.dare.pid).name)}${rv.dare.pid === ME.pid ? ' (YOU 😬)' : ''}</h2><p class="dtext">${esc(rv.dare.text)}</p></div>`;
  if (rv.next && rv.next.length === 2 && rv.next.every(id => V.players.some(p => p.pid === id))) h += `<div class="card gnext"><div class="lbl">Up next</div><div class="row">${rv.next.map(id => `<span>${beanSVG(P(id).av)}<b>${nm(id)}</b></span>`).join('<i>against</i>')}</div></div>`;
  h += `<div class="card"><h3>🏆 Scores</h3>${scoreHTML(rv.deltas)}</div>`;
  if (V.isHost) h += `<button class="btn big pink" id="nextBtn">🫘 ${rv.next ? 'Next game' : 'Play again'}</button>
    <div class="row" style="margin-top:12px"><button class="btn grow white" id="lobbyBtn">🏠 Back to lobby</button><button class="btn grow red" id="endBtn2">🛑 End lobby</button></div>`;
  else h += '<p class="center muted">⏳ Waiting for the host to start the next one…</p>';
  $('#app').innerHTML = h; bindAfter(); $('#gRules').onclick = gbRulesSheet; gbPatchBoard();
  $$('#gBoard .gcell').forEach((el, i) => { el.tabIndex = -1; const k = rv.cells.indexOf(i); el.style.setProperty('--d', `${Math.round(650 + Math.max(0, k) * 170 - gone)}ms`); el.classList.add(k >= 0 ? 'gwin' : 'gdim'); });
  if (!rv.cells.length) $('#gBoard').classList.add('gplain');
  const key = lastKey, later = (ms, f) => { if (ms - gone > -400) setTimeout(() => { if (lastKey === key) f(); }, Math.max(0, ms - gone)); };
  if (r.last && (rv.how === 'line' || rv.how === 'reveal')) later(50, () => gbSound(r.last));
  rv.cells.forEach((c, k) => later(650 + k * 170, () => { sfx('pop'); vib(40); }));
  later(T, () => { if (won) { sfx('fanfare'); confetti(200); vib([90, 40, 200]); } else if (side && rv.win) sfx('sad'); else { sfx('fanfare'); confetti(80); } });
  const k = V.code + ':' + V.round;
  if (!UI.claimed.includes(k)) {
    UI.claimed.push(k); LS.set('claimed', UI.claimed.slice(-200));
    if (side) { const st = LS.get('stats', { g: 0, w: 0, i: 0 }); st.g++; if (won) st.w++; LS.set('stats', st); }
  }
}

/* ---------- events, timers ---------- */
const gbScreenKey = base => V.phase === 'gplay' ? `${base}|${V.r.start}` : `${base}|${V.r.rv ? V.r.rv.at : ''}`;
function gbSound(l){
  if (!l.ate) return sfx('thud');
  SFX.n(.07, .3, 0, 1600, 'bandpass'); SFX.n(.07, .3, .11, 1300, 'bandpass'); SFX.t(330, .22, 'sine', .32, .2, 85);        // chomp, chomp, gulp
  if (l.z === 3) SFX.t(92, .42, 'sawtooth', .09, .55, 58);                                                                   // the big ones burp
}
function gbOnView(prev, v){
  const r = v.r, was = prev && prev.r && prev.r.kind === 'hungry' ? prev.r : null; if (!r || r.kind !== 'hungry') { UI.gSel = null; return; }
  const fresh = !was || was.start !== r.start, moved = fresh || was.seq !== r.seq;
  if (moved) UI.gSel = null;
  if (v.phase !== 'gplay' || !moved) return;
  if (fresh && hostNow() < r.start) [0, 1, 2].forEach(i => setTimeout(() => sfx('boing'), i * 220));
  else if (r.last && (!was || !was.last || was.last.k !== r.last.k)) gbSound(r.last);
  if (v.me.turn) { setTimeout(() => sfx('ding'), fresh ? 900 : 500); vib(70); }
}
function gbTicker(now){
  if (!inRoom() || !V || V.mode !== 'hungry' || V.phase !== 'gplay' || !V.r || !V.me.turn) return;
  const left = Math.ceil((V.r.ends - now) / 1000), key = V.r.seq + ':' + left;
  if (left > 0 && left <= 5 && key !== UI.gTick) { UI.gTick = key; sfx('tick'); vib(40); }
}
