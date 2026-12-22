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
runInNewContext([await read('questions.js'), await read('cards.js'), await read('hungry.js'),
  'this.api={GB_MISSES,GB_MAX,gbOk,gbTops,gbTargets,gbCanMove,gbLines,gbStart,gbRecv,gbTick,gbView,gbRemove,gbSkip,gbSettings};'].join('\n'), ctx);
const G = ctx.api, plain = x => JSON.parse(JSON.stringify(x));

function lobby(n = 2, set = {}){
  const S = { mode: 'hungry', hostPid: 'p0', players: {}, order: [], settings: { dares: true, hostPlays: true, room: false, gtime: 30, ...set }, done: 0, round: 0, phase: 'lobby', r: null };
  for (let i = 0; i < n; i++) { const pid = 'p' + i; S.players[pid] = { pid, name: 'Bean' + i, score: 0, online: true, spec: false }; S.order.push(pid); }
  ctx.H.S = S; sent.length = 0;
  return S;
}
// a one-against-one game with a board laid out by hand: { 4: 'r1 b2' } is a small red bean under a medium blue one in the middle
function table(board = {}, side = 'r', hand = {}){
  const S = lobby(2); G.gbStart(); const r = S.r; r.teams = { r: ['p0'], b: ['p1'] };
  for (const i in board) r.cells[i] = board[i].split(' ').map(x => ({ s: x[0], z: +x[1] }));
  r.start = 0; Object.assign(r.hand, hand); r.side = side; r.turn = r.teams[side][0]; r.at = { r: 0, b: 0 };
  return S;
}
const go = (S, from, to, pid = S.r.turn) => G.gbRecv(pid, { t: 'gmove', q: S.r.seq, from, to });
const top = (S, i) => { const t = G.gbTops(S.r)[i]; return t ? t.s + t.z : ''; };
const view = pid => { const v = { me: { pid }, players: [] }; G.gbView(v, pid); return v; };

test('two players: nine beans each, red starts, and they swap who starts every game', () => {
  const S = lobby(2), starts = [];
  for (let i = 0; i < 6; i++) { S.phase = 'lobby'; G.gbStart(); const r = S.r; assert.equal(r.mode, 'duel'); assert.deepEqual(plain(r.hand), { r: [3, 3, 3], b: [3, 3, 3] }); assert.equal(r.turn, r.teams.r[0]); assert.equal(r.side, 'r'); starts.push(r.turn); }
  for (let i = 1; i < 6; i++) assert.notEqual(starts[i], starts[i - 1]);
  const T = lobby(2, { gset: 2 }); G.gbStart(); assert.deepEqual(plain(T.r.hand.r), [2, 2, 2]);
  assert.equal((lobby(1), G.gbStart()), false);
});

test('any size can start; the bean leaves your hand and the turn passes', () => {
  for (const z of [1, 2, 3]) { const S = table(); assert.equal(go(S, 'h' + z, 4), true); assert.equal(top(S, 4), 'r' + z); assert.equal(S.r.hand.r[z - 1], 2); assert.equal(S.r.turn, 'p1'); assert.equal(S.r.side, 'b'); }
});

test('only a bigger bean can swallow, and it can be your own or theirs', () => {
  for (let z = 1; z <= 3; z++) for (let t = 1; t <= 3; t++) for (const s of ['r', 'b']) {
    const S = table({ 4: s + t }); assert.equal(go(S, 'h' + z, 4), z > t, `size ${z} on ${s}${t}`); assert.equal(top(S, 4), z > t ? 'r' + z : s + t);
    if (z <= t) { assert.match(sent.at(-1).msg, /bigger/); assert.equal(S.r.turn, 'p0', 'a refused move keeps the turn'); assert.equal(S.r.hand.r[z - 1], 3); }
  }
});

test('nonsense, other people’s beans, empty hands, old taps and the wrong player are all refused', () => {
  const S = table({ 0: 'b1', 1: 'r2 b3' }, 'r', { r: [0, 3, 3] });
  for (const [f, t] of [['h1', 5], ['h4', 5], ['h0', 5], ['c0', 5], ['c1', 5], ['c8', 5], ['c9', 5], ['', 5], ['x', 5], ['h2', 9], ['h2', -1], ['h2', 1.5], ['h2', NaN], ['h2', '']]) assert.equal(go(S, f, t === '' ? NaN : t), false, `${f} to ${t}`);
  assert.equal(go(S, 'h2', 5, 'p1'), false, 'not their turn');
  assert.equal(G.gbRecv('p0', { t: 'gmove', q: S.r.seq - 1, from: 'h2', to: 5 }), false, 'an old tap');
  assert.equal(G.gbRecv('p0', { t: 'gmove' }), false); assert.equal(G.gbRecv('nobody', { t: 'gmove', q: S.r.seq, from: 'h2', to: 5 }), false);
  assert.equal(S.r.moves, 0); assert.equal(go(S, 'h2', 5), true);
});

