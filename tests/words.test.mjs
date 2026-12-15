import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const sent = [];
const ctx = {
  window: {}, UI: {}, H: { S: null },
  rnd: Math.random, pick: xs => xs[Math.floor(Math.random() * xs.length)],
  shuffle: xs => [...xs].sort(() => Math.random() - .5),
  esc: x => String(x), nextLevel: S => S.settings.startLevel || 1,
  fxTo: (pid, fx) => sent.push({ to: pid, ...fx }), fxAll: fx => sent.push({ to: 'all', ...fx }), queueBroadcast() {},
};
const words = await readFile(new URL('words.js', root), 'utf8');
const questions = await readFile(new URL('questions.js', root), 'utf8');
runInNewContext(questions + '\n' + words + '\nthis.api={WS_DICT,WS_MIN,WS_ABC,wsDictUse,wsCount,wsPairOk,wsOkLetters,wsCands,wsWhy,wsLetterFrom,wsStart,wsRecv,wsTick,wsView,wsRemove,wsSkip};', ctx);
const W = ctx.api;
W.wsDictUse(await readFile(new URL('words/enable1.txt', root), 'utf8'));

function lobby(n = 3, level = 1, wgame = 'sandwich'){
  const S = { mode: 'words', hostPid: 'p0', players: {}, order: [], settings: { dares: true, hostPlays: true, every: 2, startLevel: level, wtime: 45, ctime: 15, wgame }, done: 0, round: 0, phase: 'lobby', r: null };
  for (let i = 0; i < n; i++) { const pid = 'p' + i; S.players[pid] = { pid, name: 'Bean' + i, score: 0, online: true, spec: false }; S.order.push(pid); }
  ctx.H.S = S; sent.length = 0;
  return S;
}
// the 3-2-1 is over: move the round's clock so the letters show now
const reveal = S => { S.r.playStart = Date.now() - 10; S.r.playEnds = Date.now() + 45000; W.wsTick(Date.now()); };
const view = pid => { const v = { me: { pid }, players: [] }; W.wsView(v, pid); return v; };

test('the word list loads: 3+ letter words only, all lowercase a-z', () => {
  assert.ok(W.WS_DICT.n > 170000, `only ${W.WS_DICT.n} words`);
  for (const w of ['basket', 'cat', 'zebra', 'sandwich', 'jinx']) assert.ok(W.WS_DICT.set.has(w), w);
  assert.ok(!W.WS_DICT.set.has('aa'), 'two-letter words are left out');
  assert.ok([...W.WS_DICT.set].every(w => /^[a-z]{3,30}$/.test(w)));
});

test('spoken letters: plain letters, how they sound, "B for ball", NATO words and whole words', () => {
  const cases = { 'B': 'B', 'bee': 'B', 'see': 'C', 'Sea': 'C', 'double u': 'W', 'double you': 'W', 'b for ball': 'B', 'B as in banana': 'B',
    'the letter m': 'M', 'letter Q': 'Q', 'zed': 'Z', 'zee': 'Z', 'why': 'Y', 'you': 'U', 'are': 'R', 'oh': 'O', 'tango': 'T', 'Alpha': 'A',
    'banana': 'B', 'aitch': 'H', 'queue': 'Q', 'jay': 'J', 'kay': 'K', 'I pick S': 'S', 'ex': 'X', 'pea': 'P', 'tea': 'T', 'el': 'L' };
  for (const [said, l] of Object.entries(cases)) assert.equal(W.wsLetterFrom([said]), l, `"${said}"`);
  assert.equal(W.wsLetterFrom(['mumble garble', 'bee']), 'B', 'a clear letter in a later guess beats a vague first one');
  assert.equal(W.wsLetterFrom(['']), null);
});

