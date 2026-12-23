// The rules of the eight party games, played by stand-in players on a pretend clock (no browser needed)
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url), read = f => readFile(new URL(f, root), 'utf8');
let clock = 1e12, store = {}; const sent = [];
class FakeDate extends Date { constructor(...a){ super(...(a.length ? a : [clock])); } static now(){ return clock; } }
const ri = n => Math.floor(Math.random() * n), mix = xs => { xs = [...xs]; for (let i = xs.length - 1; i > 0; i--) { const j = ri(i + 1); [xs[i], xs[j]] = [xs[j], xs[i]]; } return xs; };
const ctx = {
  window: {}, UI: {}, H: { S: null }, Date: FakeDate, LS: { get: (k, d) => k in store ? JSON.parse(store[k]) : d, set(k, v){ store[k] = JSON.stringify(v); } },
  ri, pick: xs => xs[ri(xs.length)], shuffle: mix, esc: String, console,
  fxTo: (pid, fx) => sent.push({ to: pid, ...fx }), fxAll: fx => sent.push({ to: 'all', ...fx }), queueBroadcast() {},
  kdElig: S => S.order.filter(id => { const q = S.players[id]; return q.online && !q.spec && !(id === S.hostPid && !S.settings.hostPlays); }),
};
runInNewContext([await read('questions.js'), await read('facts.js'), 'var PQ = window.PQ;', await read('party.js'),
  'this.api={PY,PY_ORDER,PY_CAP,PQ,DARES:window.DARES,pyStart,pyTick,pyRecv,pyView,pyRemove,pySkip,pyHints,pyQuiz,pyDraw,pySettings,pyOfficers,pyFakes};'].join('\n'), ctx);
const A = ctx.api, plain = x => JSON.parse(JSON.stringify(x)), SIZES = [13, 16, 24];

function lobby(n, g, set = {}){
  const S = { mode: 'party', hostPid: 'p0', players: {}, order: [], settings: { dares: true, hostPlays: true, pgame: g, ...set }, done: 0, round: 0, phase: 'lobby', r: null };
  for (let i = 0; i < n; i++) { const pid = 'p' + i; S.players[pid] = { pid, name: 'Bean' + i, score: 0, online: true, spec: false }; S.order.push(pid); }
  ctx.H.S = S; sent.length = 0; return S;
}
const view = (S, pid) => { const v = { me: {} }; A.pyView(v, pid); return plain(v); };
const say = (S, pid, m) => A.pyRecv(pid, { t: 'py', q: S.r.seq, ...m });
const tick = (ms = 500) => { clock += ms; if (ctx.H.S.r) A.pyTick(clock); };
const others = (S, pid) => S.r.players.filter(x => x !== pid);
// what a stand-in player does when it is their moment, using nothing but what their own phone was sent
const bot = {
  wrong(S, p, v){ const s = v.r.step; if (s === 'ask') return say(S, p, { a: 'pick', i: ri(4) }); if (s === 'talk') return say(S, p, { a: 'ready' }); if (s === 'vote') return say(S, p, { a: 'vote', ids: mix(others(S, p)).slice(0, v.r.max) }); },
  poker(S, p, v){ const s = v.r.step; if (s === 'guess') return say(S, p, { a: 'guess', n: ri(3000) }); if (s === 'bet') return say(S, p, { a: ctx.pick(['check', 'check', 'r10', 'r20', 'fold']) }); if (s === 'call') return say(S, p, { a: ctx.pick(['match', 'match', 'fold']) }); },
  liars(S, p, v){ const s = v.r.step; if (s === 'ready') return say(S, p, { a: 'ready' }); if (s === 'talk') return say(S, p, { a: 'done' }); if (s === 'vote') return say(S, p, { a: 'vote', to: ctx.pick(v.r.stage) }); },
  twins(S, p, v){ if (v.r.step === 'find' && !v.me.mate) return say(S, p, { a: 'want', to: v.me.fans[0] || ctx.pick(others(S, p)) }); },
  bean(S, p, v){ if (v.r.step !== 'play') return; const q = v.me.p; if (Math.random() < .5) return; if (q.m === 'q') return say(S, p, { a: 'ans', n: q.n, i: ri(4) }); return say(S, p, { a: 'throw', n: q.n, to: ctx.pick(others(S, p)) }); },
  dealer(S, p, v){ if (v.r.step === 'pitch') return say(S, p, { a: 'done' }); return say(S, p, { a: 'buy', v: ri(2) }); },
  customs(S, p, v){ if (v.r.step === 'desk' && v.me.off && v.me.cur && Math.random() < .2) return say(S, p, { a: 'stamp', k: v.me.k, v: ctx.pick(['search', 'wave']) }); },
  tea(S, p, v){ const s = v.r.step; if (s === 'ask') return say(S, p, { a: 'pick', i: ri(4) }); if (s === 'act' && v.me.right) { const [x, y] = mix(S.r.players); return say(S, p, Math.random() < .6 ? { a: 'peek', to: ctx.pick(others(S, p)) } : { a: 'swap', x, y }); } if (s === 'talk') return say(S, p, { a: 'ready' }); if (s === 'drink') return say(S, p, { a: ctx.pick(['drink', 'refuse']) }); },
};
function play(S, opts = {}){
  const g = S.r.g; let secs = 0, k = 0;
  while (S.phase === 'pplay' && secs < 1200) {
    if (opts.each) opts.each(S, k++);
    if (S.phase !== 'pplay') break;
    if (!opts.lazy) for (const p of mix(S.r.players)) { if (S.phase !== 'pplay') break; if (S.players[p] && S.players[p].online) bot[g](S, p, view(S, p)); }
    if (S.phase !== 'pplay') break; tick(500); secs += .5;
  }
  return secs;
}

