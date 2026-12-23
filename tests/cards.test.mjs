import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url), read = f => readFile(new URL(f, root), 'utf8');
const sent = [], mix = xs => { xs = [...xs]; for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; } return xs; };
const ctx = {
  window: {}, UI: {}, H: { S: null }, LS: { get: (k, d) => d, set() {} },
  pick: xs => xs[Math.floor(Math.random() * xs.length)], shuffle: mix, esc: String,
  fxTo: (pid, fx) => sent.push({ to: pid, ...fx }), fxAll: fx => sent.push({ to: 'all', ...fx }), queueBroadcast() {},
};
runInNewContext([await read('questions.js'), await read('cards.js'),
  'this.api={KD_FIN_MS,kdParse,kdSay,kdNewDeck,kdPts,kdOk,kdStart,kdRecv,kdTick,kdView,kdRemove,kdSkip,kdDecks,kdPer};'].join('\n'), ctx);
const K = ctx.api, plain = x => JSON.parse(JSON.stringify(x));

function lobby(n = 3, set = {}){
  const S = { mode: 'cards', hostPid: 'p0', players: {}, order: [], settings: { dares: true, hostPlays: true, room: false, ktime: 30, ...set }, done: 0, round: 0, phase: 'lobby', r: null };
  for (let i = 0; i < n; i++) { const pid = 'p' + i; S.players[pid] = { pid, name: 'Bean' + i, score: 0, online: true, spec: false }; S.order.push(pid); }
  ctx.H.S = S; sent.length = 0;
  return S;
}
// a table laid out by hand: hands like { p0: 'S5 HQ', p1: '…' }, and the card on top of the pile
function table(hands, top, set = {}, extra = {}){
  const n = Object.keys(hands).length, S = lobby(n, set); K.kdStart(); const r = S.r; let k = 0;
  for (const pid in hands) r.hands[pid] = hands[pid].split(' ').filter(Boolean).map(c => `${c}.t${k++}`);
  r.seven = false; r.deal = r.start = 0;
  r.pile = top ? [`${top}.top`] : []; r.open = !top; r.turn = 'p0'; r.turns = 1; r.cutter = r.game === 'cut' ? 'S6.cut' : null;
  r.deck = r.game === 'cut' ? Array.from({ length: 30 }, (_, i) => `D4.d${i}`) : Array.from({ length: 30 }, (_, i) => `b1.d${i}`);
  Object.assign(r, extra);
  return S;
}
const put = (S, pid, codes, suit) => K.kdRecv(pid, { t: 'kput', q: S.r.seq, suit, ids: codes.split(' ').map(c => { const id = S.r.hands[pid].find(x => x.split('.')[0] === c); assert.ok(id, `${pid} has no ${c}`); return id; }) });
const fits = (S, pid, codes) => codes.split(' ').some(c => K.kdOk(S.r, S.r.hands[pid].find(x => x.split('.')[0] === c)));
const pickUp = (S, pid) => K.kdRecv(pid, { t: 'kpick', q: S.r.seq });
const count = (S, pid) => S.r.hands[pid].length;
const view = pid => { const v = { me: { pid }, players: [] }; K.kdView(v, pid); return v; };

test('the decks: 54 cards with two jokers, 108 colour cards, no two cards share an id', () => {
  for (const [g, d, n] of [['cut', 1, 54], ['cut', 2, 108], ['color', 1, 108]]) { const deck = K.kdNewDeck(g, d); assert.equal(deck.length, n); assert.equal(new Set(deck).size, n); }
  assert.equal(K.kdDecks('cut', 2), 1); assert.equal(K.kdDecks('cut', 4), 1); assert.equal(K.kdDecks('cut', 5), 2); assert.equal(K.kdDecks('cut', 16), 3);
  assert.equal(K.kdPer('cut', 2, 1), 9);
  for (const g of ['cut', 'color']) for (let n = 2; n <= 16; n++) { const d = K.kdDecks(g, n), per = K.kdPer(g, n, d); assert.ok(per >= 5 && per * n + 8 <= K.kdNewDeck(g, d).length, `${g} with ${n}: ${per} each`); }
});

test('dealing: 9 cards each for two players, a face-up cutter card that is never a joker, and it starts with any card', () => {
  let sevens = 0;
  for (let i = 0; i < 300; i++) {
    const S = lobby(2); K.kdStart(); const r = S.r;
    assert.equal(count(S, 'p0'), 9); assert.equal(count(S, 'p1'), 9); assert.equal(r.deck.length, 54 - 18 - 1);
    assert.ok(!/^X/.test(r.cutter), r.cutter); assert.equal(r.seven, r.cutter[1] === '7'); sevens += r.seven; assert.ok(r.open && !r.pile.length);
    assert.equal(new Set([...r.deck, ...r.hands.p0, ...r.hands.p1, r.cutter]).size, 54);
    assert.ok(r.hands[r.turn].every(id => K.kdOk(r, id)));
  }
  assert.ok(sevens > 5 && sevens < 60, `${sevens} of 300 deals had a 7 as the cutter`);
});

test('same suit or same rank goes; anything else doesn’t fit; not your turn is refused', () => {
  const S = table({ p0: 'C5 HQ D9', p1: 'C9 H2 S3' }, 'CQ');
  assert.equal(put(S, 'p1', 'C9'), false, 'not their turn');
  assert.equal(fits(S, 'p0', 'D9'), false);
  assert.equal(put(S, 'p0', 'C5'), true); assert.equal(S.r.turn, 'p1'); assert.equal(put(S, 'p1', 'C9'), true); assert.equal(put(S, 'p0', 'D9'), true);
});