test('a bean on the board can move, and what it swallowed comes back', () => {
  const S = table({ 4: 'b1 r3' }); assert.equal(go(S, 'c4', 4), false, 'not to the same square');
  assert.equal(go(S, 'c4', 0), true); assert.equal(top(S, 4), 'b1'); assert.equal(top(S, 0), 'r3'); assert.deepEqual(plain(S.r.hand.r), [3, 3, 3]); assert.deepEqual(plain(S.r.last.freed), { s: 'b', z: 1 });
  assert.equal(S.phase, 'gplay');
});

test('every line of three wins, with any sizes, and only the top bean counts', () => {
  for (const L of [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]) for (let k = 0; k < 3; k++) {
    const [a, b] = L.filter((_, i) => i !== k), S = table({ [a]: 'r1', [b]: 'b1 r2' }); assert.equal(go(S, 'h3', L[k]), true);
    assert.equal(S.phase, 'gres'); assert.equal(S.r.rv.win, 'r'); assert.equal(S.r.rv.how, 'line'); assert.deepEqual(plain(S.r.rv.cells).sort(), [...L].sort());
    assert.equal(S.players.p0.score, 100); assert.equal(S.players.p1.score, 0); assert.equal(S.r.rv.dare.pid, 'p1');
  }
  const S = table({ 0: 'r1 b2', 1: 'r2' }); go(S, 'h1', 2); assert.equal(S.phase, 'gplay', 'a swallowed bean does not count');
});

test('lifting a bean off the other side’s line makes them win, even if you make a line too', () => {
  let S = table({ 0: 'b1', 1: 'b2 r3', 2: 'b1' }); go(S, 'c1', 8); assert.equal(S.r.rv.win, 'b'); assert.equal(S.r.rv.how, 'reveal'); assert.equal(S.r.rv.by, 'p0'); assert.equal(S.players.p1.score, 100);
  S = table({ 0: 'b1', 1: 'b2 r3', 2: 'b1', 6: 'r1', 7: 'r1' }); go(S, 'c1', 8); assert.equal(S.r.rv.win, 'b', 'their line was there first');
  S = table({ 0: 'b1', 1: 'b2 r3', 2: 'b1' }); go(S, 'c1', 2); assert.equal(S.phase, 'gplay', 'covering another bean of the same line saves you');
  S = table({ 0: 'r1', 1: 'r2 b3', 2: 'r1' }, 'b'); go(S, 'c1', 8); assert.equal(S.r.rv.win, 'r', 'and the same for blue');
});

test('the same position three times is a tie, and so is a game that never ends', () => {
  const S = table({ 0: 'r3', 8: 'b3' }); let n = 0;
  while (S.phase === 'gplay' && n < 40) { const s = S.r.side, [a, b] = s === 'r' ? [0, 1] : [8, 7]; go(S, 'c' + (top(S, a) ? a : b), top(S, a) ? b : a); n++; }
  assert.equal(S.phase, 'gres'); assert.equal(S.r.rv.how, 'repeat'); assert.equal(S.r.rv.win, null); assert.ok(n <= 12, `${n} moves`); assert.equal(S.players.p0.score, 30); assert.equal(S.players.p1.score, 30); assert.equal(S.r.rv.dare, null);
});

test('running out of time loses the turn, three in a row loses the game, and moving clears it', () => {
  let S = table(); const late = () => { S.r.ends = 1; G.gbTick(Date.now()); };
  late(); assert.equal(S.r.turn, 'p1'); assert.match(sent.at(-1).msg, /ran out of time/); go(S, 'h1', 0); late(); go(S, 'h1', 1);
  go(S, 'h1', 5); go(S, 'h1', 8); late(); assert.equal(S.phase, 'gplay', 'the count starts again after a move'); go(S, 'c8', 3); late(); go(S, 'c3', 8); late();
  assert.equal(S.phase, 'gres'); assert.equal(S.r.rv.how, 'time'); assert.equal(S.r.rv.win, 'b'); assert.equal(S.r.rv.loser, 'Bean0');
  S = table(); G.gbSkip(); assert.equal(S.r.turn, 'p1', 'the host can skip a turn');
  S = table(); S.players.p1.online = false; go(S, 'h1', 0); assert.ok(S.r.ends - Date.now() <= 5100, 'someone offline only gets 5 seconds');
});