test('the bank is well formed, and no question has two answers the same', () => {
  const Q = A.PQ; assert.ok(Q.quiz.length > 250 && Q.nums.length >= 60 && Q.explain.length >= 45 && Q.claims.length >= 70 && A.DARES.party.length === 60);
  for (const l of Q.quiz) { const q = A.pyQuiz(l); assert.equal(new Set(q.opts).size, 4, l); assert.ok(q.ans >= 0 && !q.opts.some(o => !o || o.includes('@')), l); assert.ok(q.q.length < 95 && q.opts.every(o => o.length < 32), 'too long: ' + l); }
  for (const list of [Q.quiz, Q.nums, Q.explain, Q.claims]) assert.equal(new Set(list.map(l => l.split('|')[1 - (list === Q.nums || list === Q.explain)])).size, list.length, 'a question is in there twice');
  for (const s of Object.values(Q.pairs)) assert.ok(s.list.length >= 10 && new Set(s.list.flatMap(l => l.split('|'))).size === s.list.length * 2, s.name);
  assert.equal(new Set(A.DARES.party).size, 60);
});

test('questions do not come back until all of them have been used', () => {
  store = {}; const list = Array.from({ length: 12 }, (_, i) => 'x' + i), got = Array.from({ length: 12 }, () => A.pyDraw('t', list));
  assert.equal(new Set(got).size, 12); assert.ok(list.includes(A.pyDraw('t', list)));
});

for (const g of A.PY_ORDER) test(`${g}: 13, 16 and 24 players can play it round after round`, () => {
  store = {};
  for (const n of SIZES) {
    const S = lobby(n, g); let longest = 0;
    for (let k = 0; k < 40; k++) {
      assert.equal(A.pyStart(), true); assert.equal(S.r.players.length, n); longest = Math.max(longest, play(S));
      assert.equal(S.phase, 'pres', `${g} never ended`); const rv = S.r.rv;
      for (const id in rv.deltas) assert.ok(Number.isFinite(rv.deltas[id]) && rv.deltas[id] !== 0);
      for (const p of Object.values(S.players)) assert.ok(p.score >= 0 && Number.isInteger(p.score));
      if (rv.dare) assert.ok(S.players[rv.dare.pid] && rv.dare.text && rv.dare.why);
      for (const p of S.order) view(S, p);
    }
    assert.ok(longest < 420, `${g} took ${longest} s with ${n}`);
  }
});