test('a wrong card comes back to your hand with one more, and your turn is over', () => {
  let S = table({ p0: 'C5 HQ D9', p1: 'C9 H2 S3', p2: 'C3 C6' }, 'CQ'); const q = S.r.seq, id = S.r.hands.p0.find(x => x.startsWith('D9'));
  assert.equal(put(S, 'p0', 'D9'), true); assert.equal(count(S, 'p0'), 4, 'the same three cards and one more'); assert.ok(S.r.hands.p0.includes(id)); assert.equal(S.r.pile.length, 1, 'it doesn’t stay on the pile'); assert.equal(S.r.turn, 'p1');
  assert.match(sent.at(-1).msg, /9♦.* doesn’t fit! Bean0 picks 1 more/); assert.equal(sent.at(-1).to, 'all', 'everyone sees it'); assert.match(S.r.log.at(-1).t, /took it back and picked 1 more/);
  assert.equal(K.kdRecv('p0', { t: 'kput', q, ids: [id] }), false, 'a double tap is only fined once'); assert.equal(count(S, 'p0'), 4);
  // with cards aimed at you: those, and one more
  S = table({ p0: 'C2 C5', p1: 'C9 C4', p2: 'C3 C6' }, 'CQ'); put(S, 'p0', 'C2'); put(S, 'p1', 'C9'); assert.equal(count(S, 'p1'), 2 + 2 + 1); assert.equal(S.r.pend, null); assert.equal(S.r.turn, 'p2');
  // your last card can be wrong too, and that isn't a win
  S = table({ p0: 'D9', p1: 'C9 C4' }, 'CQ'); put(S, 'p0', 'D9'); assert.equal(S.phase, 'kplay'); assert.equal(count(S, 'p0'), 2);
  // a wrong 7 of the cutter's suit doesn't cut, and a wrong A never asks
  S = table({ p0: 'S7 C5', p1: 'C9 C4' }, 'HQ', {}, { turns: 9 }); put(S, 'p0', 'S7'); assert.equal(S.phase, 'kplay'); assert.equal(count(S, 'p0'), 3);
  S = table({ p0: 'C2 C5', p1: 'HA C4' }, 'CQ'); put(S, 'p0', 'C2'); put(S, 'p1', 'HA'); assert.equal(S.r.ask, null); assert.equal(count(S, 'p1'), 2 + 3);
  // several at once: they all come back, and it is still one more
  S = table({ p0: 'S4 H4 H5', p1: 'C9 S4' }, 'D9', { kmulti: true }); put(S, 'p0', 'S4 H4'); assert.equal(count(S, 'p0'), 4); assert.match(sent.at(-1).msg, /don’t fit/);
  // nothing left to pick: the card just comes back, and if nobody can move the cards are counted
  S = table({ p0: 'D9 D8', p1: 'D4 D5' }, 'CQ', {}, { deck: [] }); put(S, 'p0', 'D9'); assert.equal(count(S, 'p0'), 2); assert.match(sent.at(-1).msg, /takes it back/); put(S, 'p1', 'D4'); assert.equal(S.phase, 'kres'); assert.equal(S.r.rv.how, 'stuck');
});

test('phones are never told which cards fit', () => {
  for (const g of ['cut', 'color']) { let S; do { S = lobby(3, { kgame: g }); K.kdStart(); } while (S.r.seven); const v = view(S.r.turn); assert.ok(v.me.turn);
    for (const c of v.me.hand) assert.deepEqual(Object.keys(c), ['id']); assert.ok(!('need' in v.r)); }
});

test('8 skips the next player; with two players you go again', () => {
  let S = table({ p0: 'C8 C5', p1: 'C9 C4', p2: 'C3 C6' }, 'CQ'); put(S, 'p0', 'C8'); assert.equal(S.r.turn, 'p2');
  S = table({ p0: 'C8 C5 C6', p1: 'C9 C4' }, 'CQ'); put(S, 'p0', 'C8'); assert.equal(S.r.turn, 'p0');
});

test('J turns the game around', () => {
  // John, Betty, Matthew: Matthew plays the J, then it's Betty, John, Matthew
  const S = table({ p0: 'C5 C6 C4', p1: 'C9 C10 H4', p2: 'CJ C3 H6' }, 'CQ', {}, { turn: 'p2' });
  put(S, 'p2', 'CJ'); assert.equal(S.r.turn, 'p1'); put(S, 'p1', 'C9'); assert.equal(S.r.turn, 'p0'); put(S, 'p0', 'C5'); assert.equal(S.r.turn, 'p2');
  const T = table({ p0: 'CJ C5 C6', p1: 'C9 C4' }, 'CQ'); put(T, 'p0', 'CJ'); assert.equal(T.r.turn, 'p0', 'two players: go again');
});