test('nobody is sent what is hiding underneath, unless hints are on', () => {
  const S = table({ 4: 'b1 b2 r3', 0: 'b2' }); for (const pid of ['p0', 'p1']) { const v = view(pid), t = JSON.stringify(v); assert.deepEqual(plain(v.r.tops[4]), { s: 'r', z: 3 }); assert.ok(!('cells' in v.r) && !('under' in v.r) && !('been' in v.r) && !/"z":1/.test(t)); }
  assert.equal(view('p0').me.side, 'r'); assert.equal(view('p0').me.turn, true); assert.equal(view('p1').me.side, 'b'); assert.equal(view('p1').me.turn, false); assert.equal(view('tv').me.side, null);
  S.r.hint = true; assert.deepEqual(plain(view('p0').r.under[4]), ['b', 'b']); assert.deepEqual(plain(view('p0').r.under[0]), []);
});

test('teams: everyone plays, sides are as even as possible, and teammates take turns', () => {
  for (let n = 3; n <= 16; n++) {
    const S = lobby(n); G.gbStart(); const r = S.r; assert.equal(r.mode, 'teams'); assert.equal(r.players.length, n); assert.equal(new Set(r.players).size, n); assert.ok(Math.abs(r.teams.r.length - r.teams.b.length) <= 1);
    const seen = { r: [], b: [] }; for (let k = 0; k < 2 * n; k++) { seen[r.side].push(r.turn); G.gbSkip(); r.miss = { r: 0, b: 0 }; }
    for (const s of ['r', 'b']) { assert.deepEqual(new Set(seen[s]), new Set(r.teams[s])); seen[s].forEach((p, i) => assert.equal(p, r.teams[s][i % r.teams[s].length])); }
  }
  const S = lobby(5); G.gbStart(); const r = S.r; r.cells[0] = [{ s: 'r', z: 1 }]; r.cells[1] = [{ s: 'r', z: 1 }]; go(S, 'h1', 2);
  for (const p of r.teams.r) assert.equal(S.players[p].score, 100); for (const p of r.teams.b) assert.equal(S.players[p].score, 0); assert.ok(r.teams.b.includes(r.rv.dare.pid)); assert.match(r.rv.name, /Red team/);
});

test('teams: someone offline is passed over, and a teammate takes over when someone leaves', () => {
  const S = lobby(6); G.gbStart(); const r = S.r, [a, b, c] = r.teams.r; S.players[b].online = false;
  assert.equal(r.turn, a); G.gbSkip(); G.gbSkip(); assert.equal(r.turn, c); r.miss = { r: 0, b: 0 };
  delete S.players[c]; G.gbRemove(c, 'C'); assert.equal(S.phase, 'gplay'); assert.equal(r.side, 'r'); assert.equal(r.turn, a); assert.ok(!r.players.includes(c));
  delete S.players[b]; G.gbRemove(b, 'B'); assert.equal(r.turn, a); G.gbSkip(); G.gbSkip(); assert.equal(r.turn, a); r.miss = { r: 0, b: 0 };
  delete S.players[a]; G.gbRemove(a, 'A'); assert.equal(S.phase, 'gres'); assert.equal(r.rv.win, 'b'); assert.equal(r.rv.how, 'gone'); assert.equal(r.rv.loser, 'The Red team'); assert.equal(r.rv.dare, null);
});

test('one against one: leaving gives the other player the win', () => {
  const S = table(); delete S.players.p1; G.gbRemove('p1', 'Bean1'); assert.equal(S.r.rv.win, 'r'); assert.equal(S.r.rv.loser, 'Bean1'); assert.equal(S.players.p0.score, 100);
});

