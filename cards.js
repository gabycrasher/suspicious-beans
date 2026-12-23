'use strict';
/* =====================================================================
   BEAN CARDS — one lobby, two card games (loaded after game.js, which calls the kd* functions).
   Cutter: normal playing cards. Match the suit or the rank, first to finish wins,
           and the 7 of the cutter card's suit ends the game early.
           If the cutter card is a 7 itself, the cards are counted as soon as they're dealt.
   Color Beans: four colours, numbers and action cards. Original card art.
   The host's device deals and checks every move; each player is only sent their own hand.
   ===================================================================== */
const KD_FIN_MS = 5200, KD_DEAL_MS = 2200, KD_SHUF_MS = 2600, KD_CUT_MS = 1500, KD_SEVEN_MS = 1500, KD_TIMES = [15, 30, 45, 60];
const KD_SUITS = { S: ['Spades', '♠\uFE0E', 'B'], H: ['Hearts', '♥\uFE0E', 'R'], C: ['Flowers', '♣\uFE0E', 'B'], D: ['Diamonds', '♦\uFE0E', 'R'] };
const KD_COLS = { r: ['Red', '#e5383b'], y: ['Yellow', '#f7b500'], g: ['Green', '#2fa84f'], b: ['Blue', '#2b7de9'] };
const KD_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const KD_NAMES = { cut: 'Cutter', color: 'Color Beans' };

/* ---------------- cards ----------------
   A card id is its code plus which copy it is: "S10.0" = 10 of spades from the first deck.
   Cutter:      S H C D + rank, XB = black joker, XR = red joker
   Color Beans: r y g b + 0-9, S skip, R reverse, + pick 2;  w = wild, w4 = wild pick 4 */
const kdCode = id => String(id).split('.')[0];
function kdParse(id){
  const c = kdCode(id);
  if (c[0] === 'X') return { c, j: true, r: 'X', s: null, col: c[1] };
  if (c === 'w' || c === 'w4') return { c, w: true, r: c, s: null };
  if (KD_COLS[c[0]]) return { c, r: c.slice(1), s: c[0] };
  return { c, r: c.slice(1), s: c[0], col: KD_SUITS[c[0]][2] };
}
function kdSay(id){
  const x = kdParse(id);
  if (x.j) return x.col === 'B' ? 'black Joker' : 'red Joker';
  if (x.w) return x.r === 'w4' ? 'Wild +4' : 'Wild';
  if (KD_COLS[x.s]) return `${KD_COLS[x.s][0]} ${{ S: 'Skip', R: 'Reverse', '+': '+2' }[x.r] || x.r}`;
  return x.r + KD_SUITS[x.s][1];
}
const kdSuitSay = s => KD_SUITS[s] ? `${KD_SUITS[s][1]} ${KD_SUITS[s][0]}` : KD_COLS[s][0];
function kdNewDeck(game, decks){
  const out = [];
  for (let d = 0; d < decks; d++) {
    if (game === 'color') {
      for (const s in KD_COLS) for (const v of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'S', 'R', '+']) for (let k = 0; k < (v === '0' ? 1 : 2); k++) out.push(`${s}${v}.${d}${k}`);
      for (let k = 0; k < 4; k++) out.push(`w.${d}${k}`, `w4.${d}${k}`);
    } else {
      for (const s in KD_SUITS) for (const v of KD_RANKS) out.push(`${s}${v}.${d}`);
      out.push(`XB.${d}`, `XR.${d}`);
    }
  }
  return out;
}
// what a card left in your hand is worth when the cards are tallied
function kdPts(id){
  const x = kdParse(id);
  if (x.w) return 50;
  if (KD_COLS[x.s]) return /\d/.test(x.r) ? +x.r : 20;
  if (x.j) return 50;
  if (x.c === 'SA') return 60;
  return { A: 15, 2: 20, 3: 30, J: 11, Q: 12, K: 13 }[x.r] || +x.r;
}
const kdOrder = id => { const x = kdParse(id); return x.j || x.w ? 900 + x.c.length : Object.keys(KD_COLS[x.s] ? KD_COLS : KD_SUITS).indexOf(x.s) * 50 + (KD_COLS[x.s] ? '0123456789SR+'.indexOf(x.r) : KD_RANKS.indexOf(x.r)); };
const kdSorted = ids => ids.slice().sort((a, b) => kdOrder(a) - kdOrder(b));

/* =====================================================================
   THE RULES
   ===================================================================== */
const kdTop = r => r.pile.length ? kdParse(r.pile[r.pile.length - 1]) : null;
const kdIsCut = (r, id) => { const x = kdParse(id); return !!r.cutter && x.r === '7' && x.s === kdParse(r.cutter).s; };
// nobody can cut until everyone has had two turns, or whoever starts could end it at once
const kdCanCut = r => !!r.cutter && r.turns > r.cutAt;
// may this card be put down right now (on its own, or as the first of several)?
function kdOk(r, id){
  const x = kdParse(id), top = kdTop(r), p = r.pend;
  if (r.drawn && id !== r.drawn) return false;
  if (r.game === 'color') {
    if (p) return r.opts.stack && (x.r === 'w4' || (p.k === '+' && x.r === '+'));
    return !!x.w || x.s === (r.ask || top.s) || (!top.w && x.r === top.r);
  }
  if (p) {                                                  // cards are being given to this player: block, pass on or cut down
    if (x.c === 'SA') return true;                          // the A Master blocks anything
    if (p.k === 'X') return !!x.j;
    if (x.j) return x.col === top.col;                      // black joker on ♠ and ♣, red joker on ♥ and ♦
    return x.r === p.k || ((x.r === '2' || x.r === '3') && x.s === top.s);
  }
  if (r.open || !top || x.r === 'A') return true;
  if (r.ask) return x.j ? x.col === KD_SUITS[r.ask][2] : x.s === r.ask;
  if (x.j || top.j) return (x.j && top.j) || x.col === top.col;
  return x.s === top.s || x.r === top.r;
}

/* =====================================================================
   HOST
   ===================================================================== */