test('A goes on anything and asks for a suit; another A can change it', () => {
  const S = table({ p0: 'HA S5 D4', p1: 'D9 C3 DA', p2: 'S9 H4 C2' }, 'CQ');
  assert.equal(put(S, 'p0', 'HA'), false, 'has to ask for something');
  assert.equal(put(S, 'p0', 'HA', 'C'), true); assert.equal(S.r.ask, 'C');
  assert.equal(fits(S, 'p1', 'D9'), false); assert.equal(put(S, 'p1', 'DA', 'S'), true);
  assert.equal(fits(S, 'p2', 'H4'), false); assert.equal(put(S, 'p2', 'S9'), true); assert.equal(S.r.ask, null);
  const T = table({ p0: 'HA S5 D4', p1: 'D9 C3', p2: 'C9 H4' }, 'CQ'); put(T, 'p0', 'HA', 'C'); pickUp(T, 'p1'); assert.equal(T.r.ask, 'C', 'picking doesn’t cancel what was asked');
});

test('2: pick 2 and lose the turn, or pass it on with any 2', () => {
  let S = table({ p0: 'C2 C5', p1: 'C9 C4', p2: 'C3 C6' }, 'CQ'); put(S, 'p0', 'C2');
  assert.equal(fits(S, 'p1', 'C9'), false, 'a normal card can’t block'); pickUp(S, 'p1'); assert.equal(count(S, 'p1'), 4); assert.equal(S.r.turn, 'p2'); assert.equal(S.r.pend, null);
  assert.equal(put(S, 'p2', 'C6'), true, 'the game goes on from the 2');
  S = table({ p0: 'S2 C5', p1: 'H2 C4', p2: 'D3 C6' }, 'SQ'); put(S, 'p0', 'S2'); put(S, 'p1', 'H2'); pickUp(S, 'p2'); assert.equal(count(S, 'p2'), 4, 'normal game: still only 2');
});

test('3 on a 2 needs the same suit; then it is 3 cards', () => {
  const S = table({ p0: 'S2 C5', p1: 'H3 S3 C4', p2: 'D4 C6' }, 'SQ'); put(S, 'p0', 'S2');
  assert.equal(fits(S, 'p1', 'H3'), false); assert.equal(put(S, 'p1', 'S3'), true); pickUp(S, 'p2'); assert.equal(count(S, 'p2'), 5);
});

test('2 on a 3 needs the same suit; you pick just 1 and your turn is over', () => {
  const S = table({ p0: 'S3 C5', p1: 'H2 S2 C4', p2: 'S4 C6' }, 'SQ'); put(S, 'p0', 'S3');
  assert.equal(fits(S, 'p1', 'H2'), false); assert.equal(put(S, 'p1', 'S2'), true);
  assert.equal(count(S, 'p1'), 3); assert.equal(S.r.turn, 'p2'); assert.equal(S.r.pend, null); assert.equal(put(S, 'p2', 'S4'), true);
  // using your very last card that way isn't a win: you still have to pick 1
  const T = table({ p0: 'S3 C5', p1: 'S2', p2: 'S4 C6' }, 'SQ'); put(T, 'p0', 'S3'); put(T, 'p1', 'S2'); assert.equal(T.phase, 'kplay'); assert.equal(count(T, 'p1'), 1);
});

test('jokers: 5 cards, black on black and red on red', () => {
  const S = table({ p0: 'S2 C5', p1: 'XR XB C4', p2: 'D4 S2 C6' }, 'SQ'); put(S, 'p0', 'S2');
  assert.equal(fits(S, 'p1', 'XR'), false); assert.equal(put(S, 'p1', 'XB'), true);
  assert.equal(fits(S, 'p2', 'S2'), false, 'a 2 can’t stop a joker'); pickUp(S, 'p2'); assert.equal(count(S, 'p2'), 8);
  assert.equal(K.kdOk(S.r, 'C5.x'), true); assert.equal(K.kdOk(S.r, 'H5.x'), false); assert.equal(K.kdOk(S.r, 'XR.x'), true);
  const T = table({ p0: 'XR C5', p1: 'C4 C6' }, 'H9'); assert.equal(put(T, 'p0', 'XR'), true);
  const U = table({ p0: 'XR C5', p1: 'C4 C6' }, 'S9'); assert.equal(fits(U, 'p0', 'XR'), false);
});

test('the A Master blocks a joker, a 2 and a 3, and the next player can play anything', () => {
  for (const [c, top] of [['XB', 'SQ'], ['S2', 'SQ'], ['H3', 'HQ']]) {
    const S = table({ p0: c + ' C5', p1: 'SA HA C4', p2: 'D9 C6' }, top); put(S, 'p0', c);
    assert.equal(fits(S, 'p1', 'HA'), false, 'a normal A can’t block'); assert.equal(put(S, 'p1', 'SA'), true);
    assert.equal(count(S, 'p1'), 2); assert.equal(S.r.pend, null); assert.equal(put(S, 'p2', 'D9'), true);
  }
  const T = table({ p0: 'SA C5', p1: 'D9 C6' }, 'HQ'); assert.equal(put(T, 'p0', 'SA', 'D'), true); assert.equal(T.r.ask, 'D', 'with nothing to block it asks like any A');
});