test('nobody touching their phone never freezes a game', () => {
  for (const g of A.PY_ORDER) { const S = lobby(13, g); A.pyStart(); const t = play(S, { lazy: true }); assert.equal(S.phase, 'pres', g); assert.ok(t < 700, `${g} took ${t} s`); }
});

test('people leaving or losing connection never breaks a round', () => {
  for (const g of A.PY_ORDER) for (let k = 0; k < 60; k++) {
    const S = lobby(13 + ri(8), g); A.pyStart();
    play(S, { each(){
      const x = Math.random();
      if (x < .06 && S.order.length > 6) { const pid = ctx.pick(S.order.slice(1)), was = S.r && S.r.players.includes(pid); delete S.players[pid]; S.order = S.order.filter(i => i !== pid); if (was) A.pyRemove(pid, 'gone'); }
      else if (x < .16) S.players[ctx.pick(S.order)].online = Math.random() < .5;
      if (S.phase === 'pplay') for (const p of S.order) view(S, p);
    } });
    assert.ok(['pres', 'lobby'].includes(S.phase), g);
    if (S.phase === 'pres') for (const id in S.r.rv.deltas) assert.ok(S.players[id]);
  }
});

test('the host can skip every step, and too few players are told so', () => {
  for (const g of A.PY_ORDER) {
    const S = lobby(13, g); A.pyStart(); let k = 0; while (S.phase === 'pplay' && k++ < 40) A.pySkip(); assert.equal(S.phase, 'pres', g);
    const T = lobby(2, g); assert.equal(A.pyStart(), false); assert.equal(T.phase, 'lobby'); assert.match(sent.at(-1).msg, /needs at least/);
  }
});

test('surprise mix plays all eight games before any comes back', () => {
  const S = lobby(13, 'mix'), seen = []; for (let k = 0; k < 16; k++) { A.pyStart(); seen.push(S.r.g); let j = 0; while (S.phase === 'pplay' && j++ < 40) A.pySkip(); }
  assert.equal(new Set(seen.slice(0, 8)).size, 8); assert.equal(new Set(seen.slice(8)).size, 8); assert.notEqual(seen[7], seen[8]);
});

/* ---------- secrets: a phone is never sent something its owner should not know ---------- */
test('who got it wrong: phones only hear how many were wrong until the vote is over', () => {
  for (let k = 0; k < 60; k++) {
    const S = lobby(13, 'wrong'); A.pyStart(); const a = S.r.q.ans;
    S.r.players.forEach((p, i) => { const v = view(S, p); assert.equal(v.r.ans, undefined); say(S, p, { a: 'pick', i: i < 4 ? (a + 1) % 4 : a }); }); tick(1000); tick();
    assert.equal(S.r.step, 'talk'); const wrong = S.r.players.slice(0, 4);
    for (const p of S.r.players) { const v = view(S, p); assert.equal(v.r.count, 4); assert.equal(v.me.right, !wrong.includes(p)); assert.equal(v.r.picks, undefined); assert.equal(v.r.right, undefined); assert.ok(!JSON.stringify(v.r).includes('hunt')); }
    A.pySkip(); const [c1, c2] = wrong, honest = S.r.players.slice(4);
    for (const p of honest) say(S, p, { a: 'vote', ids: [c1, c2, p, 'nobody'] });
    assert.equal(say(S, honest[0], { a: 'vote', ids: [wrong[2]] }), false, 'one vote each'); A.pySkip();
    const rv = S.r.rv; assert.deepEqual(plain(rv.caught).sort(), [c1, c2].sort()); assert.ok([c1, c2].includes(rv.dare.pid));
    assert.equal(rv.deltas[wrong[2]], 80); assert.equal(rv.deltas[honest[0]], 50 + 80); assert.equal(rv.deltas[c1], undefined);
  }
});