test('what gets checked from speech or typing: the whole thing run together and its last word', () => {
  assert.deepEqual([...W.wsCands(['basket'])], ['basket']);
  assert.deepEqual([...W.wsCands(['um basket'])], ['umbasket', 'basket']);
  assert.deepEqual([...W.wsCands(['base ball'])], ['baseball', 'ball']);
  assert.deepEqual([...W.wsCands(['Café!'])], ['cafe']);
  assert.deepEqual([...W.wsCands(['bat', 'bet', 'bat'])], ['bat', 'bet']);
  assert.ok(W.wsCands(['a b c d e f g h i j k l m n o p q r s t u v w x y z'.repeat(9)]).every(w => w.length <= 30));
  assert.ok(W.wsCands(Array(20).fill(0).map((_, i) => 'word' + 'x'.repeat(i))).length <= 8);
});

test('every level always has letters to pick, and any first letter has a last letter that works', () => {
  for (const min of W.WS_MIN) {
    const firsts = W.wsOkLetters(null, 'first', min), lasts = W.wsOkLetters(null, 'last', min);
    assert.ok(firsts.length >= 20, `level with ${min}+ letters: only ${firsts.length} first letters`);
    assert.ok(!lasts.includes('Q') && lasts.length >= 20, `level with ${min}+ letters: only ${lasts.length} last letters`);
    for (const f of firsts) assert.ok(W.wsOkLetters(f, 'last', min).length, `${f}… has no last letter at ${min}+`);
    for (const l of lasts) assert.ok(W.wsOkLetters(l, 'first', min).length, `…${l} has no first letter at ${min}+`);
  }
  assert.ok(W.wsPairOk('B', 'T', 3));
  assert.ok(!W.wsPairOk('Q', 'Q', 3), 'Q…Q has no words');
});

test('a round: pickers lock letters, nobody sees them until they appear, the first real word wins', () => {
  const S = lobby(3);
  assert.equal(W.wsStart(), true);
  const r = S.r;
  assert.equal(S.phase, 'wpick');
  assert.deepEqual({ ...r.pickers }, { first: 'p0', last: 'p1' });
  assert.equal(view('p0').me.pick, 'first');
  assert.equal(view('p2').me.pick, undefined, 'p2 isn’t picking');

  assert.equal(W.wsRecv('p2', { t: 'wletter', l: 'B' }), false, 'only pickers pick');
  W.wsRecv('p1', { t: 'wletter', l: 'T' });
  assert.equal(view('p1').me.letter, 'T');
  assert.equal(view('p0').me.letter, null, 'the other picker can’t see it');
  assert.ok(!view('p0').me.ok.includes('X'), 'X…T has too few words, so X is greyed out');
  assert.ok(view('p0').me.ok.includes('Q'), 'Q…T works (quit, quest)');
  sent.length = 0;
  W.wsRecv('p0', { t: 'wletter', l: 'X' });
  assert.equal(S.phase, 'wpick', 'X…T is refused');
  assert.match(sent[0].msg, /Pick another letter/);
  W.wsRecv('p0', { t: 'wletter', l: 'B' });
  assert.equal(S.phase, 'wplay');
  assert.equal(view('p2').r.L, undefined, 'letters stay hidden during the 3-2-1');
  assert.equal(W.wsRecv('p2', { t: 'wword', w: ['basket'] }), false, 'no answers before the letters show');

  reveal(S);
  assert.deepEqual({ ...view('p2').r.L }, { first: 'B', last: 'T' });
  sent.length = 0;
  W.wsRecv('p2', { t: 'wword', w: ['bark'] });
  assert.match(sent[0].msg, /BARK” doesn’t end with T/);
  r.lastTry.p2 = 0;
  W.wsRecv('p2', { t: 'wword', w: ['bt'] });
  r.lastTry.p2 = 0;
  W.wsRecv('p2', { t: 'wword', w: ['bxqzt'] });
  assert.match(sent.at(-1).msg, /isn’t in the dictionary/);
  assert.equal(r.miss.p2, 3);
  assert.equal(W.wsRecv('p2', { t: 'wword', w: ['bat'] }), false, 'one try per second');
  r.lastTry.p2 = 0;
  W.wsRecv('p2', { t: 'wword', w: ['um basket', 'bus kit'] });
  assert.equal(S.phase, 'wres');
  assert.equal(r.rv.win.pid, 'p2');
  assert.equal(r.rv.win.w, 'basket');
  assert.equal(r.rv.win.pts, 160, '100 + 20 for each of the 3 letters past 3');
  assert.equal(S.players.p2.score, 160);
  assert.ok(r.rv.ex.length > 0 && !r.rv.ex.includes('basket'), 'example words leave out the winning word');
  assert.ok(r.rv.ex.every(w => w[0] === 'b' && w.at(-1) === 't'));
  assert.ok(r.rv.dare && r.rv.dare.pid !== 'p2', 'the dare goes to someone who didn’t win');
  assert.equal(W.wsRecv('p0', { t: 'wword', w: ['bat'] }), false, 'the round is over');
});