test('the 7 of the cutter’s suit cuts the game: fewest cards wins, but not in the first two laps', () => {
  let S = table({ p0: 'S7 C5 C6', p1: 'C9', p2: 'C3 C6 C10' }, 'SQ'); put(S, 'p0', 'S7'); assert.equal(S.phase, 'kplay', 'too early: just a 7');
  S = table({ p0: 'S7 C5 C6', p1: 'C9', p2: 'C3 C6 C10' }, 'SQ', {}, { turns: 7 }); put(S, 'p0', 'S7');
  assert.equal(S.phase, 'kres'); assert.equal(S.r.rv.how, 'cut'); assert.equal(S.r.rv.by, 'p0'); assert.deepEqual(plain(S.r.rv.win), ['p1']); assert.ok(S.players.p1.score > 0); assert.equal(S.players.p0.score, 0); assert.equal(S.r.rv.dare.pid, 'p2');
  S = table({ p0: 'H7 C5', p1: 'C9', p2: 'C3 C6' }, 'HQ', {}, { turns: 9 }); put(S, 'p0', 'H7'); assert.equal(S.phase, 'kplay', 'another 7 doesn’t cut');
  // a tie on cards goes to the lower points; or the host counts points from the start
  S = table({ p0: 'S7 CK', p1: 'C4', p2: 'C3 C6' }, 'SQ', {}, { turns: 9 }); put(S, 'p0', 'S7'); assert.deepEqual(plain(S.r.rv.win), ['p1']);
  S = table({ p0: 'S7 C4 C5', p1: 'XR', p2: 'C3 C6 C10' }, 'SQ', { kcount: 'points' }, { turns: 9 }); put(S, 'p0', 'S7'); assert.deepEqual(plain(S.r.rv.win), ['p0']);
});

test('if the cutter card is a 7 itself, nobody plays: the cards are counted and the lowest points win', () => {
  const seven = (n, set) => { for (;;) { const S = lobby(n, set); K.kdStart(); if (S.r.seven) return S; } };
  for (const set of [{}, { kcount: 'cards' }, { kcount: 'points', kstack: true }]) {
    const S = seven(3, set), r = S.r, q = r.seq, v = view(r.turn); assert.equal(v.me.turn, false); assert.equal(v.r.turn, null); assert.ok(v.r.seven); assert.equal(v.me.hand.length, 9, 'you do see your cards');
    assert.equal(K.kdRecv(r.turn, { t: 'kput', q, ids: [r.hands[r.turn][0]], suit: 'S' }), false); assert.equal(K.kdRecv(r.turn, { t: 'kpick', q }), false);
    Object.assign(r.hands, { p0: ['SA.t', 'C4.t', 'C5.t'], p1: ['HK.t', 'HQ.t', 'HJ.t'], p2: ['D10.t', 'D9.t', 'D8.t'] });          // 69, 36 and 27 points
    K.kdTick(r.start + 100); assert.equal(S.phase, 'kplay', 'a moment to look at your cards first'); K.kdTick(r.ends + 1);
    assert.equal(S.phase, 'kres'); assert.equal(r.rv.how, 'seven'); assert.deepEqual(plain(r.rv.win), ['p2']); assert.deepEqual(plain(r.rv.rows.map(x => [x.pid, x.p])), [['p2', 27], ['p1', 36], ['p0', 69]]);
    assert.equal(S.players.p2.score, 100); assert.equal(r.rv.dare.pid, 'p0'); assert.match(r.rv.cs[0], /^[SHCD]7$/); assert.equal(r.rv.by, null);
  }
  // even if whoever would have started leaves in the middle of it, or the host skips ahead
  const S = seven(3), gone = S.r.turn, ends = S.r.ends; delete S.players[gone]; S.order = S.order.filter(p => p !== gone); K.kdRemove(gone); assert.equal(S.r.ends, ends); K.kdTick(ends + 1); assert.equal(S.phase, 'kres'); assert.equal(S.r.rv.rows.length, 2);
  const T = seven(2); K.kdSkip(); assert.equal(T.phase, 'kres');
});

test('what each card is worth when the cards are counted', () => {
  const worth = { SA: 60, HA: 15, DA: 15, CA: 15, S2: 20, S3: 30, S4: 4, S5: 5, S6: 6, S7: 7, S8: 8, S9: 9, S10: 10, SJ: 11, SQ: 12, SK: 13, XB: 50, XR: 50, r0: 0, r7: 7, rS: 20, rR: 20, 'r+': 20, w: 50, w4: 50 };
  for (const c in worth) assert.equal(K.kdPts(c + '.0'), worth[c], c);
});

test('the host can’t skip a turn while the cards are still being shuffled', () => {
  let S; do { S = lobby(3); K.kdStart(); } while (S.r.seven); const n = S.r.seq; K.kdSkip(); assert.equal(S.r.seq, n); S.r.deal = 0; K.kdSkip(); assert.ok(S.r.seq > n);
});

test('the last card: a dramatic wait where nobody is told what it is, then they win', () => {
  const S = table({ p0: 'C5', p1: 'C9 C4', p2: 'C3 C6 H4' }, 'CQ'); put(S, 'p0', 'C5'); assert.equal(S.phase, 'kfin');
  for (const p of ['p0', 'p1', 'p2']) assert.ok(!JSON.stringify(view(p)).includes('C5'), 'the last card leaked early');
  assert.equal(put(S, 'p1', 'C9'), false, 'nobody can play during the wait');
  K.kdTick(Date.now()); assert.equal(S.phase, 'kfin'); K.kdTick(Date.now() + K.KD_FIN_MS + 50);
  assert.equal(S.phase, 'kres'); assert.deepEqual(plain(S.r.rv.cs), ['C5']); assert.deepEqual(plain(S.r.rv.win), ['p0']); assert.equal(S.players.p0.score, 100 + 5 * 5); assert.equal(S.r.rv.dare.pid, 'p2');
});