test('winner stays on: the loser goes to the back, streaks count, and everyone gets a turn', () => {
  const S = lobby(4, { gmode: 'king' }); const end = win => { const r = S.r, L = { r: [0, 1], b: [7, 8] }[win]; r.cells = r.cells.map(() => []); r.cells[L[0]] = [{ s: win, z: 1 }]; r.cells[L[1]] = [{ s: win, z: 1 }]; if (r.side !== win) G.gbSkip(); go(S, 'h1', win === 'r' ? 2 : 6); assert.equal(S.phase, 'gres'); };
  G.gbStart(); assert.equal(S.r.mode, 'king'); assert.equal(S.r.players.length, 2); let champ = S.r.teams.r[0], lost = S.r.teams.b[0];
  const waiting = S.order.filter(p => !S.r.players.includes(p)); assert.deepEqual(waiting.map(p => view(p).me.line), [1, 2]); assert.equal(view(champ).me.line, undefined);
  end('r'); assert.equal(S.r.rv.streak, 1); assert.deepEqual(plain(S.r.rv.next), [waiting[0], champ]);
  G.gbStart(); assert.equal(S.r.teams.b[0], champ, 'the winner stays'); assert.equal(S.r.teams.r[0], waiting[0], 'the challenger starts'); assert.equal(view(lost).me.line, 2, 'the loser is last');
  end('b'); assert.equal(S.r.rv.streak, 2); G.gbStart(); assert.equal(S.r.teams.r[0], waiting[1]); end('b'); assert.equal(S.r.rv.streak, 3); G.gbStart(); assert.equal(S.r.teams.r[0], lost);
  end('r'); assert.equal(S.r.rv.streak, 1); G.gbStart(); assert.equal(S.r.teams.b[0], lost, 'a new champion');
  // a champion who goes offline is replaced
  S.players[lost].online = false; end('b'); G.gbStart(); assert.ok(!S.r.players.includes(lost)); assert.equal(S.r.players.length, 2);
});

test('winner stays on: after a tie both go to the back', () => {
  const S = lobby(5, { gmode: 'king' }); G.gbStart(); const first = plain(S.r.players); S.r.cells[0] = [{ s: 'r', z: 3 }]; S.r.cells[8] = [{ s: 'b', z: 3 }];
  while (S.phase === 'gplay') { const [a, b] = S.r.side === 'r' ? [0, 1] : [8, 7]; go(S, 'c' + (top(S, a) ? a : b), top(S, a) ? b : a); }
  assert.equal(S.r.rv.how, 'repeat'); const next = plain(S.r.rv.next); G.gbStart(); assert.deepEqual(plain(S.r.players), next); assert.ok(first.every(p => !S.r.players.includes(p)));
});

test('settings only accept what the lobby offers', () => {
  const st = {}; G.gbSettings(st, { gmode: 'king', gtime: '60', gset: '2', ghint: '1' }); assert.deepEqual(plain(st), { gmode: 'king', gtime: 60, gset: 2, ghint: true });
  G.gbSettings(st, { gmode: 'x', gtime: '7', gset: '5', ghint: 'yes' }); assert.deepEqual(plain(st), { gmode: 'king', gtime: 60, gset: 2, ghint: true });
});

test('hundreds of random games: no bean is lost or invented, the winner is right, and they all end', () => {
  const how = {};
  for (let g = 0; g < 600; g++) {
    const n = 2 + g % 5, each = g % 3 ? 3 : 2, S = lobby(n, { gset: each, gmode: g % 2 ? 'king' : 'teams' }); G.gbStart(); let k = 0;
    while (S.phase === 'gplay') {
      const r = S.r, s = r.side, tops = G.gbTops(r), all = []; for (const f of ['h1', 'h2', 'h3', ...tops.map((_, i) => 'c' + i)]) for (const t of G.gbTargets(tops, r.hand[s], s, f)) all.push([f, t]);
      assert.ok(all.length, 'a player on turn always has a move'); assert.ok(r.teams[s].includes(r.turn));
      const [f, t] = all[Math.floor(Math.random() * all.length)]; assert.equal(go(S, f, t), true);
      for (const c of r.cells) for (let i = 1; i < c.length; i++) assert.ok(c[i].z > c[i - 1].z, 'every pile gets bigger towards the top');
      for (const side of ['r', 'b']) for (let z = 1; z <= 3; z++) assert.equal(r.hand[side][z - 1] + r.cells.flat().filter(x => x.s === side && x.z === z).length, each);
      assert.ok(++k <= G.GB_MAX);
    }
    const r = S.r, now = G.gbTops(r), lines = { r: G.gbLines(now, 'r').length, b: G.gbLines(now, 'b').length }; how[r.rv.how] = (how[r.rv.how] || 0) + 1;
    if (r.rv.win) assert.ok(lines[r.rv.win], 'the winner has a line'); else assert.ok(!lines.r && !lines.b);
    if (lines.r && lines.b) assert.equal(r.rv.how, 'reveal');
  }
  assert.ok(how.line > 200 && how.reveal > 0, JSON.stringify(how));
});