test('who got it wrong: everyone right, everyone wrong, and mostly wrong', () => {
  const run = f => { const S = lobby(13, 'wrong'); A.pyStart(); const a = S.r.q.ans; S.r.players.forEach((p, i) => say(S, p, { a: 'pick', i: f(i) ? a : (a + 1) % 4 })); tick(1000); tick(); return S; };
  let S = run(() => true); assert.equal(S.phase, 'pres'); assert.equal(S.r.rv.how, 'none'); assert.equal(S.r.rv.deltas[S.order[3]], 50);
  S = run(() => false); assert.equal(S.r.rv.how, 'all'); assert.equal(S.r.rv.dare, null);
  S = run(i => i < 3); assert.equal(S.r.step, 'talk'); assert.equal(S.r.flip, true); assert.equal(view(S, S.order[0]).r.count, 3);
});

test('bean poker: beans are never made or lost, guesses stay secret, and the closest guess wins', () => {
  for (let k = 0; k < 150; k++) {
    const S = lobby(13, 'poker'), sum = () => S.order.reduce((n, id) => n + (S.players[id].chips ?? 100), 0); let total = null;
    for (let j = 0; j < 4; j++) {
      const before = Object.fromEntries(S.order.map(id => [id, S.players[id].chips ?? 100])); A.pyStart(); const lent = S.r.loan.reduce((n, id) => n + 50 - before[id], 0);
      total = Object.values(before).reduce((a, b) => a + b, 0) + lent;
      play(S, { each(){ assert.equal(sum() + S.r.pot, total); for (const p of S.r.players.slice(0, 3)) { const v = view(S, p); assert.equal(v.r.guess, undefined); assert.equal(v.r.q.ans, undefined); assert.equal(v.r.hints.length, S.r.step === 'guess' ? 0 : S.r.k); } } });
      const r = S.r, rv = r.rv, paid = rv.win.length ? rv.share * rv.win.length : r.pot; assert.equal(sum(), total - (r.pot - paid)); assert.ok(r.pot - paid < Math.max(1, rv.win.length));
      const inn = r.players.filter(id => !r.out[id]); if (rv.how === 'close') { const best = Math.min(...inn.map(id => Math.abs(r.guess[id] - r.q.ans))); for (const w of rv.win) assert.equal(Math.abs(r.guess[w] - r.q.ans), best); }
      for (const p of S.order) assert.ok(S.players[p].chips >= 0);
    }
  }
});

test('bean poker: a bluffer wins the pot when everyone else folds', () => {
  const S = lobby(13, 'poker'); A.pyStart(); S.r.players.forEach((p, i) => say(S, p, { a: 'guess', n: i ? S.r.q.ans : 1 })); tick(1000); tick(); assert.equal(S.r.step, 'bet');
  const [b, ...rest] = S.r.players; say(S, b, { a: 'r20' }); for (const p of rest) say(S, p, { a: 'check' }); tick(1000); tick(); assert.equal(S.r.step, 'call'); assert.equal(view(S, rest[0]).me.owe, 20); assert.equal(view(S, b).me.owe, 0);
  for (const p of rest) say(S, p, { a: 'fold' }); tick(1000); tick(); assert.equal(S.phase, 'pres'); assert.equal(S.r.rv.how, 'fold'); assert.deepEqual(plain(S.r.rv.win), [b]); assert.equal(S.r.rv.deltas[b], 60); assert.equal(S.players[b].chips, 160);
});

test('bean poker: every hint is true for every number', () => {
  const num = s => +s.replace(/,/g, '');
  for (const l of A.PQ.nums) { const p = l.slice(0, l.lastIndexOf('@')).split('|'), ans = +p[1]; for (let k = 0; k < 60; k++) {
    const [a, b] = A.pyHints(ans, p[2]), n = num(a.match(/[\d,]+$/)[0]), [lo, hi] = b.match(/[\d,]+/g).map(num);
    assert.ok(/more|after/.test(a) ? ans > n : ans < n, `${l} -> ${a}`); assert.ok(lo < ans && ans < hi, `${l} -> ${b}`); } }
});