test('“Add up” version: 2 on 2 is 4 cards, and a 2 takes 2 off a pile of 3s', () => {
  let S = table({ p0: 'S2 C5', p1: 'H2 C4', p2: 'D3 C6' }, 'SQ', { kstack: true }); put(S, 'p0', 'S2'); put(S, 'p1', 'H2'); assert.equal(S.r.pend.n, 4); pickUp(S, 'p2'); assert.equal(count(S, 'p2'), 6);
  S = table({ p0: 'S2 C5', p1: 'S3 C4', p2: 'XB C6', p3: 'C6 C7' }, 'SQ', { kstack: true }); put(S, 'p0', 'S2'); put(S, 'p1', 'S3'); assert.equal(S.r.pend.n, 5); put(S, 'p2', 'XB'); assert.equal(S.r.pend.n, 10); pickUp(S, 'p3'); assert.equal(count(S, 'p3'), 12);
  S = table({ p0: 'S3 C5', p1: 'H3 C4', p2: 'H2 C6' }, 'SQ', { kstack: true }); put(S, 'p0', 'S3'); put(S, 'p1', 'H3'); put(S, 'p2', 'H2'); assert.equal(count(S, 'p2'), 1 + 4);
});

test('“Matching cards together” version: Q + Q, four 4s, two 2s; and it’s off by default', () => {
  let S = table({ p0: 'CQ SQ H5', p1: 'C9 S4' }, 'C9'); assert.equal(put(S, 'p0', 'CQ SQ'), false);
  S = table({ p0: 'CQ SQ H5', p1: 'C9 S4' }, 'C9', { kmulti: true }); assert.equal(put(S, 'p0', 'CQ SQ'), true); assert.equal(count(S, 'p0'), 1); assert.equal(fits(S, 'p1', 'C9'), false, 'the last one is on top'); assert.equal(put(S, 'p1', 'S4'), true);
  S = table({ p0: 'S4 H4 D4 C4 H5', p1: 'C9 S4' }, 'C9', { kmulti: true }); assert.equal(put(S, 'p0', 'S4 H4 D4 C4'), true); assert.equal(S.r.pile.length, 5); assert.equal(count(S, 'p0'), 1);
  S = table({ p0: 'S4 H4 H5', p1: 'C9 S4' }, 'D9', { kmulti: true }); assert.equal(fits(S, 'p0', 'S4 H4'), false, 'one of them has to fit');
  S = table({ p0: 'C4 H5 H9', p1: 'C9 S4' }, 'C9', { kmulti: true }); assert.equal(put(S, 'p0', 'C4 H5'), false, 'they have to match');
  S = table({ p0: 'C2 S2 H5', p1: 'C9 S4' }, 'C9', { kmulti: true }); put(S, 'p0', 'C2 S2'); assert.equal(S.r.pend.n, 4);
  S = table({ p0: 'C8 S8 H5', p1: 'C9 S4', p2: 'C9 S4', p3: 'C9 S4' }, 'C9', { kmulti: true }); put(S, 'p0', 'C8 S8'); assert.equal(S.r.turn, 'p3', 'two 8s skip two beans');
  S = table({ p0: 'CJ SJ H5', p1: 'C9 S4', p2: 'C9 S4' }, 'C9', { kmulti: true }); put(S, 'p0', 'CJ SJ'); assert.equal(S.r.dir, 1); assert.equal(S.r.turn, 'p1');
  S = table({ p0: 'CQ SQ', p1: 'C9 S4' }, 'C9', { kmulti: true }); put(S, 'p0', 'CQ SQ'); assert.equal(S.phase, 'kfin', 'you can finish with a set');
});

test('nobody is ever sent anyone else’s hand or the deck', () => {
  for (const g of ['cut', 'color']) {
    const S = lobby(4, { kgame: g }); S.players.tv = { pid: 'tv', name: 'TV', score: 0, online: true, spec: true }; S.order.push('tv'); K.kdStart();
    for (const pid of S.order) {
      const json = JSON.stringify(view(pid)), mine = S.r.hands[pid] || [];
      for (const id of mine) assert.ok(json.includes(`"${id}"`));
      for (const id of [...S.r.deck, ...Object.entries(S.r.hands).filter(([p]) => p !== pid).flatMap(([, h]) => h)]) assert.ok(!json.includes(`"${id}"`), `${pid} can see ${id}`);
    }
    assert.deepEqual(plain(view('p1').r.seats.map(s => s.n)), S.r.players.map(p => S.r.hands[p].length));
  }
});

test('double taps, made-up cards and old messages do nothing', () => {
  const S = table({ p0: 'C5 C6 C7', p1: 'C9 C4' }, 'CQ'), q = S.r.seq, id = S.r.hands.p0[0];
  assert.equal(K.kdRecv('p0', { t: 'kput', q, ids: ['SA.99'] }), false); assert.equal(K.kdRecv('p0', { t: 'kput', q, ids: 'x' }), false); assert.equal(K.kdRecv('p0', { t: 'kput', q, ids: [S.r.hands.p1[0]] }), false);
  assert.equal(K.kdRecv('p0', { t: 'kput', q, ids: [id] }), true); assert.equal(K.kdRecv('p0', { t: 'kpick', q }), false); assert.equal(count(S, 'p0'), 2);
});

