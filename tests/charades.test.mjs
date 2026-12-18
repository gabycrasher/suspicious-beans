import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url), read = f => readFile(new URL(f, root), 'utf8');
const sent = [], store = {};
const ctx = {
  window: {}, UI: {}, H: { S: null },
  LS: { get: (k, d) => store[k] ?? d, set: (k, v) => { store[k] = v; } },
  rnd: Math.random, pick: xs => xs[Math.floor(Math.random() * xs.length)], shuffle: xs => [...xs],
  esc: x => String(x), nextLevel: S => Math.min(5, S.settings.startLevel + Math.floor(S.done / S.settings.every)),
  fxTo: (pid, fx) => sent.push({ to: pid, ...fx }), fxAll: fx => sent.push({ to: 'all', ...fx }), queueBroadcast() {},
};
const lev = (await read('heads.js')).match(/function hdLev\([\s\S]*?\n}\n/)[0];      // the typo counter lives in heads.js
runInNewContext([await read('questions.js'), lev, await read('words.js'), await read('charades.js'),
  'this.api={CG_WORDS,CG_CATS,CG_SKIPS,CG_READY_MS,cgMatch,cgWord,cgToks,cgDraw,cgStart,cgRecv,cgTick,cgView,cgRemove,cgSkip};'].join('\n'), ctx);
const C = ctx.api;

function lobby(n = 3, set = {}){
  const S = { mode: 'charades', hostPid: 'p0', players: {}, order: [], settings: { dares: true, hostPlays: true, every: 1, startLevel: 1, room: true, cgtime: 60, ...set }, done: 0, round: 0, phase: 'lobby', r: null };
  for (let i = 0; i < n; i++) { const pid = 'p' + i; S.players[pid] = { pid, name: 'Bean' + i, score: 0, online: true, spec: false }; S.order.push(pid); }
  ctx.H.S = S; sent.length = 0;
  return S;
}
const view = pid => { const v = { me: { pid }, players: [] }; C.cgView(v, pid); return v; };
const act = S => { C.cgRecv(S.r.actor, { t: 'cgo' }); S.r.start = S.r.wordAt = Date.now() - 1000; };      // ready, and the 3-2-1 is over
const finish = S => { S.r.ends = Date.now() - 5; C.cgTick(Date.now()); };
const find = w => C.CG_WORDS.flat().find(x => x.w === w);

test('the word list: five full levels, real categories, no repeats, every answer matches itself', () => {
  assert.equal(C.CG_WORDS.length, 5);
  for (const list of C.CG_WORDS) assert.ok(list.length >= 45, `only ${list.length} words in a level`);
  const all = C.CG_WORDS.flat(), seen = new Set();
  for (const x of all) {
    assert.ok(C.CG_CATS[x.c], `${x.w}: unknown category ${x.c}`);
    assert.ok(!seen.has(x.w.toLowerCase()), `${x.w} is in the list twice`); seen.add(x.w.toLowerCase());
    for (const a of [x.w, ...x.al]) assert.ok(C.cgMatch(a, x), `"${a}" should count for ${x.w}`);
    assert.equal(C.cgWord(x.id), x);
  }
});

test('guess checking is forgiving about little words, endings, accents and typos', () => {
  for (const [g, w] of [['brush teeth', 'Brushing your teeth'], ['he is brushing his teeth', 'Brushing your teeth'], ['dance', 'Dancing'], ['swim', 'Swimming'], ['a monkey!', 'Monkey'],
    ['I think it’s a monkey', 'Monkey'], ['monkeys', 'Monkey'], ['elefant', 'Elephant'], ['spiderman', 'Spider-Man'], ['spider man', 'Spider-Man'], ['deja vu', 'Déjà vu'], ['tug-of-war', 'Tug of war'],
    ['lion king', 'The Lion King'], ['riding a bike', 'Riding a bicycle'], ['peice of cake', 'Piece of cake'], ['money doesnt grow on trees', 'Money doesn’t grow on trees']])
    assert.ok(C.cgMatch(g, find(w)), `"${g}" should count for ${w}`);
  for (const [g, w] of [['dog', 'Frog'], ['', 'Frog'], ['the', 'Frog'], ['money', 'Monkey'], ['spider', 'Spider-Man'], ['teeth', 'Brushing your teeth'], ['cat dog fish lion snake frog', 'Frog'], ['king', 'King Kong'], ['painter', 'Painting a wall']])
    assert.ok(!C.cgMatch(g, find(w)), `"${g}" should not count for ${w}`);
  const all = C.CG_WORDS.flat();
  for (const list of C.CG_WORDS) for (const x of list) for (const y of list)
    if (x !== y) for (const g of [x.w, ...x.al]) assert.ok(!C.cgMatch(g, y), `"${g}" (for ${x.w}) also counts for ${y.w}`);
  assert.ok(all.length >= 225);
});