test('two liars: only the genius is sent the answer, and everyone gets a turn on stage', () => {
  const S = lobby(13, 'liars'), count = {};
  for (let k = 0; k < 13; k++) {
    A.pyStart(); for (const id of S.r.stage) count[id] = (count[id] || 0) + 1;
    for (const p of S.order) { const v = view(S, p), t = JSON.stringify(v); if (p === S.r.genius) assert.equal(v.me.ans, S.r.q.a); else assert.ok(!t.includes(JSON.stringify(S.r.q.a).slice(1, -1)), 'the answer leaked'); assert.equal(v.r.genius, undefined); if (!S.r.stage.includes(p)) assert.equal(v.me.genius, undefined); }
    assert.equal(say(S, S.r.stage[0], { a: 'vote', to: S.r.stage[1] }), false); play(S);
  }
  assert.ok(Object.keys(count).length === 13 && Object.values(count).every(n => n === 3), JSON.stringify(count));
});

test('secret twins: twins score, thieves steal, and only your own word is on your phone', () => {
  for (const n of [5, 8, 13, 16, 24]) {
    const S = lobby(n, 'twins'); A.pyStart(); const r = S.r; assert.equal(r.fake.length, A.pyFakes(n)); assert.equal((n - r.fake.length) % 2, 0);
    for (const p of r.players) { const v = view(S, p), t = JSON.stringify(v); assert.equal(v.me.fake, r.fake.includes(p)); if (!v.me.fake) assert.equal(v.me.word, r.word[p]); assert.equal(v.r.word, undefined); assert.equal(v.r.fake, undefined); for (const o of r.players) if (o !== p && r.word[o]) assert.ok(!t.includes('"' + r.word[o] + '"')); }
    A.pySkip(); assert.equal(r.step, 'find'); const real = r.players.filter(p => r.twin[p]), a = real[0], b = r.twin[a], f = r.fake[0], v = real.find(p => p !== a && p !== b);
    say(S, a, { a: 'want', to: b }); assert.equal(r.link.length, 0); assert.deepEqual(view(S, b).me.fans, [a]); say(S, b, { a: 'want', to: a }); assert.equal(r.link.length, 1); assert.equal(view(S, a).me.mate, b);
    say(S, v, { a: 'want', to: f }); say(S, f, { a: 'want', to: v }); assert.equal(r.link.length, 2); assert.equal(say(S, f, { a: 'want', to: a }), false); A.pySkip();
    assert.equal(r.rv.deltas[a], 150); assert.equal(r.rv.deltas[b], 150); assert.equal(r.rv.deltas[f], 120); assert.equal(r.rv.deltas[v], undefined); assert.equal(r.rv.dare.pid, v);
  }
});

test('hot bean: only the holder knows, it moves on a right answer, and it can’t go straight back', () => {
  const S = lobby(13, 'bean'); A.pyStart(); A.pySkip(); const r = S.r, h = r.holder;
  for (const p of r.players) { const v = view(S, p); assert.equal(v.me.hot, p === h); assert.equal(v.r.holder, undefined); assert.ok(!('fuse' in v.r) && !('boom' in v.r)); }
  const right = p => assert.equal(say(S, p, { a: 'ans', n: r.p[p].n, i: r.p[p].q.ans }), 'me'), [x, y] = r.players.filter(p => p !== h);
  assert.equal(say(S, h, { a: 'throw', n: r.p[h].n, to: x }), false, 'answer first'); right(h); assert.equal(say(S, h, { a: 'throw', n: r.p[h].n, to: x }), true); assert.equal(r.holder, x); assert.equal(view(S, x).me.from, h);
  right(y); assert.equal(say(S, y, { a: 'throw', n: r.p[y].n, to: h }), 'me'); assert.equal(r.holder, x, 'a pretend throw moves nothing');
  right(x); assert.equal(say(S, x, { a: 'throw', n: r.p[x].n, to: h }), false); assert.equal(r.holder, x);
  assert.equal(say(S, y, { a: 'accuse', to: x }), false, 'too early'); clock += 20500; assert.equal(say(S, h, { a: 'accuse', to: y }), true); assert.equal(S.phase, 'pplay'); assert.equal(say(S, h, { a: 'accuse', to: x }), false, 'one go each');
  say(S, y, { a: 'accuse', to: x }); assert.equal(S.phase, 'pres'); assert.equal(S.r.rv.how, 'caught'); assert.equal(S.r.rv.hero, y); assert.equal(S.r.rv.dare.pid, x); assert.ok(S.r.rv.deltas[y] >= 130); assert.equal(S.r.rv.deltas[x], undefined);
});