test('out of time: the cards are picked for you, and the turn moves on', () => {
  const S = table({ p0: 'C2 C5', p1: 'C9 C4', p2: 'C3 C6' }, 'CQ'); put(S, 'p0', 'C2');
  K.kdTick(S.r.ends + 1); assert.equal(count(S, 'p1'), 4); assert.equal(S.r.turn, 'p2'); K.kdTick(S.r.ends + 1); assert.equal(count(S, 'p2'), 3); assert.equal(S.r.turn, 'p0');
});

test('leaving: the turn and the cards are handed on; with one bean left it ends', () => {
  const S = table({ p0: 'C2 C5', p1: 'C9 C4', p2: 'C3 C6' }, 'CQ'), deck = S.r.deck.length; put(S, 'p0', 'C2');
  delete S.players.p1; S.order = ['p0', 'p2']; K.kdRemove('p1');
  assert.equal(S.r.turn, 'p2'); assert.equal(S.r.pend, null); assert.equal(S.r.deck.length, deck + 2); assert.equal(put(S, 'p2', 'C3'), true);
  delete S.players.p2; S.order = ['p0']; K.kdRemove('p2'); assert.equal(S.phase, 'lobby'); assert.equal(S.r, null);
});

test('the start moves one seat along every deal', () => {
  const S = lobby(3), seen = []; for (let i = 0; i < 6; i++) { K.kdStart(); seen.push(S.r.turn); }
  for (let i = 1; i < 6; i++) assert.equal(+seen[i][1], (+seen[i - 1][1] + 1) % 3);
});

test('Cutter: a card you chose to pick can be played or kept; cards you were made to pick end your turn', () => {
  let S = table({ p0: 'D9 H4', p1: 'C9 C4' }, 'CQ', {}, { deck: ['C8.x', 'C5.x'] }); assert.equal(pickUp(S, 'p0'), true); assert.equal(S.r.turn, 'p0', 'still your turn'); assert.equal(view('p0').me.drawn, 'C5.x'); assert.equal(view('p1').me.drawn, undefined, 'only you know');
  assert.equal(pickUp(S, 'p0'), false, 'only one pick'); assert.equal(put(S, 'p0', 'H4'), false, 'not another card from your hand'); assert.equal(count(S, 'p0'), 3, 'and that isn’t fined');
  assert.equal(put(S, 'p0', 'C5'), true); assert.equal(S.r.turn, 'p1'); assert.equal(count(S, 'p0'), 2); assert.equal(S.r.pile.at(-1), 'C5.x');
  S = table({ p0: 'D9 H4', p1: 'C9 C4' }, 'CQ', {}, { deck: ['C8.x', 'C5.x'] }); pickUp(S, 'p0'); assert.equal(K.kdRecv('p0', { t: 'kkeep', q: S.r.seq }), true); assert.equal(count(S, 'p0'), 3); assert.equal(S.r.turn, 'p1');
  S = table({ p0: 'D9 H4', p1: 'C9 C4' }, 'CQ', {}, { deck: ['C8.x', 'S5.x'] }); pickUp(S, 'p0'); put(S, 'p0', 'S5'); assert.equal(count(S, 'p0'), 4, 'a wrong one is fined as usual'); assert.equal(S.r.turn, 'p1');
  S = table({ p0: 'D9 H4', p1: 'C9 C4' }, 'CQ', {}, { deck: ['C8.x', 'HA.x'] }); pickUp(S, 'p0'); assert.equal(put(S, 'p0', 'HA', 'D'), true); assert.equal(S.r.ask, 'D', 'a picked A can ask');
  for (const [c, n] of [['C2', 2], ['C3', 3], ['XB', 5]]) {
    S = table({ p0: c + ' H4', p1: 'D9 H8', p2: 'C9 C4' }, 'CQ', {}, { deck: Array.from({ length: 12 }, (_, i) => 'C10.y' + i) }); put(S, 'p0', c); pickUp(S, 'p1');
    assert.equal(count(S, 'p1'), 2 + n); assert.equal(S.r.turn, 'p2', c + ': made to pick, so no playing after'); assert.equal(S.r.drawn, null);
    assert.equal(K.kdRecv('p1', { t: 'kput', q: S.r.seq, ids: [S.r.hands.p1[2]] }), false);
  }
});