test('levels need longer words; the pickers take turns', () => {
  const S = lobby(3, 3);
  W.wsStart();
  assert.equal(S.r.min, 5);
  W.wsRecv('p0', { t: 'wletter', l: 'B' }); W.wsRecv('p1', { t: 'wletter', l: 'T' });
  reveal(S);
  W.wsRecv('p2', { t: 'wword', w: ['boat'] });
  assert.match(sent.at(-1).msg, /too short \(5\+ letters\)/);
  S.phase = 'lobby'; S.r = null;
  W.wsStart();
  assert.deepEqual({ ...S.r.pickers }, { first: 'p1', last: 'p2' });
});

test('time runs out: the game picks the missing letters, always a pair that has words', () => {
  for (let level = 1; level <= 5; level++) {
    for (let i = 0; i < 40; i++) {
      const S = lobby(2, level);
      W.wsStart();
      if (i % 2) W.wsRecv('p1', { t: 'wletter', l: W.wsOkLetters(null, 'last', S.r.min)[i % 7] });
      W.wsTick(S.r.pickEnds + 1);
      assert.equal(S.phase, 'wplay');
      assert.ok(W.wsPairOk(S.r.L.first, S.r.L.last, S.r.min), `${S.r.L.first}…${S.r.L.last} at level ${level}`);
      assert.ok(S.r.auto.first);
    }
  }
});

test('nobody finds a word in time; a picker leaving; the host skipping', () => {
  let S = lobby(2);
  W.wsStart(); W.wsSkip();
  assert.equal(S.phase, 'wplay');
  reveal(S); W.wsTick(S.r.playEnds + 1);
  assert.equal(S.phase, 'wres');
  assert.equal(S.r.rv.win, null);
  assert.ok(S.r.rv.count >= 5);

  S = lobby(3);
  W.wsStart();
  W.wsRecv('p1', { t: 'wletter', l: 'T' });
  W.wsRemove('p0');
  assert.equal(S.phase, 'wplay', 'the game picked for the player who left');
  assert.ok(W.wsPairOk(S.r.L.first, 'T', S.r.min));

  S = lobby(2);
  W.wsStart();
  W.wsRemove('p1');
  assert.equal(S.phase, 'lobby', 'one player left: the round is cancelled');
});

test('Word Sandwich has its own dares', () => {
  assert.ok(ctx.window.DARES.words.length >= 6);
});

/* ---------------- Word Chain ---------------- */
// the current chain turn's countdown is over
const go = S => { S.r.turnStart = Date.now() - 10; S.r.turnEnds = Date.now() + 15000; };
const say = (S, pid, w) => { S.r.lastTry[pid] = 0; return W.wsRecv(pid, { t: 'wword', w: [w] }); };