const kdElig = S => S.order.filter(id => { const q = S.players[id]; return q.online && !q.spec && !(id === S.hostPid && !S.settings.hostPlays); });
const kdDecks = (game, n, set) => +set || (game === 'color' ? (n > 10 ? 2 : 1) : n <= 4 ? 1 : n <= 9 ? 2 : 3);
function kdPer(game, n, decks, set){
  const total = decks * (game === 'color' ? 108 : 54);
  return Math.max(3, Math.min(+set || (game === 'color' ? 7 : 9), Math.floor(total * (+set ? .8 : .7) / n)));
}
function kdStart(){
  const S = H.S, st = S.settings;
  for (const id of S.order) S.players[id].waiting = false;
  const parts = kdElig(S), n = parts.length;
  if (n < 2) { fxTo(S.hostPid, { kind: 'toast', msg: 'You need at least 2 beans online to play 🃏' }); queueBroadcast(); return false; }
  const game = st.kgame === 'color' ? 'color' : 'cut', decks = kdDecks(game, n, st.kdeck), per = kdPer(game, n, decks, st.khand);
  let deck = shuffle(kdNewDeck(game, decks)), cutter = null; const hands = {}, pile = [];
  const take = f => deck.splice(deck.findIndex(id => f(kdParse(id))), 1)[0];
  if (game === 'cut') cutter = take(x => !x.j);          // turned face up under the deck for the whole game
  for (const id of parts) hands[id] = [];
  for (let k = 0; k < per; k++) for (const id of parts) hands[id].push(deck.pop());
  if (game === 'color') pile.push(take(x => /\d/.test(x.r) && !x.w));
  // the start moves one seat along every deal
  const from = S.order.indexOf(S.kFirst), first = from < 0 ? pick(parts) : S.order.slice(from + 1).concat(S.order.slice(0, from + 1)).find(id => parts.includes(id));
  S.kFirst = first;
  // shuffle, turn the cutter card up, deal, then the first turn starts. A 7 as the cutter card ends it there: nobody plays
  const deal = Date.now() + KD_SHUF_MS + (cutter ? KD_CUT_MS : 0), seven = !!cutter && kdParse(cutter).r === '7';
  S.r = { kind: 'cards', game, n: ++S.round, level: 1, room: !!st.room, players: parts, hands, deck, pile, cutter, decks, per,
          opts: { stack: !!st.kstack, multi: !!st.kmulti, count: st.kcount === 'points' ? 'points' : 'cards' },
          limit: (st.ktime || 30) * 1000, deal, start: deal + KD_DEAL_MS, seven, ends: 0, turn: first, dir: 1, turns: 1, cutAt: 2 * n,
          pend: null, ask: null, open: game === 'cut', drawn: null, bluff: null, called: {}, risk: null, miss: {}, dry: 0,
          seq: 1, last: null, log: [], fin: null, rv: null };
  S.phase = 'kplay'; kdClock(); if (seven) S.r.ends = S.r.start + KD_SEVEN_MS;
  queueBroadcast(); return true;
}
function kdClock(){
  const S = H.S, r = S.r, q = S.players[r.turn], lim = !q || !q.online ? 5000 : (r.miss[r.turn] || 0) >= 2 ? Math.min(10000, r.limit) : r.limit;
  r.ends = Math.max(Date.now(), r.start) + lim;
}
const kdNm = pid => (H.S.players[pid] || {}).name || 'Someone';
const kdNote = (pid, t) => { const r = H.S.r; r.log.push({ pid, t }); r.log = r.log.slice(-6); };
const kdTell = (msg, sound, big) => fxAll({ kind: 'toast', msg, sound, big });
function kdNo(pid, msg){ fxTo(pid, { kind: 'toast', msg, sound: 'buzz' }); return false; }
const kdSeat = (r, steps) => { const L = r.players, n = L.length, i = L.indexOf(r.turn); return L[(((i + r.dir * steps) % n) + n) % n]; };
function kdEndTurn(steps){
  const r = H.S.r;
  r.turn = kdSeat(r, steps == null ? 1 : steps); r.turns++; r.seq++; r.drawn = null; kdClock();
}
// deal n cards from the deck, shuffling the played pile back in when it runs out
function kdGive(pid, n){
  const r = H.S.r, got = [];
  while (got.length < n) {
    if (!r.deck.length) { if (r.pile.length < 2) break; const top = r.pile.pop(); r.deck = shuffle(r.pile); r.pile = [top]; }
    got.push(r.deck.pop());
  }
  r.hands[pid].push(...got); delete r.called[pid]; if (r.risk === pid) r.risk = null;
  return got;
}
function kdPut(pid, ids, suit){
  const S = H.S, r = S.r, hand = r.hands[pid];
  let cs = [...new Set((Array.isArray(ids) ? ids : []).slice(0, 12).map(String))];
  if (!cs.length || cs.some(id => !hand.includes(id))) return false;
  const x = kdParse(cs[0]);
  if (cs.length > 1) {
    if (!r.opts.multi) return kdNo(pid, 'One card at a time in this game.');
    if (x.w || cs.some(id => kdParse(id).r !== x.r)) return kdNo(pid, 'Cards played together have to match.');
  }
  if (r.drawn && (cs.length > 1 || cs[0] !== r.drawn)) return kdNo(pid, 'Play the card you just picked, or keep it.');
  // the first card has to fit; the rest only have to match it. Nobody is told beforehand what fits: a wrong card costs you
  const lead = cs.find(id => kdOk(r, id));
  if (!lead) return kdFine(pid, cs);
  if (lead !== cs[0]) cs = [lead, ...cs.filter(id => id !== lead)];
  const n = cs.length, left = hand.length - n, block = r.game === 'cut' && !!r.pend && x.r === 'A';
  const less = r.game === 'cut' && x.r === '2' && r.pend && r.pend.k === '3' ? Math.max(0, r.pend.n - 2 * n) : 0;    // a 2 on a 3: pick only what's left over
  const asks = left > 0 && (x.w || (r.game === 'cut' && x.r === 'A' && !block));
  if (asks && !(r.game === 'color' ? KD_COLS : KD_SUITS)[suit]) return kdNo(pid, 'Choose what you want first.');
  const had = r.game === 'color' && hand.some(id => !cs.includes(id) && kdParse(id).s === (r.ask || kdTop(r).s));
  const before = r.pend;
  r.hands[pid] = hand.filter(id => !cs.includes(id)); r.miss[pid] = 0; r.dry = 0; r.risk = null;
  // that was the last card: everyone waits for it to turn over. In Color Beans a last +2 or Wild +4 still counts (Uno's own rule)
  if (!left && !less) return kdFinal(pid, cs, r.game !== 'color' || !/^(\+|w4)$/.test(x.r) ? 0 : (x.r === '+' ? 2 * n : 4) + (r.opts.stack && before ? before.n : 0));
  r.pile.push(...cs); r.open = false; r.ask = asks ? suit : null; r.pend = null; r.bluff = null;
  r.last = { pid, act: 'put', cs: cs.map(kdCode) };
  const what = cs.map(kdSay).join(' + '), base = r.opts.stack && before ? before.n : 0, two = r.players.length === 2;
  let note = `played ${what}`, steps = 1;
  if (r.game === 'cut' && kdCanCut(r) && cs.some(id => kdIsCut(r, id))) { r.last.cut = true; return kdTally(pid); }
  switch (r.game === 'color' ? 'c' + x.r : x.r) {
    case '8': case 'cS': steps = 1 + Math.min(n, r.players.length - 1); note += two ? ' and goes again' : ` and skipped ${n > 1 ? n + ' beans' : kdNm(kdSeat(r, 1))}`; break;
    case 'J': case 'cR':
      if (two) { steps = 2; note += ' and goes again'; }
      else if (n % 2) { r.dir *= -1; note += ' and turned the game around'; }
      break;
    case 'A':
      if (block) { r.open = true; note = `blocked it with the A Master. ${kdNm(kdSeat(r, 1))} can play anything`; kdTell(`🛡️ ${kdNm(pid)} blocked ${before.n} cards with the A Master!`, 'loot'); }
      else { note += ` and asked for ${kdSuitSay(suit)}`; fxAll({ kind: 'sfx', s: 'ding' }); }
      break;
    case '2':
      if (before && before.k === '3') { const got = kdGive(pid, less).length; note += got ? ` and only picks ${got}` : ' and picks nothing'; }
      else r.pend = { k: '2', n: base + 2 * n };
      break;
    case '3': r.pend = { k: '3', n: base + 3 * n }; break;
    case 'X': r.pend = { k: 'X', n: base + 5 * n }; break;
    case 'c+': r.pend = { k: '+', n: base + 2 * n }; break;
    case 'cw': note += ` and chose ${KD_COLS[suit][0]}`; break;
    case 'cw4': r.pend = { k: 'w4', n: base + 4 }; if (!before) r.bluff = { by: pid, had }; note += ` and chose ${KD_COLS[suit][0]}`; break;
  }
  kdNote(pid, note);
  if (r.hands[pid].length === 1) {
    if (r.game === 'color' && !r.called[pid]) { r.risk = pid; r.riskAt = Date.now(); }
    else kdTell(`😰 ${kdNm(pid)} has ONE card left!`, 'heart', true);
  }
  kdEndTurn(steps);
  if (r.pend) fxTo(r.turn, { kind: 'sfx', s: 'boing' });
  queueBroadcast(); return true;
}
// a wrong card: it goes back to your hand, you pick one more (on top of any cards aimed at you), and your turn is over
function kdFine(pid, cs){
  const r = H.S.r, n = kdGive(pid, (r.pend ? r.pend.n : 0) + 1).length, what = cs.map(kdSay).join(' + '), many = cs.length > 1;
  r.pend = null; r.bluff = null; r.risk = null; r.miss[pid] = 0;
  if (n) r.dry = 0; else r.dry++;
  r.last = { pid, act: 'fine', n, cs: cs.map(kdCode), at: r.turns };
  kdNote(pid, `played ${what}, but ${many ? 'they don’t' : 'it doesn’t'} fit: took ${many ? 'them' : 'it'} back${n ? ` and picked ${n} more` : ''}`);
  kdTell(`❌ ${what} ${many ? 'don’t' : 'doesn’t'} fit! ${kdNm(pid)} ${n ? `picks ${n} more` : `takes ${many ? 'them' : 'it'} back`}.`, 'buzz');
  if (r.dry >= r.players.length) return kdTally(null);
  kdEndTurn(); queueBroadcast(); return true;
}
function kdPick(pid){
  const S = H.S, r = S.r, p = r.pend; if (r.drawn) return false;
  const got = kdGive(pid, p ? p.n : 1), n = got.length; r.risk = null;
  r.last = { pid, act: 'pick', n };
  if (n) r.dry = 0; else r.dry++;
  if (p) { r.pend = null; r.bluff = null; kdNote(pid, `picked ${n} cards`); kdTell(`😱 ${kdNm(pid)} picks ${n} cards!`, 'thud'); }
  else kdNote(pid, n ? 'picked a card' : 'had to pass (no cards left to pick)');
  if (r.dry >= r.players.length) return kdTally(null);      // nobody can move and there's nothing left to pick
  // a card you chose to pick may go down straight away; cards you were made to pick (2, 3, Joker, +2, Wild +4) end your turn.
  // We ask every time, or the question itself would say that it fits
  if (!p && n) { r.drawn = got[0]; r.seq++; r.ends = Math.max(r.ends, Date.now() + 8000); queueBroadcast(); return true; }
  kdEndTurn(); queueBroadcast(); return true;
}
// Color Beans: "you had the right colour, so that Wild +4 wasn't allowed"
function kdDoubt(pid){
  const r = H.S.r, b = r.bluff; if (!b || !r.pend || !r.players.includes(b.by)) return false;
  r.bluff = null; r.risk = null;
  if (b.had) {
    r.pend = null; const n = kdGive(b.by, 4).length; r.last = { pid: b.by, act: 'pick', n }; r.seq++; kdClock();
    kdNote(b.by, `was bluffing and picks ${n}`); kdTell(`🤥 ${kdNm(b.by)} was bluffing! They pick ${n} instead.`, 'fanfare', true);
  } else {
    r.pend = null; const n = kdGive(pid, 6).length; r.last = { pid, act: 'pick', n };
    kdNote(pid, `doubted it, was wrong, and picks ${n}`); kdTell(`😬 No bluff! ${kdNm(pid)} picks ${n}.`, 'sad', true); kdEndTurn();
  }
  queueBroadcast(); return true;
}
// the player ran out of time (or the host skipped them)
function kdAuto(){
  const r = H.S.r, pid = r.turn; r.miss[pid] = (r.miss[pid] || 0) + 1;
  if (!r.drawn) kdPick(pid);
  if (H.S.phase === 'kplay' && r.drawn) { kdEndTurn(); queueBroadcast(); }
}
function kdFinal(pid, cs, owe){
  const S = H.S, r = S.r, now = Date.now();
  r.fin = { pid, cs, owe, at: now, ends: now + KD_FIN_MS }; r.pend = null; r.bluff = null; r.drawn = null; r.seq++;
  kdNote(pid, cs.length > 1 ? `put down their last ${cs.length} cards…` : 'put down their last card…');
  S.phase = 'kfin'; queueBroadcast(); return true;
}
// the game was cut (or is stuck, or never started because the cutter card is a 7): count everyone's cards
function kdTally(by){
  const r = H.S.r, L = r.players.map(id => ({ id, n: r.hands[id].length, p: r.hands[id].reduce((t, c) => t + kdPts(c), 0) }));
  const key = r.seven || r.opts.count === 'points' ? ['p', 'n'] : ['n', 'p'];
  L.sort((a, b) => a[key[0]] - b[key[0]] || a[key[1]] - b[key[1]]);
  return kdRes(r.seven ? 'seven' : by ? 'cut' : 'stuck', L.filter(x => x.n === L[0].n && x.p === L[0].p).map(x => x.id), by);
}
function kdRes(how, win, by){
  const S = H.S, r = S.r, deltas = {};
  const rows = r.players.map(pid => ({ pid, n: r.hands[pid].length, p: r.hands[pid].reduce((t, c) => t + kdPts(c), 0), cs: kdSorted(r.hands[pid]).map(kdCode) }))
    .sort((a, b) => win.includes(b.pid) - win.includes(a.pid) || (how === 'seven' || (r.opts.count === 'points' && how !== 'out') ? a.p - b.p : a.n - b.n || a.p - b.p));
  const rest = rows.filter(x => !win.includes(x.pid)), prize = how === 'seven' ? 100 : r.game === 'color' ? rest.reduce((t, x) => t + x.p, 0) : Math.min(250, 100 + 5 * rest.reduce((t, x) => t + x.n, 0));
  for (const pid of win) if (S.players[pid]) { deltas[pid] = prize; S.players[pid].score += prize; }
  let dare = null;
  const pool = (window.DARES || {}).cards || [], low = rest[rest.length - 1];
  if (S.settings.dares && pool.length && low) dare = { pid: low.pid, text: pick(pool) };
  r.rv = { how, win, by: by || null, got: r.fin && r.fin.got || null, cs: how === 'seven' ? [kdCode(r.cutter)] : r.fin ? r.fin.cs.map(kdCode) : r.last && r.last.cs ? r.last.cs : [], rows, deltas, dare, at: Date.now() + 200 };
  r.seq++; S.phase = 'kres'; S.done++; queueBroadcast(); return true;
}
function kdTick(now){
  const S = H.S, r = S.r;
  if (S.phase === 'kplay' && now > r.ends) { if (r.seven) kdTally(null); else kdAuto(); }
  else if (S.phase === 'kfin' && now > r.fin.ends) {
    r.pile.push(...r.fin.cs);
    if (r.fin.owe) { const who = kdSeat(r, 1), n = kdGive(who, r.fin.owe).length; r.fin.got = { pid: who, n }; kdNote(who, `picked ${n} cards from that last card`); }
    kdRes('out', [r.fin.pid]);
  }
}
function kdSkip(){ const S = H.S, r = S.r; if (S.phase === 'kplay') { if (r.seven) kdTally(null); else if (Date.now() >= r.deal) kdAuto(); } else if (S.phase === 'kfin') r.fin.ends = 0; }
function kdRemove(pid){
  const S = H.S, r = S.r; if (S.phase === 'kres') { r.players = r.players.filter(x => x !== pid); return; }
  if (r.players.length <= 2 || (r.fin && r.fin.pid === pid)) { S.phase = 'lobby'; S.r = null; fxAll({ kind: 'toast', msg: 'Deal cancelled — not enough beans left 😅', big: true }); return; }
  const mine = r.turn === pid && S.phase === 'kplay' && !r.seven, next = mine ? kdSeat(r, 1) : r.turn;
  r.deck.unshift(...shuffle(r.hands[pid])); delete r.hands[pid];          // their cards go to the bottom of the deck
  r.players = r.players.filter(x => x !== pid);
  if (r.risk === pid) r.risk = null;
  if (r.bluff && r.bluff.by === pid) r.bluff = null;
  if (mine) { r.turn = next; r.turns++; r.seq++; r.drawn = null; r.pend = null; r.bluff = null; kdClock(); }
}
/* messages from players; returns true when the view changed. d.q is the move they were looking at, so a double tap can't act twice */
function kdRecv(pid, d){
  const S = H.S, r = S.r; if (!r || r.kind !== 'cards' || S.phase !== 'kplay' || r.seven || !r.players.includes(pid)) return false;
  const mine = r.turn === pid && d.q === r.seq, now = Date.now();
  switch (d.t) {
    case 'kput': return mine && kdPut(pid, d.ids, String(d.suit || ''));
    case 'kpick': if (!mine) return false; r.miss[pid] = 0; return kdPick(pid);
    case 'kkeep': if (!mine || !r.drawn) return false; r.miss[pid] = 0; kdNote(pid, 'kept it'); kdEndTurn(); return true;
    case 'kdoubt': if (!mine) return false; r.miss[pid] = 0; return kdDoubt(pid);
    case 'klast': {
      const n = r.hands[pid].length; if (r.game !== 'color' || r.called[pid] || !(n === 1 || (n === 2 && r.turn === pid))) return false;
      r.called[pid] = 1; if (r.risk === pid) r.risk = null;
      kdTell(`🫘 ${kdNm(pid)}: LAST BEAN!`, 'ding', true); return true;
    }
    case 'kcatch': {
      const who = r.risk; if (!who || who === pid || now - r.riskAt < 1200) return false;
      r.risk = null; const n = kdGive(who, 2).length;
      kdNote(who, `forgot to say “Last bean!” and picks ${n}`); kdTell(`🚨 ${kdNm(pid)} caught ${kdNm(who)}! No “Last bean!”, so pick ${n}.`, 'buzz', true); return true;
    }
  }
  return false;
}
/* what each player may see: their own hand, and only how many cards everyone else has */
function kdView(v, pid){
  const S = H.S, r = S.r, ph = S.phase, mine = ph === 'kplay' && r.turn === pid && !r.seven;
  const R = v.r = { kind: 'cards', game: r.game, n: r.n, level: 1, room: r.room, opts: r.opts, limit: r.limit, deal: r.deal, start: r.start, seven: r.seven, seq: r.seq, turn: r.seven ? null : r.turn, dir: r.dir,
    seats: r.players.map(id => ({ pid: id, n: (r.hands[id] || []).length })), pile: r.pile.slice(-3).map(kdCode), pileN: r.pile.length, deckN: r.deck.length,
    cutter: r.cutter && kdCode(r.cutter), canCut: kdCanCut(r), cutIn: Math.max(0, r.cutAt + 1 - r.turns), log: r.log };
  const hand = r.hands[pid];
  if (hand) v.me.hand = kdSorted(hand).map(id => ({ id }));          // not which ones fit: working that out is the game
  v.me.turn = mine;
  if (ph === 'kplay') {
    Object.assign(R, { ends: r.ends, pend: r.pend, ask: r.ask, open: r.open, last: r.last, doubt: !!(r.bluff && r.pend), risk: r.risk });
    if (mine) v.me.drawn = r.drawn;
    v.me.called = !!r.called[pid];
  }
  if (ph === 'kfin') R.fin = { pid: r.fin.pid, n: r.fin.cs.length, at: r.fin.at, ends: r.fin.ends };       // not which card: that's the big moment
  if (ph === 'kres') R.rv = r.rv;
}