/* ---------- Color Beans ---------- */
const color = (hands, top, set, extra) => table(hands, top, { kgame: 'color', ...set }, extra);
test('Color Beans: colour, number or symbol; skip, reverse and +2', () => {
  let S = color({ p0: 'r5 g7 b2', p1: 'r9 y5 y1', p2: 'g5 g1' }, 'r7'); assert.equal(fits(S, 'p0', 'b2'), false); assert.equal(put(S, 'p0', 'g7'), true); assert.equal(fits(S, 'p1', 'r9'), false);
  S = color({ p0: 'rS g7 b2', p1: 'r9 y5', p2: 'g5 g1' }, 'r7'); put(S, 'p0', 'rS'); assert.equal(S.r.turn, 'p2');
  S = color({ p0: 'rR g7 b2', p1: 'r9 y5', p2: 'g5 g1' }, 'r7'); put(S, 'p0', 'rR'); assert.equal(S.r.turn, 'p2');
  S = color({ p0: 'rR g7 b2', p1: 'r9 y5' }, 'r7'); put(S, 'p0', 'rR'); assert.equal(S.r.turn, 'p0');
  S = color({ p0: 'r+ g7 b2', p1: 'g+ y5', p2: 'g5 g1' }, 'r7'); put(S, 'p0', 'r+'); assert.equal(fits(S, 'p1', 'g+'), false, 'no passing it on in the normal game'); pickUp(S, 'p1'); assert.equal(count(S, 'p1'), 4); assert.equal(S.r.turn, 'p2');
  S = color({ p0: 'r+ g7 b2', p1: 'g+ y5', p2: 'g5 g1' }, 'r7', { kstack: true }); put(S, 'p0', 'r+'); put(S, 'p1', 'g+'); pickUp(S, 'p2'); assert.equal(count(S, 'p2'), 6);
});
test('Color Beans: wilds choose the colour; a doubted Wild +4 backfires on whoever is wrong', () => {
  let S = color({ p0: 'w g7 b2', p1: 'r9 y5', p2: 'g5 g1' }, 'r7'); assert.equal(put(S, 'p0', 'w'), false); assert.equal(put(S, 'p0', 'w', 'y'), true); assert.equal(fits(S, 'p1', 'r9'), false); assert.equal(put(S, 'p1', 'y5'), true);
  S = color({ p0: 'w4 r1 b2', p1: 'r9 y5', p2: 'g5 g1' }, 'r7'); put(S, 'p0', 'w4', 'y'); assert.ok(view('p1').r.doubt); assert.ok(!JSON.stringify(view('p1')).includes('had'), 'the bluff leaked');
  assert.equal(K.kdRecv('p1', { t: 'kdoubt', q: S.r.seq }), true); assert.equal(count(S, 'p0'), 2 + 4); assert.equal(S.r.turn, 'p1'); assert.equal(put(S, 'p1', 'y5'), true);
  S = color({ p0: 'w4 g1 b2', p1: 'r9 y5', p2: 'g5 g1' }, 'r7'); put(S, 'p0', 'w4', 'y'); K.kdRecv('p1', { t: 'kdoubt', q: S.r.seq }); assert.equal(count(S, 'p1'), 2 + 6); assert.equal(S.r.turn, 'p2');
  S = color({ p0: 'w4 g1 b2', p1: 'r9 y5', p2: 'g5 g1' }, 'r7'); put(S, 'p0', 'w4', 'y'); pickUp(S, 'p1'); assert.equal(count(S, 'p1'), 2 + 4); assert.equal(S.r.turn, 'p2');
});
test('Color Beans: a picked card can be played or kept, and it asks even when the card doesn’t fit', () => {
  let W = color({ p0: 'g8 g7 b2', p1: 'r9 y5' }, 'r5'); pickUp(W, 'p0'); assert.equal(W.r.turn, 'p0'); assert.ok(W.r.drawn, 'asking only when it fits would be a hint');
  put(W, 'p0', 'b1'); assert.equal(count(W, 'p0'), 5, 'the picked card and one more'); assert.equal(W.r.turn, 'p1'); assert.equal(W.r.drawn, null);
  W = color({ p0: 'g8 g7 b2', p1: 'r9 y5' }, 'r5'); pickUp(W, 'p0'); K.kdTick(W.r.ends + 1); assert.equal(W.r.turn, 'p1', 'no answer means you keep it'); assert.equal(count(W, 'p0'), 4);
  const S = color({ p0: 'g8 g7 b2', p1: 'r9 y5' }, 'r1'); pickUp(S, 'p0'); assert.equal(S.r.turn, 'p0'); assert.ok(S.r.drawn);
  assert.equal(put(S, 'p0', 'g8'), false); assert.equal(pickUp(S, 'p0'), false, 'only one pick'); assert.equal(put(S, 'p0', 'b1'), true); assert.equal(S.r.turn, 'p1');
  const T = color({ p0: 'g8 g7 b2', p1: 'r9 y5' }, 'r1'); pickUp(T, 'p0'); assert.equal(K.kdRecv('p0', { t: 'kkeep', q: T.r.seq }), true); assert.equal(count(T, 'p0'), 4); assert.equal(T.r.turn, 'p1');
});
test('Color Beans: say “Last bean!” or get caught', () => {
  let S = color({ p0: 'r5 g7', p1: 'r9 y5', p2: 'g5 g1' }, 'r7'); put(S, 'p0', 'r5'); assert.equal(S.r.risk, 'p0');
  assert.equal(K.kdRecv('p1', { t: 'kcatch' }), false, 'a moment’s grace first'); S.r.riskAt -= 2000; assert.equal(K.kdRecv('p0', { t: 'kcatch' }), false); assert.equal(K.kdRecv('p2', { t: 'kcatch' }), true); assert.equal(count(S, 'p0'), 3);
  S = color({ p0: 'r5 g7', p1: 'r9 y5', p2: 'g5 g1' }, 'r7'); assert.equal(K.kdRecv('p1', { t: 'klast' }), false); assert.equal(K.kdRecv('p0', { t: 'klast' }), true); put(S, 'p0', 'r5'); assert.equal(S.r.risk, null);
  S = color({ p0: 'r5 g7', p1: 'r9 y5 y6', p2: 'g5 g1' }, 'r7'); put(S, 'p0', 'r5'); put(S, 'p1', 'r9'); S.r.riskAt -= 2000; assert.equal(K.kdRecv('p2', { t: 'kcatch' }), false, 'too late once the next bean has played');
});