test('only the actor is ever sent the word', () => {
  const S = lobby(3, { room: false }); C.cgStart(); act(S);
  const word = C.cgWord(S.r.w).w;
  assert.equal(view(S.r.actor).me.word, word);
  for (const pid of ['p1', 'p2']) { const v = view(pid), json = JSON.stringify(v); assert.equal(v.me.word, undefined); assert.ok(!json.includes(word) && !json.includes(S.r.w), 'the word leaked to a guesser'); assert.ok(v.r.cat); }
});

test('same room: the actor taps who got it; double taps, cheating and typing do nothing', () => {
  const S = lobby(3); C.cgStart(); act(S);
  const r = S.r, i = r.i;
  assert.equal(C.cgRecv('p1', { t: 'cgot', pid: 'p1', i }), false, 'a guesser can’t award themselves');
  assert.equal(C.cgRecv('p0', { t: 'cgot', pid: 'p0', i }), false, 'the actor can’t award themselves');
  assert.equal(C.cgRecv('p1', { t: 'cguess', w: [C.cgWord(r.w).w] }), false, 'no typing in same-room mode');
  assert.equal(C.cgRecv('p0', { t: 'cgot', pid: 'p1', i }), true);
  assert.equal(C.cgRecv('p0', { t: 'cgot', pid: 'p1', i }), false, 'a double tap is ignored');
  assert.equal(r.got.length, 1); assert.equal(r.i, i + 1);
  assert.deepEqual(sent.filter(x => x.kind === 'toast').map(x => x.to), ['p1', 'p2'], 'no pop-up over the actor’s next word');
  assert.equal(C.cgRecv('p0', { t: 'cgot', pid: 'p2', i: r.i }), true);
  assert.equal(C.cgRecv('p0', { t: 'cundo', n: 2 }), true); assert.equal(C.cgRecv('p0', { t: 'cundo', n: 2 }), false, 'undo once per tap');
  finish(S);
  assert.equal(S.phase, 'cres');
  assert.deepEqual([S.players.p0.score, S.players.p1.score, S.players.p2.score], [50, 100, 0]);
  assert.equal(r.rv.top.pid, 'p1'); assert.equal(r.rv.dare.pid, 'p2', 'the guesser with nothing gets the dare');
  assert.deepEqual([...r.rv.missed].map(x => x.why), ['undo', 'time']);
});

test('online: the first right guess scores, wrong ones show in the feed, spamming is slowed down', () => {
  const S = lobby(3, { room: false, startLevel: 3 }); C.cgStart(); act(S);
  const r = S.r;
  assert.equal(C.cgRecv('p1', { t: 'cguess', w: ['<b>zzz</b>'] }), true);
  assert.deepEqual({ ...r.feed[0] }, { pid: 'p1', g: 'bzzz/b' });
  assert.equal(C.cgRecv('p1', { t: 'cguess', w: [C.cgWord(r.w).w] }), false, 'too soon after the last guess');
  assert.equal(C.cgRecv('p0', { t: 'cguess', w: [C.cgWord(r.w).w] }), false, 'the actor can’t guess');
  assert.equal(C.cgRecv('p2', { t: 'cguess', w: ['nope', C.cgWord(r.w).w] }), true, 'any of the mic’s guesses can be right');
  assert.equal(r.got[0].pid, 'p2'); assert.equal(r.feed.length, 0, 'a new word starts with an empty feed');
  finish(S);
  assert.deepEqual([S.players.p0.score, S.players.p2.score], [75, 150], 'level 3 pays 1.5 times');
});