/* the host's choices in the lobby */
function kdSettings(st, s){
  if (s.kgame === 'cut' || s.kgame === 'color') st.kgame = s.kgame;
  if (KD_TIMES.includes(+s.ktime)) st.ktime = +s.ktime;
  if (s.kstack === '0' || s.kstack === '1') st.kstack = s.kstack === '1';
  if (s.kmulti === '0' || s.kmulti === '1') st.kmulti = s.kmulti === '1';
  if (s.kcount === 'cards' || s.kcount === 'points') st.kcount = s.kcount;
  if (['0', '1', '2', '3'].includes(s.kdeck)) st.kdeck = +s.kdeck;
  if (['0', '5', '7', '9', '11'].includes(s.khand)) st.khand = +s.khand;
}

/* =====================================================================
   CARD ART (all drawn here, no pictures)
   ===================================================================== */
const KD_RED = '#d8263c', KD_BLACK = '#251a33';
const KD_BEAN = 'M50 20C74 17 88 40 83 62C80 75 80 82 83 94C86 114 66 126 46 121C23 115 12 92 15 67C18 41 28 23 50 20Z';
const KD_PIPS = (() => {
  const L = 36, M = 50, R = 64, two = ys => ys.flatMap(y => [[L, y], [R, y]]);
  return { 2: [[M, 34], [M, 106]], 3: [[M, 32], [M, 70], [M, 108]], 4: two([34, 106]), 5: [...two([34, 106]), [M, 70]], 6: two([33, 70, 107]), 7: [...two([33, 70, 107]), [M, 51]],
    8: [...two([33, 70, 107]), [M, 51], [M, 89]], 9: [...two([30, 57, 83, 110]), [M, 70]], 10: [...two([30, 57, 83, 110]), [M, 43], [M, 97]] };
})();
// shapes every card reuses, added to the page once
function kdDefs(){
  if ($('#kdDefs')) return;
  const q = Object.values(KD_COLS).map((c, i) => `<rect x="${i % 2 ? 50 : 0}" y="${i > 1 ? 70 : 0}" width="50" height="70" fill="${c[1]}"/>`).join('');
  document.body.insertAdjacentHTML('beforeend', `<svg id="kdDefs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <symbol id="k-H" viewBox="0 0 32 32"><path d="M16 30C4 21 1 15 1 9.5A7.6 7.6 0 0 1 16 7A7.6 7.6 0 0 1 31 9.5C31 15 28 21 16 30Z"/></symbol>
    <symbol id="k-S" viewBox="0 0 32 32"><path d="M16 1.5C22 9 30.5 14 30.5 20.5A6.6 6.6 0 0 1 18 24C18 27 19 29 21.5 30.5H10.5C13 29 14 27 14 24A6.6 6.6 0 0 1 1.5 20.5C1.5 14 10 9 16 1.5Z"/></symbol>
    <symbol id="k-D" viewBox="0 0 32 32"><path d="M16 .8C19 6 23 11.500 28 16C23 20.500 19 26 16 31.200C13 26 9 20.500 4 16C9 11.500 13 6 16 .8Z"/></symbol>
    <symbol id="k-C" viewBox="0 0 32 32"><path d="M16 1.200A6.700 6.700 0 0 1 21.200 12.200A6.800 6.800 0 1 1 18 23.200C18.200 26.500 19.300 29 21.800 30.500H10.200C12.700 29 13.800 26.500 14 23.200A6.800 6.800 0 1 1 10.800 12.200A6.700 6.700 0 0 1 16 1.200Z"/></symbol>
    <clipPath id="k-bean"><path d="${KD_BEAN}"/></clipPath>
    <symbol id="k-wild" viewBox="0 0 100 140"><g transform="rotate(20 50 70)"><g clip-path="url(#k-bean)">${q}</g><path d="${KD_BEAN}" fill="none" stroke="#fff" stroke-width="5"/></g></symbol>
  </defs></svg>`);
}
const kdPip = (s, cx, cy, w, col) => `<use href="#k-${s}" x="${cx - w / 2}" y="${cy - w / 2}" width="${w}" height="${w}" fill="${col}"${cy > 71 && w < 24 ? ` transform="rotate(180 ${cx} ${cy})"` : ''}/>`;
// a small round mark on every card that does something, so nobody has to remember the rules
function kdMark(x, cut){
  const at = (bg, inner) => `<g transform="translate(16 119)"><circle r="12" fill="${bg}" stroke="${INK}" stroke-width="2.5"/>${inner}</g>`;
  const tx = t => `<text y="5.200" text-anchor="middle" font-size="15" fill="#fff">${t}</text>`, ln = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (cut) return at('#ff4b4b', '<g fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round"><circle cx="-4" cy="5" r="2.600"/><circle cx="4" cy="5" r="2.600"/><path d="M-2.500 3L4 -7M2.500 3L-4 -7"/></g>');
  if (x.j) return at('#8a5cf6', tx('+5'));
  if (x.c === 'SA') return at('#d99a00', '<path d="M0 -7.500L6.500 -5V0C6.500 4.500 3.500 7 0 8.500C-3.500 7 -6.500 4.500 -6.500 0V-5Z" fill="#fff"/>');
  if (x.r === '2' || x.r === '3') return at('#8a5cf6', tx('+' + x.r));
  if (x.r === 'A') return at('#4d9de0', tx('?'));
  if (x.r === '8') return at('#ff8c42', ln('M-6 -4L-1 0L-6 4M0 -4L5 0L0 4'));
  if (x.r === 'J') return at('#1fa971', ln('M-6 -3H5M2 -6L5.500 -3L2 0M6 4H-5M-2 1L-5.500 4L-2 7'));
  return '';
}
function kdCard(code, cls, cut){
  const x = kdParse(code), T = (t, cx, cy, size, fill, extra) => `<text x="${cx}" y="${cy}" font-size="${size}" text-anchor="middle" fill="${fill}"${extra || ''}>${t}</text>`;
  let g = `<rect x="2" y="2" width="96" height="136" rx="12" fill="${x.s && KD_COLS[x.s] || x.w ? '#fff' : '#fffdf6'}" stroke="${INK}" stroke-width="3.5"/>`;
  const both = s => s + `<g transform="rotate(180 50 70)">${s}</g>`, line = ` stroke="${INK}" stroke-width="5" paint-order="stroke" stroke-linejoin="round"`;
  if (x.w || KD_COLS[x.s]) {
    const col = x.w ? INK : KD_COLS[x.s][1];
    g += `<rect x="8" y="8" width="84" height="124" rx="8" fill="${col}"/>`;
    // the skip and reverse symbols, big in the middle and small in the corners
    const sym = (cx, cy, k, c) => {
      const d = x.r === 'S' ? 'M0 -18A18 18 0 1 0 .1 -18M-12.700 12.700L12.700 -12.700' : 'M-15 -7H11M2 -17L13 -7L2 3M15 9H-11M-2 -1L-13 9L-2 19';
      return `<g transform="translate(${cx} ${cy}) scale(${k})" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${INK}" stroke-width="13"/><path d="${d}" stroke="${c}" stroke-width="7"/></g>`;
    };
    const small = x.w ? (x.r === 'w4' ? T('+4', 21, 30, 19, '#fff', line) : '') : x.r === 'S' || x.r === 'R' ? sym(20, 23, .42, '#fff') : T(x.r === '+' ? '+2' : x.r, x.r === '+' ? 21 : 18, 31, x.r === '+' ? 19 : 24, '#fff', line);
    if (x.w) g += '<use href="#k-wild" x="6" y="12" width="88" height="116"/>' + (x.r === 'w4' ? T('+4', 50, 87, 46, '#fff', line.replace('5', '8')) : '');
    else {
      g += `<g transform="translate(9 12.600) scale(.82) rotate(20 50 70)"><path d="${KD_BEAN}" fill="#fff" stroke="${INK}" stroke-width="4"/></g>`;
      g += x.r === 'S' || x.r === 'R' ? sym(50, 70, 1.1, col) : T(x.r === '+' ? '+2' : x.r, 50, x.r === '+' ? 86 : 91, x.r === '+' ? 46 : 62, col, line.replace('5', '7'));
      // a shape for each colour, for anyone who can't tell the colours apart
      g += `<g transform="translate(18 120)" fill="#fff" stroke="${INK}" stroke-width="2">${{ r: '<circle r="5"/>', y: '<path d="M0 -6L6 5H-6Z"/>', g: '<rect x="-5" y="-5" width="10" height="10"/>', b: '<path d="M0 -7L7 0L0 7L-7 0Z"/>' }[x.s]}</g>`;
    }
    g += both(small);
  } else if (x.j) {
    const col = x.col === 'R' ? KD_RED : KD_BLACK, word = [...'JOKER'].map((ch, i) => T(ch, 14, 24 + i * 15, 15, col)).join('');
    g += word + `<circle cx="58" cy="72" r="34" fill="${x.col === 'R' ? '#ffd9df' : '#dcd5e6'}"/>` + kdFace({ c: x.col === 'R' ? 6 : 14, h: 5, e: 0, m: 2 }, 32, 36, 54, 66) + kdMark(x);
  } else {
    const col = x.col === 'R' ? KD_RED : KD_BLACK;
    g += both(T(x.r, 15.5, 30, x.r === '10' ? 23 : 27, col, x.r === '10' ? ' letter-spacing="-2"' : '') + `<use href="#k-${x.s}" x="6.500" y="35" width="18" height="18" fill="${col}"/>`);
    if (KD_PIPS[x.r]) g += KD_PIPS[x.r].map(([a, b]) => kdPip(x.s, a, b, 19, col)).join('');
    else if (x.c === 'SA') g += `<circle cx="52" cy="70" r="29" fill="#ffe9a8"/>${kdPip('S', 52, 69, 46, '#d99a00')}<path d="M37 41L39 27L46 34L52 24L58 34L65 27L67 41Z" fill="#ffd23f" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"/>` + T('MASTER', 52, 112, 12, '#a86f00');
    else if (x.r === 'A') g += kdPip(x.s, 51, 70, 46, col);
    else g += `<rect x="27" y="20" width="46" height="100" rx="6" fill="${x.col === 'R' ? '#ffe6e0' : '#e4ecf7'}" stroke="${col}" stroke-width="1.800"/>` + kdFace({ c: { S: 4, H: 0, C: 2, D: 5 }[x.s], ...{ J: { h: 11, e: 6, m: 4 }, Q: { h: 7, e: 1, m: 0 }, K: { h: 1, e: 0, m: 1 } }[x.r] }, 26, 40, 48, 60);
    // the bottom-left mark covers nothing: that corner is empty on every card
    g += kdMark(x, cut);
  }
  return `<svg class="kc ${cls || ''}" viewBox="0 0 100 140" role="img" aria-label="${esc(kdSay(code))}">${g}</svg>`;
}
const kdFace = (av, x, y, w, h) => beanSVG(av).replace('<svg class="bean"', `<svg x="${x}" y="${y}" width="${w}" height="${h}"`);
const kdBack = (game, cls) => `<svg class="kc ${cls || ''}" viewBox="0 0 100 140" aria-hidden="true"><rect x="2" y="2" width="96" height="136" rx="12" fill="#fffdf6" stroke="${INK}" stroke-width="3.5"/><rect x="9" y="9" width="82" height="122" rx="7" fill="${game === 'color' ? INK : '#c22f55'}"/>
  ${game === 'color' ? '<use href="#k-wild" x="14" y="22" width="72" height="96"/>' : `<path d="M9 40L50 9L91 40M9 71L91 9M9 101L91 40M9 131L91 71M50 131L91 101M91 71L9 9M91 101L9 40M91 131L9 71M50 131L9 101" stroke="#e0708d" stroke-width="2.500" fill="none"/><g transform="translate(25 35) scale(.5) rotate(18 50 70)"><path d="${KD_BEAN}" fill="#ffd23f" stroke="${INK}" stroke-width="6"/><circle cx="38" cy="58" r="6" fill="${INK}"/><circle cx="62" cy="58" r="6" fill="${INK}"/><path d="M38 82Q50 94 62 82" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/></g>`}</svg>`;