test('Color Beans: going out on a +2 or a Wild +4 still makes the next bean pick, and those cards count', () => {
  const end = S => { assert.equal(S.phase, 'kfin'); for (const p of ['p0', 'p1', 'p2']) assert.ok(!/owe|got/.test(JSON.stringify(view(p).r)), 'gave away what the last card is'); K.kdTick(Date.now() + K.KD_FIN_MS + 50); assert.equal(S.phase, 'kres'); return S; };
  let S = color({ p0: 'r+', p1: 'g5', p2: 'g9' }, 'r7'); put(S, 'p0', 'r+'); end(S);          // the deck is all blue 1s
  assert.equal(count(S, 'p1'), 1 + 2); assert.equal(count(S, 'p2'), 1); assert.deepEqual(plain(S.r.rv.got), { pid: 'p1', n: 2 }); assert.equal(S.players.p0.score, 5 + 9 + 2); assert.deepEqual(plain(S.r.rv.win), ['p0']);
  S = color({ p0: 'w4', p1: 'g5', p2: 'g9' }, 'r7'); put(S, 'p0', 'w4'); end(S); assert.equal(count(S, 'p1'), 1 + 4); assert.equal(S.players.p0.score, 5 + 9 + 4);
  S = color({ p0: 'w4', p1: 'g5', p2: 'g9' }, 'r7', {}, { dir: -1 }); put(S, 'p0', 'w4'); end(S); assert.equal(count(S, 'p2'), 1 + 4, 'the next bean in the direction of play'); assert.equal(count(S, 'p1'), 1);
  S = color({ p0: 'b+', p1: 'g5', p2: 'g9' }, 'r+', { kstack: true }, { pend: { k: '+', n: 4 } }); put(S, 'p0', 'b+'); end(S); assert.equal(count(S, 'p1'), 1 + 6, 'added up');
  S = color({ p0: 'r5', p1: 'g5', p2: 'g9' }, 'r7'); put(S, 'p0', 'r5'); end(S); assert.equal(count(S, 'p1'), 1); assert.equal(S.r.rv.got, null);
  S = table({ p0: 'C2', p1: 'C9', p2: 'C3' }, 'CQ'); put(S, 'p0', 'C2'); end(S); assert.equal(count(S, 'p1'), 1, 'Cutter has no such rule');
});

/* ---------- thousands of random moves: nothing gets lost, nothing gets stuck ---------- */
test('full random games always finish, and no card is ever lost or doubled', () => {
  const rnd = n => Math.floor(Math.random() * n), ends = {}; let games = 0, fined = 0;
  for (const kgame of ['cut', 'color']) for (const kstack of [false, true]) for (const kmulti of [false, true]) for (const n of [2, 3, 5, 9, 16]) for (let g = 0; g < 12; g++) {
    const S = lobby(n, { kgame, kstack, kmulti }); K.kdStart(); let r = S.r, moves = 0; const total = K.kdNewDeck(kgame, r.decks).length; games++;
    if (r.seven) K.kdTick(r.ends + 1);
    while (S.phase === 'kplay') {
      assert.ok(++moves < 6000, `${kgame} with ${n} never ended`);
      const pid = r.turn, hand = r.hands[pid], ok = hand.filter(id => K.kdOk(r, id)), suits = kgame === 'color' ? 'rygb' : 'SHCD';
      const all = [...r.deck, ...r.pile, ...Object.values(r.hands).flat(), ...(r.cutter ? [r.cutter] : [])];
      assert.equal(all.length, total); assert.equal(new Set(all).size, total);
      assert.ok(!/undefined|NaN|null/.test(JSON.stringify(r.log)), JSON.stringify(r.log)); view(pid);
      if (kgame === 'color' && hand.length === 2 && rnd(2)) K.kdRecv(pid, { t: 'klast' });
      if (r.bluff && rnd(3) === 0) { assert.ok(K.kdRecv(pid, { t: 'kdoubt', q: r.seq })); continue; }
      const wrong = hand.filter(id => !ok.includes(id) && (!r.drawn || id === r.drawn));
      if (wrong.length && rnd(10) === 0) {
        const was = hand.length, q = r.seq; assert.ok(K.kdRecv(pid, { t: 'kput', q, ids: [wrong[rnd(wrong.length)]], suit: suits[rnd(4)] })); fined++;
        if (S.phase === 'kplay') { assert.ok(r.hands[pid].length >= was && r.seq > q); assert.equal(r.last.act, 'fine'); }
      } else if (ok.length && rnd(8)) {
        const id = ok[rnd(ok.length)], x = K.kdParse(id), more = kmulti && !r.drawn && !x.w ? hand.filter(o => o !== id && K.kdParse(o).r === x.r) : [];
        assert.ok(K.kdRecv(pid, { t: 'kput', q: r.seq, ids: [id, ...more], suit: suits[rnd(4)] }), `${id} was refused`);
      } else if (r.drawn) assert.ok(K.kdRecv(pid, { t: 'kkeep', q: r.seq }));
      else if (rnd(12) === 0) K.kdTick(r.ends + 1);
      else assert.ok(K.kdRecv(pid, { t: 'kpick', q: r.seq }));
    }
    if (S.phase === 'kfin') K.kdTick(Date.now() + 99999);
    assert.equal(S.phase, 'kres'); assert.ok(r.rv.win.length); ends[kgame + ' ' + r.rv.how] = (ends[kgame + ' ' + r.rv.how] || 0) + 1;
    const mv = ends[kgame + ' moves'] = (ends[kgame + ' moves'] || 0) + moves;
  }
  assert.ok(fined > 500);
  console.log(`# ${games} random games, ${fined} wrong cards:`, JSON.stringify(ends));
});