test('three skips per turn, nothing before the countdown ends, nothing after time', () => {
  const S = lobby(2); C.cgStart(); C.cgRecv('p0', { t: 'cgo' });
  assert.equal(C.cgRecv('p0', { t: 'cskip', i: 0 }), false, 'still counting down');
  S.r.start = Date.now() - 10;
  for (let k = 0; k < C.CG_SKIPS; k++) assert.equal(C.cgRecv('p0', { t: 'cskip', i: S.r.i }), true);
  assert.equal(C.cgRecv('p0', { t: 'cskip', i: S.r.i }), false);
  S.r.ends = Date.now() - 2000;
  assert.equal(C.cgRecv('p0', { t: 'cgot', pid: 'p1', i: S.r.i }), false);
  finish(S); assert.equal(S.r.rv.dare.pid, 'p0', 'nobody guessed anything: the actor gets the dare');
});

test('everyone acts once before the level goes up, and nobody acts twice in a row', () => {
  const S = lobby(3), actors = [], levels = [];
  for (let k = 0; k < 9; k++) { assert.equal(C.cgStart(), true); actors.push(S.r.actor); levels.push(S.r.level); act(S); finish(S); }
  assert.deepEqual(actors, ['p0', 'p1', 'p2', 'p0', 'p1', 'p2', 'p0', 'p1', 'p2']);
  assert.deepEqual(levels, [1, 1, 1, 2, 2, 2, 3, 3, 3]);
});

test('passing, not being ready, leaving and the host skipping all move on', () => {
  let S = lobby(3); C.cgStart();
  assert.equal(C.cgRecv('p1', { t: 'cpass' }), false, 'only the actor can pass');
  C.cgRecv('p0', { t: 'cpass' }); assert.equal(S.r.actor, 'p1');
  C.cgTick(Date.now() + C.CG_READY_MS + 1000); assert.equal(S.r.actor, 'p2', 'not ready in time');
  C.cgSkip(); assert.equal(S.phase, 'lobby', 'nobody wanted to act');
  S = lobby(3); C.cgStart(); delete S.players.p0; S.order = ['p1', 'p2']; C.cgRemove('p0');
  assert.equal(S.phase, 'cready'); assert.equal(S.r.actor, 'p1', 'the actor left before starting');
  act(S); C.cgRecv('p1', { t: 'cgot', pid: 'p2', i: S.r.i });
  delete S.players.p2; S.order = ['p1']; C.cgRemove('p2'); assert.equal(S.phase, 'lobby', 'not enough beans left');
  S = lobby(3); C.cgStart(); act(S); C.cgRecv('p0', { t: 'cgot', pid: 'p2', i: S.r.i });
  delete S.players.p0; S.order = ['p1', 'p2']; C.cgRemove('p0');
  assert.equal(S.phase, 'cres'); assert.equal(S.players.p2.score, 100, 'points still count when the actor leaves mid-turn');
  S = lobby(1); assert.equal(C.cgStart(), false);
});

test('a host who isn’t playing never acts, and offline or TV beans are left out', () => {
  const S = lobby(4, { hostPlays: false }); S.players.p1.online = false; S.players.p2.spec = true;
  assert.equal(C.cgStart(), false, 'only one real player left');
  S.players.p1.online = true; assert.equal(C.cgStart(), true);
  assert.deepEqual([...S.r.players], ['p1', 'p3']); assert.equal(S.r.actor, 'p1');
});

test('words don’t repeat until the whole level has been used', () => {
  for (const k in store) delete store[k];
  const n = C.CG_WORDS[0].length, ids = Array.from({ length: n }, () => C.cgDraw(1));
  assert.equal(new Set(ids).size, n);
  assert.match(C.cgDraw(1), /^c1-/);
});