test('Word Chain: each word starts with the last letter of the one before, no repeats, wrong turn ignored', () => {
  const S = lobby(3, 1, 'chain');
  assert.equal(W.wsStart(), true);
  const r = S.r, [a, b, c] = r.order;
  assert.equal(r.game, 'chain'); assert.equal(S.phase, 'wplay');
  assert.deepEqual([...r.order].sort(), ['p0', 'p1', 'p2']);
  assert.equal(say(S, a, 'apple'), false, 'nothing counts during the 3-2-1');
  go(S);
  assert.equal(say(S, b, 'apple'), false, 'only the player whose turn it is can answer');
  say(S, a, 'apple');
  assert.deepEqual([...r.chain.map(x => x.w)], ['apple']);
  assert.equal(r.order[r.ti], b);
  assert.equal(view(c).r.need, 'E');
  sent.length = 0;
  say(S, b, 'tiger');
  assert.match(sent.at(-1).msg, /TIGER” doesn’t start with E/);
  say(S, b, 'um egg');
  assert.equal(r.order[r.ti], c, 'a right word passes the turn straight on');
  say(S, c, 'giraffe');
  say(S, a, 'egg');
  assert.match(sent.at(-1).msg, /EGG” was already said/);
  say(S, a, 'eg');
  assert.match(sent.at(-1).msg, /too short/);
  assert.equal(r.pts[a], 20, 'apple: 10 + 5 for each of the 2 letters past 3');
  assert.equal(r.pts[b], 10);
});

test('Word Chain: run out of time and you are out; the last bean standing wins', () => {
  const S = lobby(3, 1, 'chain');
  W.wsStart();
  const r = S.r, [a, b, c] = r.order;
  go(S); say(S, a, 'apple');
  W.wsTick(r.turnEnds + 1);
  assert.deepEqual([...r.out], [b]);
  assert.match(sent.at(-1).msg, /is out! ⌛ Time’s up/);
  assert.equal(r.order[r.ti], c, 'the turn skips to the next player still in');
  assert.ok(r.turnStart > Date.now(), 'a short pause before the next clock starts');
  assert.equal(view(c).r.need, 'E', 'the chain carries on from the same word');
  go(S);
  W.wsRecv(c, { t: 'wgive' });
  assert.equal(S.phase, 'wres');
  assert.equal(r.rv.win.pid, a);
  assert.equal(r.rv.deltas[a], 20 + 150, 'word points + 150 for the last bean standing');
  assert.equal(S.players[a].score, 170);
  assert.equal(r.rv.dare.pid, b, 'the first bean out gets the dare');
  assert.equal(r.rv.longest.w, 'apple');
});

test('Word Chain: turns get shorter as the chain grows, never under 5 s; leaving and skipping', () => {
  let S = lobby(2, 1, 'chain');
  W.wsStart();
  let r = S.r;
  const words = ['apple', 'eagle', 'elbow', 'whale', 'easel', 'lemon', 'night', 'table', 'eight', 'tiger', 'radio', 'onion', 'nurse', 'enjoy', 'yacht', 'tulip', 'pizza'];
  for (const w of words) { go(S); assert.equal(say(S, r.order[r.ti], w), true, w); }
  assert.equal(r.chain.length, 17);
  assert.equal(r.turnEnds - r.turnStart, 13000, '15 s − 1 s for every 8 words');
  for (let i = 0; i < 200; i++) r.chain.push({ w: 'filler' + i, pid: null });
  r.chain.push({ w: 'pizza', pid: null });
  go(S); assert.equal(say(S, r.order[r.ti], 'anchor'), true);
  assert.equal(r.turnEnds - r.turnStart, 5000, 'a very long chain still leaves 5 s a turn');

  S = lobby(3, 1, 'chain'); W.wsStart(); r = S.r; go(S);
  const [a, b, c] = r.order;
  W.wsRemove(a);
  assert.equal(r.order[r.ti], b, 'the player who left is out and the turn moves on');
  assert.ok(!r.alive.includes(a));
  W.wsSkip();
  assert.equal(S.phase, 'wres', 'host skip: that player is out, one left, round over');
  assert.equal(r.rv.win.pid, c);

  S = lobby(2, 1, 'chain'); W.wsStart(); W.wsRemove('p1');
  assert.equal(S.phase, 'lobby', 'one player left: the round is cancelled');
});