test('dodgy dealer: only the dealer knows, buyers of a lie lose points but never drop below 0', () => {
  for (let k = 0; k < 80; k++) {
    const S = lobby(13, 'dealer'); for (const p of S.order.slice(0, 6)) S.players[p].score = 200; A.pyStart(); const r = S.r, rest = others(S, r.dealer);
    for (const p of rest) { const v = view(S, p); assert.equal(v.r.t, undefined); assert.equal(v.r.why, undefined); } assert.equal(view(S, r.dealer).r.t, r.c.t);
    say(S, r.dealer, { a: 'done' }); tick(1000); tick(); assert.equal(r.step, 'deal'); rest.forEach((p, i) => say(S, p, { a: 'buy', v: i < 8 ? 1 : 0 })); const was = plain(S.players); tick(1000); tick();
    assert.equal(S.phase, 'pres'); rest.forEach((p, i) => assert.equal(S.players[p].score, Math.max(0, was[p].score + (i < 8 ? (r.c.t ? 100 : -50) : r.c.t ? 0 : 50)))); assert.equal(r.rv.earn, Math.min(300, 8 * (r.c.t ? 20 : 40)));
    if (r.c.t) assert.equal(r.rv.dare, null); else assert.ok(rest.slice(0, 8).includes(r.rv.dare.pid));
  }
});

test('customs check: officers see the claimed country but never the bag', () => {
  for (const n of [4, 7, 13, 16, 24]) for (let k = 0; k < 20; k++) {
    const S = lobby(n, 'customs'); A.pyStart(); const r = S.r; assert.equal(r.desks.length, A.pyOfficers(n)); const T = Object.keys(r.bag), bad = T.filter(p => r.bag[p].smug);
    assert.equal(T.length + r.desks.length, n); assert.ok(bad.length >= 1 && bad.length < T.length); assert.equal(new Set(T.map(p => r.bag[p].L[0])).size, T.length, 'two people from one country');
    A.pySkip(); for (const d of r.desks) { const v = view(S, d.off), cur = d.q[0]; assert.equal(v.me.cur.pid, cur); assert.equal(v.me.cur.facts.length, 5); assert.equal(v.me.pack, undefined); assert.ok(!JSON.stringify(v).includes('smug')); }
    for (const p of T) { const v = view(S, p); assert.equal(!!v.me.pack.smug, r.bag[p].smug); assert.equal(!!v.me.pack.facts, !r.bag[p].smug); assert.equal(v.me.cur, undefined); }
    const d = r.desks[0]; assert.equal(say(S, d.off, { a: 'stamp', k: 0, v: 'search' }), false, 'give them a moment to speak'); clock += 2000; assert.equal(say(S, d.q[0], { a: 'stamp', k: 0, v: 'wave' }), false); assert.equal(say(S, d.off, { a: 'stamp', k: 0, v: 'search' }), true);
    A.pySkip(); const rv = r.rv, one = rv.list.find(x => x.pid === d.q[0]); assert.equal(rv.list.length, T.length); assert.equal(one.search, true); if (!one.smug) assert.equal(rv.deltas[one.pid], 60); for (const x of rv.list) if (x.smug && !x.search) assert.equal(rv.deltas[x.pid], 100);
  }
});