const kdSuitSVG = s => `<svg class="ks" viewBox="0 0 32 32" aria-hidden="true"><use href="#k-${s}" fill="${KD_SUITS[s][2] === 'R' ? KD_RED : KD_BLACK}"/></svg>`;

/* =====================================================================
   CLIENT
   ===================================================================== */
Object.assign(UI, { kSel: [], kSeen: new Set(), kPeek: false, kAsk: 0, kTick: '', kSnd: 0 });
const KD_ROOM_HINT = ['Everyone plays on their own phone, from anywhere. Only you can see your cards.', 'You’re sitting together: your cards turn face down when it isn’t your turn, so nobody can peek. Put a laptop or TV on “watch only” as the table.'];
const KD_GAME_HINT = { cut: 'Normal playing cards. Match the flower, the heart, the number… First to finish wins, and a 7 can cut the game short.', color: 'Uno-style: match the color or the number, and don’t forget to call “Last bean!”' };
const kdGame = () => (V && V.set && V.set.kgame === 'color') ? 'color' : 'cut';
const kdBrand = () => kdGame() === 'color' ? '🌈 Color Beans' : '✂️ Cutter';
const kdSet = (sel, html) => { const el = $(sel); if (el && el._h !== html) { el._h = html; el.innerHTML = html; return true; } return false; };
function kdLogoHTML(){
  kdDefs(); const g = kdGame(), cs = g === 'color' ? ['r7', 'w', 'b2'] : ['HQ', 'SA', 'XR'];
  return `<div class="klogo" id="kLogo" data-g="${g}"><div class="kfan">${cs.map(c => kdCard(c)).join('')}</div><span>BEAN CARDS</span></div>`;
}
const kdOpt = (id, label, list, cur, cls) => `<label class="${cls || ''}">${label}<select id="${id}">${list.map(([v, t]) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
function kdSettingsHTML(){
  const s = V.set;
  return `<div class="card" id="settings"><h3>⚙️ Game settings</h3>
  <div class="lbl">Which game?</div>
  <div class="seg" id="sKGame"><button data-g="cut">✂️ Cutter</button><button data-g="color">🌈 Color Beans</button></div>
  <p class="small muted" id="kGameHint" style="margin:4px 0 12px"></p>
  <div class="lbl">Where are you playing?</div>
  <div class="seg" id="sRoom"><button data-v="0">🌍 Online</button><button data-v="1">🛋️ Same room</button></div>
  <p class="small muted" id="roomHint" style="margin:4px 0 12px"></p>
  <div class="sgrid">
    ${kdOpt('sKStack', '😱 Passing on a 2, 3 or Joker', [['0', 'Newest card only'], ['1', 'They add up (2+2=4)']], s.kstack ? 1 : 0)}
    ${kdOpt('sKMulti', '👯 Matching cards (Q + Q)', [['0', 'One card at a time'], ['1', 'Play them together']], s.kmulti ? 1 : 0)}
    ${kdOpt('sKTime', '⏱ Time for each turn', KD_TIMES.map(t => [t, `${t} seconds`]), s.ktime || 30)}
    ${kdOpt('sKHand', '🖐️ Cards each', [['0', 'Auto'], ['5', '5 cards'], ['7', '7 cards'], ['9', '9 cards'], ['11', '11 cards']], s.khand || 0)}
    ${kdOpt('sKDeck', '🃏 Decks', [['0', 'Auto'], ['1', '1 deck'], ['2', '2 decks'], ['3', '3 decks']], s.kdeck || 0)}
    ${kdOpt('sKCount', '✂️ Who wins a cut?', [['cards', 'Fewest cards'], ['points', 'Lowest points']], s.kcount || 'cards', 'kcutonly')}
  </div>
  <label class="tog"><input type="checkbox" id="sDares" ${s.dares ? 'checked' : ''}> 🎲 Whoever is left with the most cards gets a dare</label>
  <label class="tog"><input type="checkbox" id="sPlay" ${s.hostPlays ? 'checked' : ''}> 🎮 I'm playing too (I can't see anyone else's cards)</label>
  <button class="btn sm white" id="kRules" style="margin-top:14px">📖 How to play</button>
  </div>`;
}
function kdStartHint(n){
  const g = kdGame(), d = kdDecks(g, n, V.set.kdeck);
  return `${n} players · ${d} deck${d > 1 ? 's' : ''} · ${kdPer(g, n, d, V.set.khand)} cards each`;
}
function kdRulesHTML(){
  const s = V.set, g = kdGame();
  return `<b>${kdBrand()}:</b> ${KD_GAME_HINT[g]}<br>${s.room ? '🛋️ <b>Same room</b>' : '🌍 <b>Online</b>'} · ⏱ <b>${s.ktime || 30} s</b> a turn · passed-on cards <b>${s.kstack ? 'add up' : 'don’t add up'}</b> · matching cards <b>${s.kmulti ? 'go down together' : 'one at a time'}</b> · dares <b>${s.dares ? 'on' : 'off'}</b><br><button class="btn sm white" id="kRules" style="margin-top:10px">📖 How to play</button>`;
}
function kdPatchLobby(){
  const g = kdGame();
  $$('#sKGame button').forEach(b => b.classList.toggle('on', b.dataset.g === g));
  if ($('#kGameHint')) $('#kGameHint').textContent = KD_GAME_HINT[g];
  $$('.kcutonly').forEach(el => el.classList.toggle('hidden', g !== 'cut'));
  const logo = $('#kLogo'); if (logo && logo.dataset.g !== g) logo.outerHTML = kdLogoHTML();
  if ($('#kRules')) $('#kRules').onclick = () => kdRulesSheet(g, V.set.kstack, V.set.kmulti, V.set.kcount);
}
function kdRulesSheet(g, stack, multi, count){
  kdDefs();
  const fine = '<div class="krule"><div class="big-emoji">❌</div><div><b>No hints:</b> your phone won’t tell you which cards fit. Play a wrong one and you take it back, pick <b>one more</b> and lose your turn. If cards were aimed at you, you pick those too.</div></div>';
  const row = (c, t) => `<div class="krule">${(Array.isArray(c) ? c : [c]).map(x => kdCard(x, '', x === 'S7')).join('')}<div>${t}</div></div>`;
  const cut = `<p>Get rid of all your cards first. On your turn, play one card with the <b>same suit</b> or the <b>same number or letter</b> as the card on top. Can’t, or don’t want to? Pick one from the deck. You can play that card right away or keep it.</p>
    ${fine}${row('S8', '<b>8</b> skips the next bean. With two players you go again.')}${row('CJ', '<b>J</b> turns the game around. With two players you go again.')}
    ${row('HA', '<b>A</b> goes on anything. You ask for a suit, like Flowers, and the next bean has to play it. They can change it with their own A.')}
    ${row('D2', '<b>2</b>: the next bean picks 2 cards and loses their turn, so they can’t play after picking. They can block it with any other 2, a 3 of the same suit, the Joker of the same color, or the A Master.')}
    ${row('D3', '<b>3</b>: the same, but 3 cards. A 2 of the same suit cuts it down, so they only pick 1.')}
    ${row(['XB', 'XR'], '<b>Jokers</b>: pick 5. The black one goes on ♠\uFE0E and ♣\uFE0E, the red one on ♥\uFE0E and ♦\uFE0E. Only another Joker or the A Master blocks it.')}
    ${row('SA', '<b>The A Master (A♠\uFE0E)</b> blocks any 2, 3 or Joker aimed at you. Then the next bean can play anything.')}
    ${row('S7', `<b>Cutting:</b> one card lies face up under the deck. Say it’s the 6♠\uFE0E: then the <b>7♠\uFE0E</b> cuts the game. Your phone won’t point it out, so watch for it. Everyone’s cards are counted and whoever has the <b>${count === 'points' ? 'lowest points' : 'fewest cards'}</b> wins, so be careful when you use it. You can cut once everyone has had two turns.`)}
    ${row('H7', '<b>If the face-up card is a 7 itself</b>, there’s no game: everyone’s cards are counted straight away and the <b>lowest points</b> win.')}
    <p class="small muted">Points: numbers count as they are, J 11, Q 12, K 13, A 15, 2 is 20, 3 is 30, Joker 50, A Master 60.</p>`;
  const color = `<p>Get rid of all your cards first. Match the <b>color</b>, the <b>number</b> or the <b>symbol</b> on top. If you can’t, pick one card. You can play that one right away or keep it.</p>
    ${fine}${row('rS', '<b>Skip</b>: the next bean misses a turn.')}${row('gR', '<b>Reverse</b>: turns the game around. With two players you go again.')}${row('b+', '<b>+2</b>: the next bean picks 2 and misses a turn.')}
    ${row('w', '<b>Wild</b>: goes on anything. You choose the color.')}
    ${row('w4', '<b>Wild +4</b>: choose the color, and the next bean picks 4. You’re only supposed to play it when you have nothing in the current color. The next bean can <b>doubt</b> you: if you were bluffing, you pick the 4. If you weren’t, they pick 6.')}
    <div class="krule"><div class="big-emoji">🫘</div><div><b>Last bean!</b> Tap it when you’re about to have one card left. If you forget and someone catches you before the next bean plays, you pick 2.</div></div>
    <p class="small muted">The winner scores what’s left in everyone else’s hand: numbers as they are, Skip, Reverse and +2 are 20, wilds 50. If the last card is a +2 or a Wild +4, the next bean still picks those cards first, and they count.</p>`;
  sheet(`<h2>${g === 'color' ? '🌈 Color Beans' : '✂️ Cutter'}</h2>${g === 'color' ? color : cut}
    <div class="card small"><b>In this lobby:</b> passed-on cards ${stack ? '<b>add up</b> (a 2 on a 2 means 4 cards)' : '<b>don’t add up</b> (only the newest card counts)'}. ${multi ? 'Cards that match <b>can be played together</b>. The first one has to fit, and the last one ends up on top.' : 'You play <b>one card at a time</b>.'}</div>`);
}

/* ---------- the table ---------- */
function kdBanner(){
  const r = V.r;
  return `<div class="center kban"><span class="chip">Deal ${r.n}</span> <button class="chip" id="kRules">📖 Rules</button>${r.room ? ' <span class="chip">🛋️ Same room</span>' : ''}</div>`;
}
const kdBindRules = () => { const r = V.r; if ($('#kRules')) $('#kRules').onclick = () => kdRulesSheet(r.game, r.opts.stack, r.opts.multi, r.opts.count); };
// the deck splits in two and riffles back together, twice; then the cutter card turns up on top
function kdShufHTML(){
  const r = V.r, off = Math.round(r.deal - hostNow() - KD_SHUF_MS - (r.cutter ? KD_CUT_MS : 0));
  return `<div class="kshuf" id="kShuf" style="--off:${off}ms"><div class="kshd">${Array.from({ length: 12 }, (_, i) => `<i style="--i:${i};--d:${i % 2 ? 1 : -1}">${kdBack(r.game)}</i>`).join('')}${r.cutter ? `<span class="kturnup" style="--at:${KD_SHUF_MS}ms">${kdCard(r.cutter, '', r.seven)}</span>` : ''}</div>
    <div class="kshp"><b${r.cutter ? ` class="kgone" style="--at:${KD_SHUF_MS}ms"` : ''}>🔀 Shuffling…</b>${r.cutter ? `<b class="kcome" style="--at:${KD_SHUF_MS}ms">✂️ ${r.seven ? 'It’s a 7! Everyone counts' : `${esc(kdSay(r.cutter))} is face up`}</b>` : ''}</div></div>`;
}
function kdShufSound(r, left){
  const S = SFX, T = r.cutter ? left - KD_CUT_MS : left; if (T < KD_SHUF_MS - 700) return;          // joined halfway: no sound
  if (S.on()) for (const at of [.55, 1.7]) for (let i = 0; i < 18; i++) S.n(.022, .05 + i * .004, at + i * .026, 2400 + i * 60, 'bandpass');
  if (r.cutter) setTimeout(() => { if (V && V.r && V.r.start === r.start) { sfx(r.seven ? 'boom' : 'flip'); if (r.seven) vib([90, 40, 200]); } }, T);
}
function drawKPlay(){
  const r = V.r, me = V.me, left = r.deal - hostNow(); kdDefs(); scrollTo(0, 0);
  $('#app').innerHTML = `${kdBanner()}
    <div class="card ktable ${r.game}${left > 0 ? ' shuf' : ''}"><div class="kseats" id="kSeats"></div>
      <div class="kmid"><button class="kdeck" id="kDeck" aria-label="Pick a card"></button><div class="kpile" id="kPile"></div><div class="kside" id="kSide"></div></div>
      <div class="kstat"><div class="kturn" id="kTurn"></div><div class="timer" data-ends="${r.ends}"></div></div><p class="kneed" id="kNeed"></p>${left > 0 ? kdShufHTML() : ''}</div>
    ${me.hand ? '<div class="khandbox" id="kBox"><div class="khead" id="kHead"></div><div class="khand" id="kHand"></div><div class="row kacts" id="kActs"></div></div>' : `<div class="card center"><p class="muted" style="margin:0">${me.spec ? '📺 You’re watching. Cards stay secret here too.' : '⏳ You join in on the next deal.'}</p></div>`}
    <div class="card klogcard"><h3>📜 What happened</h3><div id="kLog"></div><button class="btn sm white" id="kRules2" style="margin-top:12px">📖 How to play</button></div>`;
  kdBindRules(); $('#kRules2').onclick = () => $('#kRules').onclick();      // short phones hide the one at the top
  $('#kDeck').onclick = () => { if (V.me.turn && !V.me.drawn) kdPickUp(); };
  if (left > 0) setTimeout(() => { const el = $('#kShuf'); if (el && V.phase === 'kplay' && V.r.start === r.start) { el.remove(); $('.ktable').classList.remove('shuf'); patchKPlay(); } }, left);
}
function patchKPlay(){
  const r = V.r, me = V.me, who = P(r.turn), nm = esc(who.name), game = r.game;
  // seats, in playing order; the arrows show which way it's going
  if (kdSet('#kSeats', r.seats.map((s, i) => {
    const p = P(s.pid), on = s.pid === r.turn, k = Math.min(s.n, 7);
    return `${i ? `<i class="karr${r.dir < 0 ? ' back' : ''}"></i>` : ''}<div class="kseat${on ? ' on' : ''}${s.pid === ME.pid ? ' me' : ''}${p.on === false ? ' off' : ''}${s.n === 1 ? ' last' : ''}" data-seat="${esc(s.pid)}">${beanSVG(p.av)}<div class="nm">${s.pid === ME.pid ? 'You' : esc(p.name)}</div><div class="kback">${Array.from({ length: k }, () => `<b class="${game}"></b>`).join('')}</div><div class="kn">${s.n}</div></div>`;
  }).join(''))) kdSeatInView();
  kdSet('#kDeck', `${r.cutter ? `<span class="kcutter">${kdCard(r.cutter)}</span>` : ''}${r.deckN ? kdBack(game, 'k1') + kdBack(game) : '<span class="kempty">empty</span>'}<small>${r.deckN} left</small>`);
  $('#kDeck').classList.toggle('go', !!(me.turn && !me.drawn));
  const put = r.last && r.last.act === 'put', fine = r.last && r.last.act === 'fine', from = r.last && r.last.pid === ME.pid ? 'up' : 'down';
  kdSet('#kPile', r.pile.length ? r.pile.map((c, i) => { const no = r.pileN - r.pile.length + i; return kdCard(c, i === r.pile.length - 1 && put ? 'drop ' + from : '').replace('<svg ', `<svg data-no="${no}" style="--r:${(no * 47 % 23) - 11}deg" `); }).join('') + (fine ? `<span class="kwrong ${from}" data-at="${r.last.at}">${r.last.cs.map((c, i, L) => kdCard(c).replace('<svg ', `<svg style="--r:${(i - (L.length - 1) / 2) * 13}deg" `)).join('')}<b>❌</b></span>` : '') : `<span class="kempty">${r.seven ? 'Nobody plays' : 'Play any card'}</span>`);
  $('#kPile').style.setProperty('--glow', r.ask && KD_COLS[r.ask] ? KD_COLS[r.ask][1] : 'transparent');
  kdSet('#kSide', r.pend ? `<div class="kpend">+${r.pend.n}</div>` : r.ask ? `<div class="kask">${KD_SUITS[r.ask] ? kdSuitSVG(r.ask) : `<i style="background:${KD_COLS[r.ask][1]}"></i>`}<small>${KD_SUITS[r.ask] ? KD_SUITS[r.ask][0] : KD_COLS[r.ask][0]}</small></div>`
    : r.cutter ? `<div class="kcutinfo"><b>✂️</b><small>${r.seven ? 'It’s a 7!' : r.canCut ? 'Cutting is on' : `No cutting for ${r.cutIn} turn${r.cutIn > 1 ? 's' : ''}`}</small></div>` : '');
  kdSet('#kTurn', r.seven ? '✂️ It’s a 7! Counting…' : me.turn ? (me.drawn ? `You picked ${esc(kdSay(me.drawn))}. Play or keep?` : r.pend ? (kdNoPass(r) ? `😱 You have to pick ${r.pend.n}` : `😱 Pick ${r.pend.n}, or block it!`) : '👉 Your turn!') : r.pend ? `😬 ${r.pend.n} cards are aimed at ${nm}` : `⏳ ${nm}’s turn`);
  $('.kstat').classList.toggle('mine', !!me.turn);
  kdSet('#kNeed', r.seven ? 'The face-up card is a 7, so the lowest points win' : r.open && !r.pend ? 'Anything goes: play any card you like' : 'Wrong card? You take it back and pick 1 more');
  kdSet('#kLog', r.log.length ? r.log.slice().reverse().map(l => `<div class="klog"><b>${l.pid === ME.pid ? 'You' : esc(P(l.pid).name)}</b> ${esc(l.t)}</div>`).join('') : `<p class="small muted" style="margin:0">Nothing yet. ${r.seven ? 'The face-up card is a 7, so the cards are just counted.' : game === 'color' ? 'Match the card on the table.' : 'The first bean can play any card.'}</p>`);
  if (me.hand) { $('#kBox').classList.toggle('hidden', !!$('#kShuf')); kdHand(); }
}
// Color Beans without "add up": cards aimed at you can never be passed on, whatever you're holding
const kdNoPass = r => !!r.pend && r.game === 'color' && !r.opts.stack;
// whoever's turn it is slides to the middle when the row of players is too long for the screen
function kdSeatInView(){
  const box = $('#kSeats'), el = $('#kSeats .on');
  if (el && box.scrollWidth > box.clientWidth) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' });
}
const kdHidden = () => V.r.room && !V.me.turn && !UI.kPeek;
function kdHand(){
  const r = V.r, me = V.me, box = $('#kHand'); if (!box || $('#kShuf')) return;          // no peeking while they're being shuffled
  const n = me.hand.length, wide = innerWidth >= 620, W = box.clientWidth || 330, many = n > (wide ? 20 : 16), flat = wide && innerHeight < 700, cw = wide ? (many ? 82 : 96) - (flat ? 14 : 0) : many ? 62 : 76, minStep = wide ? (many ? 28 : 34) : many ? 22 : 29;
  const perRow = Math.max(4, Math.floor((W - 8 - cw) / minStep) + 1), rows = Math.max(1, Math.ceil(n / perRow)), each = Math.ceil(n / rows), hid = kdHidden();
  const step = Math.min(cw + 6, each > 1 ? (W - 8 - cw) / (each - 1) : cw);
  let h = '';
  for (let k = 0; k < rows; k++) {
    const part = me.hand.slice(k * each, (k + 1) * each), mid = (part.length - 1) / 2, bend = rows === 1 && n > 2 ? Math.min(2.4, 14 / n) : 0, drop = Math.min(15, mid * mid * bend * .55);          // a big hand fans out flatter, or its ends slide under the buttons
    h += `<div class="krow" style="--up:${Math.round(cw * -.62)}px">${part.map((c, i) => {
      const isNew = !UI.kSeen.has(c.id), sel = UI.kSel.indexOf(c.id);
      return `<button class="kcb${sel >= 0 ? ' sel' : ''}${isNew ? ' new' : ''}" data-id="${esc(c.id)}" style="width:${cw}px;margin-left:${i ? (step - cw).toFixed(1) : 0}px;--rot:${((i - mid) * bend).toFixed(2)}deg;--y:${(mid ? ((i - mid) / mid) ** 2 * drop : 0).toFixed(1)}px${isNew ? `;animation-delay:${Math.round((k * each + i) * Math.min(70, 900 / n))}ms` : ''}">${hid ? kdBack(r.game) : kdCard(c.id)}${sel >= 0 && UI.kSel.length > 1 ? `<span class="kord">${sel + 1}</span>` : ''}</button>`;
    }).join('')}</div>`;
  }
  if (kdSet('#kHand', h)) $$('#kHand .kcb').forEach(b => b.onclick = () => kdTap(b.dataset.id));
  me.hand.forEach(c => UI.kSeen.add(c.id));
  if (kdSet('#kHead', `<b>🖐️ Your cards (${n})</b>${r.room && !me.turn ? `<button class="btn sm white" id="kPeek">${UI.kPeek ? '🙈 Hide' : '👀 Peek'}</button>` : ''}`) && $('#kPeek')) $('#kPeek').onclick = () => { UI.kPeek = !UI.kPeek; sfx('flip'); kdHand(); };
  kdActs();
}
function kdActs(){
  const r = V.r, me = V.me, sel = UI.kSel, n = me.hand.length; let h = '';
  if (me.turn && me.drawn) h = '<button class="btn grow pink" id="kPlay">🃏 Play it</button><button class="btn grow white" id="kKeep">🖐️ Keep it</button>';
  else if (me.turn) {
    const text = sel.length > 1 ? `Play ${sel.length} cards` : sel.length ? `Play ${esc(kdSay(sel[0]))}` : 'Tap a card';
    h = `${kdNoPass(r) ? '' : `<button class="btn grow pink" id="kPlay" ${sel.length ? '' : 'disabled'}>${text}</button>`}<button class="btn grow white" id="kPick">${r.pend ? `😱 Pick ${r.pend.n}` : '🃏 Pick 1'}</button>`;
    if (r.doubt) h += '<button class="btn full purple" id="kDoubt">🤨 Doubt it! (wrong = you pick 6)</button>';
  }
  if (r.game === 'color') {
    if (!me.called && (n === 1 || (n === 2 && me.turn))) h += '<button class="btn full mint kpulse" id="kLast">🫘 LAST BEAN!</button>';
    if (r.risk && r.risk !== ME.pid) h += `<button class="btn full red" id="kCatch">🚨 ${esc(P(r.risk).name)} forgot “Last bean!” Catch them!</button>`;
  }
  if (!kdSet('#kActs', h)) return;
  const on = (id, f) => { if ($(id)) $(id).onclick = f; }, q = () => V.r.seq;
  on('#kPlay', () => kdPlay()); on('#kPick', kdPickUp); on('#kKeep', () => send({ t: 'kkeep', q: q() })); on('#kDoubt', () => send({ t: 'kdoubt', q: q() }));
  on('#kLast', () => send({ t: 'klast' })); on('#kCatch', () => send({ t: 'kcatch' }));
}
function kdPickUp(){ UI.kSel = []; if (send({ t: 'kpick', q: V.r.seq })) sfx('pop'); }
function kdTap(id){
  const r = V.r, me = V.me; if (kdHidden()) { UI.kPeek = true; sfx('flip'); kdHand(); return; }
  if (r.seven) { toast('The face-up card is a 7, so nobody plays this time'); return; }
  if (!me.turn) { toast(`Hold on, it’s ${P(r.turn).name}’s turn`); return; }
  const c = me.hand.find(x => x.id === id), k = kdParse(id); if (!c) return;
  const at = UI.kSel.indexOf(id), same = UI.kSel.length && kdParse(UI.kSel[0]).r === k.r && !k.w;
  if (at >= 0) { if (!r.opts.multi) return kdPlay(); UI.kSel.splice(at, 1); sfx('click'); kdHand(); return; }       // tapping it again plays it
  if (me.drawn && id !== me.drawn) { sfx('buzz'); toast('Play the card you just picked, or keep it'); return; }
  if (kdNoPass(r)) { sfx('buzz'); toast('You can’t pass these on in this lobby. Pick the cards'); return; }
  if (r.opts.multi && same) UI.kSel.push(id); else UI.kSel = [id];
  sfx('click'); vib(15); kdHand();
}
async function kdPlay(){
  const r = V.r, me = V.me, seq = r.seq, ids = me.drawn ? [me.drawn] : UI.kSel.slice(); if (!me.turn || !ids.length) return;
  const x = kdParse(ids[0]), ends = ids.length === me.hand.length, still = () => V && V.r && V.phase === 'kplay' && V.r.seq === seq;
  let suit;
  if (!ends && (x.w || (r.game === 'cut' && x.r === 'A' && !r.pend))) { suit = await kdChoose(seq); if (!suit) return; }
  if (!ends && r.canCut && ids.some(id => kdParse(id).r === '7' && id[0] === r.cutter[0])) {
    UI.kAsk = seq; const left = me.hand.length - ids.length, others = r.seats.filter(s => s.pid !== ME.pid).map(s => s.n);
    const yes = await ask('✂️ Cut the game now?', `You’d have <b>${left}</b> card${left > 1 ? 's' : ''} left. The others have <b>${others.join(', ')}</b>. ${r.opts.count === 'points' ? 'Lowest points' : 'Fewest cards'} wins.`, '✂️ Cut it!', 'Not yet');
    UI.kAsk = 0; if (!yes) return;
  }
  if (!still()) { toast('Too late, that turn is over ⌛'); return; }
  if (send({ t: 'kput', q: seq, ids, suit })) UI.kSel = [];
}
// ask for a suit, or choose a colour
function kdChoose(seq){
  const r = V.r, me = V.me, set = r.game === 'color' ? KD_COLS : KD_SUITS, have = s => me.hand.filter(c => kdParse(c.id).s === s && !UI.kSel.includes(c.id)).length;
  UI.kAsk = seq;
  return new Promise(res => {
    const done = v => { UI.kAsk = 0; UI.kChoose = null; closeModal(); res(v); }; UI.kChoose = done;
    modal(`<h2>${r.game === 'color' ? '🌈 Choose a color' : '🙋 What do you want?'}</h2><div class="ksuits">${Object.keys(set).map(s => `<button data-s="${s}" style="${r.game === 'color' ? `background:${KD_COLS[s][1]};color:#fff` : ''}">${r.game === 'color' ? '' : kdSuitSVG(s)}<b>${set[s][0]}</b><small>you have ${have(s)}</small></button>`).join('')}</div><button class="btn white full" id="kNo" style="margin-top:14px">Cancel</button>`, { sticky: true });
    $$('.ksuits [data-s]').forEach(b => b.onclick = () => { sfx('pop'); done(b.dataset.s); }); $('#kNo').onclick = () => done(null);
  });
}
/* ---------- the last card ---------- */
function drawKFin(){
  const f = V.r.fin, mine = f.pid === ME.pid, left = f.ends - hostNow(); kdDefs(); scrollTo(0, 0);
  $('#app').innerHTML = `${kdBanner()}<div class="card ktable kbig ${V.r.game}"><div class="kspot"><div class="kwho">${beanSVG(P(f.pid).av, { cls: 'bob' })}</div>
    <h2>${mine ? 'You put down your' : esc(P(f.pid).name) + ' put down their'} last ${f.n > 1 ? f.n + ' cards' : 'card'}…</h2>
    <div class="kfaces">${Array.from({ length: f.n }, () => kdBack(V.r.game, 'ktense')).join('')}</div>
    <div class="kbar"><i style="animation-duration:${KD_FIN_MS}ms;animation-delay:${Math.min(0, left - KD_FIN_MS)}ms"></i></div><p>🥁 What is it?</p></div></div>`;
  kdBindRules();
  if (left > 1500) { kdDrama(left / 1000); vib([80, 700, 80, 600, 80, 500, 80, 400, 80, 300, 80, 200, 80, 100, 300]); }
}
// rising strings, a heartbeat that speeds up, then a drum roll
function kdDrama(T){
  const S = SFX; if (!S.on()) return;
  try {
    const c = S.ctx, t0 = c.currentTime;
    for (const [f, f2, vol] of [[55, 55, .13], [82.4, 82.4, .08], [220, 440, .035], [261.6, 523, .03]]) {
      const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f2, t0 + T);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(260, t0); lp.frequency.exponentialRampToValueAtTime(2400, t0 + T);
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + T - .2); g.gain.linearRampToValueAtTime(.0001, t0 + T - .05);
      o.connect(lp).connect(g).connect(c.destination); o.start(t0); o.stop(t0 + T);
    }
    for (let at = .1, gap = .95; at < T - 1.5; at += gap, gap = Math.max(.36, gap * .85)) { S.t(70, .14, 'sine', .6, at, 40); S.t(64, .14, 'sine', .42, at + .16, 36); }
    for (let at = .3, gap = .44, k = 0; at < T - .3; at += gap, gap = Math.max(.1, gap * .93), k++) S.t([440, 466, 440, 415][k % 4] * (1 + Math.floor(k / 6) * .06), gap, 'triangle', .03 + at / T * .05, at);
    for (let i = 0; i < 27; i++) S.n(.06, .04 + i * .009, T - 1.55 + i * .055, 1800, 'bandpass');
  } catch (e) {}
}
/* ---------- results ---------- */
function drawKRes(){
  const r = V.r, rv = r.rv, won = rv.win.includes(ME.pid), names = rv.win.map(id => id === ME.pid ? 'You' : esc(P(id).name)), gone = hostNow() - rv.at; kdDefs(); scrollTo(0, 0);
  const one = rv.win.length === 1 && !won, pts = rv.how === 'seven' || (r.opts.count === 'points' && rv.how !== 'out');
  // everything appears in order: the card, then everyone's hands from worst to best, then the winner
  const rows = rv.how === 'out' ? rv.rows.filter(x => !rv.win.includes(x.pid)) : rv.rows, T0 = rv.how === 'out' ? 1100 : 1500, STEP = rv.how === 'out' ? 0 : 750;
  const at = (ms, cls) => ` class="kshow ${cls || ''}" style="animation-delay:${Math.round(ms - gone)}ms"`, tRow = i => T0 + (rows.length - 1 - i) * STEP, tEnd = rv.how === 'out' ? 700 : T0 + rows.length * STEP + 300;
  const list = rows.map((x, i) => `<div${at(rv.how === 'out' ? 1500 : tRow(i), 'krow2' + (rv.win.includes(x.pid) ? ' win' : ''))}>${beanSVG(P(x.pid).av)}<div class="grow"><b>${esc(P(x.pid).name)}${x.pid === ME.pid ? ' (you)' : ''}</b><div class="kminis">${x.cs.map(c => kdCard(c)).join('')}</div></div><div class="kcount"><b>${pts ? x.p : x.n}</b><small>${pts ? `pts · ${x.n} card${x.n === 1 ? '' : 's'}` : `card${x.n === 1 ? '' : 's'} · ${x.p} pts`}</small></div></div>`).join('');
  const head = rv.how === 'out' ? `${names[0]} finished ${rv.cs.length > 1 ? 'with these' : 'with this'}` : rv.how === 'cut' ? `✂️ ${rv.by === ME.pid ? 'You' : esc(P(rv.by).name)} cut the game!` : rv.how === 'seven' ? '✂️ The face-up card is a 7! Everyone counts' : '🤷 No cards left to pick, so everyone counts';
  let h = `${kdBanner()}<div class="card ktable kbig ${r.game}"><h2>${head}</h2>
    ${rv.cs.length ? `<div class="kfaces">${rv.cs.map((c, i) => `<div class="kflip" style="animation-delay:${i * 180 - gone}ms">${kdCard(c, '', rv.how === 'seven' || rv.how === 'cut' && c === r.cutter[0] + '7')}</div>`).join('')}</div>` : ''}
    ${rv.how === 'out' ? '' : `<div class="kcountlist">${list}</div>`}<div${at(tEnd, 'kwin')}><div class="kwho">${rv.win.map(id => beanSVG(P(id).av, { cls: 'bob' })).join('')}</div><div class="verdict win">🏆 ${names.join(' & ')} ${one ? 'wins' : 'win'}!<small>${rv.how === 'out' ? 'First to finish' : pts ? 'Lowest points' : 'Fewest cards'} · +${rv.deltas[rv.win[0]] || 0} points</small></div></div></div>
    ${rv.how === 'out' ? `<div class="card"><h3>🖐️ What everyone was left with</h3>${rv.got ? `<p class="small" id="kGot">😱 ${rv.got.pid === ME.pid ? 'You' : esc(P(rv.got.pid).name)} still had to pick ${rv.got.n} from that last card, and they count.</p>` : ''}<div class="kcountlist">${list}</div></div>` : ''}`;
  if (rv.dare) h += `<div${at(tEnd + 700, 'card dare center')}><div class="lbl">🎲 Dare time for</div><h2>${esc(P(rv.dare.pid).name)}${rv.dare.pid === ME.pid ? ' (YOU 😬)' : ''}</h2><p class="dtext">${esc(rv.dare.text)}</p></div>`;
  h += `<div class="card"><h3>🏆 Scores</h3>${scoreHTML(rv.deltas)}</div>`;
  if (V.isHost) h += `<button class="btn big pink" id="nextBtn">🃏 Deal again</button>
    <div class="row" style="margin-top:12px"><button class="btn grow white" id="lobbyBtn">🏠 Back to lobby</button><button class="btn grow red" id="endBtn2">🛑 End lobby</button></div>`;
  else h += '<p class="center muted">⏳ Waiting for the host to deal again…</p>';
  $('#app').innerHTML = h;
  bindAfter(); kdBindRules();
  const key = lastKey, later = (ms, f) => { if (ms - gone > -400) setTimeout(() => { if (lastKey === key) f(); }, Math.max(0, ms - gone)); };
  later(300, () => { sfx('boom'); flash(); vib([90, 40, 200]); });
  if (rv.how !== 'out') rows.forEach((x, i) => later(tRow(i), () => sfx('thud')));
  later(tEnd + 100, () => {
    const w = $('.kwin'), b = w && w.getBoundingClientRect(); if (b && b.bottom > innerHeight - 70) w.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (won) { sfx('fanfare'); confetti(200); } else if (V.me.inR) sfx('sad'); else { sfx('fanfare'); confetti(80); } });
  const k = V.code + ':' + V.round;
  if (!UI.claimed.includes(k)) {
    UI.claimed.push(k); LS.set('claimed', UI.claimed.slice(-200));
    if (V.me.inR) { const st = LS.get('stats', { g: 0, w: 0, i: 0 }); st.g++; if (won) st.w++; LS.set('stats', st); }
  }
}
/* ---------- events, timers ---------- */
function kdScreenKey(base){
  const r = V.r;
  return V.phase === 'kplay' ? `${base}|${r.start}` : V.phase === 'kfin' ? `${base}|${r.fin.at}` : `${base}|${r.rv ? r.rv.at : ''}`;
}
function kdOnView(prev, v){
  const r = v.r, was = prev && prev.r && prev.r.kind === 'cards' ? prev.r : null; if (!r || r.kind !== 'cards') { UI.kSel = []; return; }
  const deal = !was || was.start !== r.start, moved = deal || was.seq !== r.seq;
  if (deal) { UI.kSel = []; UI.kSeen = new Set(); UI.kPeek = false; }
  if (moved && UI.kAsk && UI.kAsk !== r.seq) { UI.kAsk = 0; if (UI.kChoose) UI.kChoose(null); else closeModal(); }       // the turn ran out while choosing
  if (v.me.hand) UI.kSel = v.me.turn ? UI.kSel.filter(id => v.me.hand.some(c => c.id === id)) : [];
  if (v.phase !== 'kplay' || !moved) return;
  const lag = Math.max(0, r.deal - hostNow()) || 0;
  if (deal && hostNow() < r.start) { if (lag) kdShufSound(r, lag); for (let i = 0; i < 9; i++) setTimeout(() => { if (V && V.r && V.r.start === r.start) sfx('flip'); }, lag + i * 90); }
  else if (r.last) sfx(r.last.act === 'put' ? 'flip' : 'pop');
  const mine = v.me.turn && (deal || !prev.me.turn || prev.r.seq !== r.seq);
  if (mine) { UI.kPeek = false; setTimeout(() => { sfx('ding'); vib(r.pend ? [120, 60, 120] : 70); }, deal ? lag + 900 : 200); }
}
function kdTicker(now){
  if (!inRoom() || !V || V.mode !== 'cards' || V.phase !== 'kplay' || !V.r || !V.me.turn) return;
  const left = Math.ceil((V.r.ends - now) / 1000), key = V.r.seq + ':' + left;
  if (left > 0 && left <= 5 && key !== UI.kTick) { UI.kTick = key; sfx('tick'); vib(40); }
}
if (typeof addEventListener === 'function') addEventListener('resize', () => { if (typeof V === 'undefined' || !V || V.mode !== 'cards' || V.phase !== 'kplay' || !$('#kSeats')) return; if (V.me.hand) kdHand(); kdSeatInView(); });