test('poisoned tea: a peek is private, a swap really swaps, and you may not peek at your own cup', () => {
  for (const n of [4, 13, 24]) {
    const S = lobby(n, 'tea'); A.pyStart(); const r = S.r, bad = () => r.players.filter(p => r.cup[p]).length; assert.equal(bad(), Math.max(1, Math.round(n * .3)));
    for (const p of r.players) say(S, p, { a: 'pick', i: r.q.ans }); tick(1000); tick(); assert.equal(r.step, 'act'); const [a, b, c, d] = r.players, was = { ...r.cup };
    assert.equal(say(S, a, { a: 'peek', to: a }), false); say(S, a, { a: 'peek', to: b }); assert.deepEqual(view(S, a).me.saw, [{ to: b, bad: was[b], at: 0 }]); assert.equal(say(S, a, { a: 'swap', x: b, y: c }), false, 'one thing each');
    say(S, d, { a: 'swap', x: b, y: c }); assert.equal(r.cup[b], was[c]); assert.equal(r.cup[c], was[b]); assert.equal(bad(), Math.max(1, Math.round(n * .3)));
    for (const p of [b, c]) { const v = view(S, p); assert.deepEqual(v.me.saw, []); assert.ok(!('cup' in v.r)); assert.equal(v.r.log.length, 2); }
    let k = 0; while (r.step !== 'drink' && k++ < 9) A.pySkip(); for (const p of r.players) say(S, p, { a: 'drink' }); A.pySkip();
    for (const p of r.players) assert.equal((r.rv.deltas[p] || 0) >= 60, !r.cup[p] || false || (r.rv.deltas[p] || 0) >= 60); assert.ok(r.cup[r.rv.dare.pid]);
  }
});

test('dares: off means off, and one that somebody can’t do can be swapped', () => {
  for (const g of A.PY_ORDER) { const S = lobby(13, g, { dares: false }); for (let k = 0; k < 6; k++) { A.pyStart(); play(S); assert.equal(S.r.rv.dare, null); } }
  const S = lobby(13, 'bean'); A.pyStart(); A.pySkip(); A.pySkip(); const x = S.r.rv.dare, t = x.text, not = S.order.find(p => p !== x.pid && p !== 'p0');
  assert.equal(A.pyRecv(not, { t: 'py', a: 'redare' }), false); assert.equal(A.pyRecv(x.pid, { t: 'py', a: 'redare' }), true); assert.notEqual(x.text, t); for (let k = 0; k < 9; k++) A.pyRecv('p0', { t: 'py', a: 'redare' }); assert.equal(x.k, 5);
});

test('old, foreign and silly messages change nothing', () => {
  for (const g of A.PY_ORDER) {
    const S = lobby(13, g); A.pyStart(); const was = JSON.stringify(S);
    for (const m of [{}, { a: 'pick', i: 9 }, { a: 'pick', i: '1' }, { a: 'pick', i: 1.5 }, { a: 'guess', n: 'x' }, { a: 'guess', n: -4 }, { a: 'vote', ids: 'p1' }, { a: 'vote', to: '__proto__' }, { a: 'want', to: 'zz' }, { a: 'peek', to: null }, { a: 'stamp', v: 'eat' }, { a: 'throw' }]) assert.ok(!A.pyRecv('p5', { t: 'py', q: S.r.seq, ...m }), `${g} ${JSON.stringify(m)}`);
    assert.equal(A.pyRecv('p5', { t: 'py', q: S.r.seq - 1, a: 'pick', i: 1 }), false); assert.equal(A.pyRecv('stranger', { t: 'py', q: S.r.seq, a: 'pick', i: 1 }), false); assert.equal(JSON.stringify(S), was, g);
  }
  const st = {}; A.pySettings(st, { pgame: 'nope', pspeed: 'warp' }); assert.deepEqual(st, {}); A.pySettings(st, { pgame: 'tea', pspeed: 'slow' }); assert.deepEqual(st, { pgame: 'tea', pspeed: 'slow' });
});
