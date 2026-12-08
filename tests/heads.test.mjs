import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile, stat } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const names = JSON.parse(await readFile(new URL('pics/list.json', root), 'utf8'));
const sources = JSON.parse(await readFile(new URL('pics/sources.json', root), 'utf8'));
const ctx = {
  window: {}, PERKS: {}, UI: {}, H: { S: null },
  document: { addEventListener() {} }, addEventListener() {},
  rnd: Math.random, pick: xs => xs[Math.floor(Math.random() * xs.length)],
  shuffle: xs => [...xs].sort(() => Math.random() - .5),
  esc: x => String(x), nextLevel: () => 1,
  fxTo() {}, fxAll() {}, queueBroadcast() {}, rollPerk: () => 'hsrc', givePerk: () => true,
};
const chars = await readFile(new URL('characters.js', root), 'utf8');
const heads = await readFile(new URL('heads.js', root), 'utf8');
runInNewContext(chars + '\n' + heads + '\nthis.api={HD_CH,HD_SITE,hdMatchFile,hdBuildCast,hdStart,hdView,hdFace,hdMatch,hdRecv,hdTick};', ctx);
const { HD_CH, HD_SITE, hdMatchFile, hdBuildCast, hdStart, hdView, hdFace, hdMatch, hdRecv, hdTick } = ctx.api;

test('all public picture files map uniquely to a known identity', async () => {
  assert.equal(names.length, 154);
  assert.equal(new Set(names).size, names.length);
  assert.equal(sources.length, names.length);
  const ids = new Set();
  for (const name of names) {
    const ch = hdMatchFile(name);
    assert.ok(ch, `unmatched picture: ${name}`);
    assert.ok(!ids.has(ch.i), `duplicate identity: ${name}`);
    ids.add(ch.i);
    const file = new URL('pics/' + encodeURIComponent(name), root);
    assert.ok((await stat(file)).size > 1000, `empty picture: ${name}`);
    const bytes = await readFile(file);
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    HD_SITE.map[ch.i] = 'pics/' + encodeURIComponent(name);
  }
  assert.ok(names.includes('Patrick Star.webp'));
  assert.ok(names.includes('SpongeBob SquarePants.webp'));
});

test('famous people join the pictured cast and accept familiar answers', () => {
  assert.equal(HD_CH.filter(c => c.src === 'person').length, 20);
  const beyonce = HD_CH.find(c => c.n === 'Beyoncé');
  const ronaldo = HD_CH.find(c => c.n === 'Cristiano Ronaldo');
  assert.ok(hdMatch('Beyonce', beyonce));
  assert.ok(hdMatch('CR7', ronaldo));
  assert.ok(HD_SITE.map[beyonce.i]);
  assert.ok(HD_SITE.map[ronaldo.i]);
});

test('everyone in a round shares one clue, dealt from pictured identities in different franchises', () => {
  const pictured = new Set(Object.keys(HD_SITE.map).map(Number));
  for (const count of [2, 3, 4, 5, 6, 7, 8, 12, 16]) {
    for (let round = 0; round < 30; round++) {
      const deal = hdBuildCast(Array.from({ length: count }, (_, i) => `p${i}`), 1 + round % 5, [], pictured, ['tail', 'animal']);
      assert.ok(deal, `${count} player deal failed`);
      assert.equal(Object.keys(deal.cast).length, count);
      // one clue for the whole round, so every character a player sees fits their clue
      assert.equal(deal.groups.length, 1, `${count} players got ${deal.groups.length} different clues`);
      for (const group of deal.groups) {
        const chars = group.ids.map(id => HD_CH[deal.cast[id]]);
        assert.ok(chars.every(c => pictured.has(c.i) && c.traits.includes(group.t)));
        assert.equal(new Set(chars.map(c => c.f)).size, chars.length);
      }
    }
  }
});

test('starting a round cannot fall back to a pictureless card', () => {
  ctx.H.S = {
    order: ['a', 'b'], players: { a: { online: true, spec: false }, b: { online: true, spec: false } },
    hostPid: 'a', settings: { hostPlays: true, room: true, hturn: 2 },
    usedCh: [], round: 0, phase: 'lobby',
  };
  const saved = HD_SITE.map;
  HD_SITE.map = {};
  assert.equal(hdStart(), false);
  assert.equal(ctx.H.S.round, 0);
  HD_SITE.map = saved;
  assert.equal(hdStart(), true);
  assert.ok(Object.values(ctx.H.S.r.cast).every(i => saved[i]));
});

test('online players cannot see their own identity and room players only see theirs', () => {
  const r = ctx.H.S.r;
  const view = pid => ({ me: {}, players: r.players.map(id => ({ pid: id })) });
  ctx.H.S.phase = 'hclue';
  r.room = false;
  const online = view('a');
  hdView(online, 'a');
  assert.ok(!online.r.cast.a);
  assert.ok(online.r.cast.b.img);
  r.room = true;
  const room = view('a');
  hdView(room, 'a');
  assert.ok(room.r.cast.a.img);
  assert.ok(!room.r.cast.b);
  assert.doesNotMatch(hdFace(room.r.cast.a), /class="em"|❓/);
  assert.match(hdFace(room.r.cast.a), /<img/);
});

test('turns: both press Start, one tap "I got it" in the same room, no time penalty online', () => {
  const near = (a, b, tol = 250) => assert.ok(Math.abs(a - b) <= tol, `${a} is not close to ${b}`);
  const S = ctx.H.S = {
    order: ['a', 'b'], players: { a: { online: true, spec: false, name: 'A', score: 0 }, b: { online: true, spec: false, name: 'B', score: 0 } },
    hostPid: 'a', settings: { hostPlays: true, room: true, hturn: 1, dares: false }, usedCh: [], round: 0, phase: 'lobby', done: 0,
  };
  // same room: nothing starts until everyone presses Start, then 3-2-1 + "X goes first" (5 s) before the first timer
  assert.equal(hdStart(), true);
  hdRecv('a', { t: 'hready' });
  assert.equal(S.phase, 'hclue');
  hdRecv('b', { t: 'hready' });
  assert.equal(S.phase, 'hplay');
  let r = S.r;
  near(r.tStart - Date.now(), 5000);
  const [first, second] = r.order;
  assert.equal(hdRecv(first, { t: 'hgot' }), false, 'no "I got it" before the timer starts');
  assert.equal(hdRecv(second, { t: 'hgot' }), false, 'not your turn');
  r.tStart = Date.now() - 12000; r.tEnds = r.tStart + r.limit;
  assert.equal(hdRecv(first, { t: 'hgot' }), true);
  assert.ok(r.res[first].ok);
  near(r.res[first].ms, 12000);
  assert.equal(r.ti, 1);
  near(r.tStart, Date.now(), 100);                     // the next player's timer starts straight away
  r.tStart = Date.now() - 7000; r.tEnds = r.tStart + r.limit;
  hdRecv(second, { t: 'hgot' });
  assert.equal(S.phase, 'hres');
  assert.equal(r.rv.rank[0].pid, second, 'shortest time wins');

  // online: a wrong guess costs no time, a right one stops the clock
  S.phase = 'lobby'; S.settings.room = false;
  assert.equal(hdStart(), true);
  hdRecv('a', { t: 'hready' }); hdRecv('b', { t: 'hready' });
  r = S.r;
  near(r.tStart - Date.now(), 3000);                   // "your turn" 3-2-1
  const p = r.order[0];
  r.tStart = Date.now() - 20000; r.tEnds = r.tStart + r.limit;
  assert.equal(hdRecv(p, { t: 'hguess', g: 'definitely not this one' }), true);
  assert.ok(!r.res[p]);
  assert.equal(r.miss[p], 1);
  r.lastG[p] = 0;
  hdRecv(p, { t: 'hguess', g: HD_CH[r.cast[p]].n });
  assert.ok(r.res[p].ok);
  near(r.res[p].ms, 20000);                            // no +10 s added
  near(r.tStart - Date.now(), 3000);                   // next player's "your turn" countdown
});

test('a player is only skipped after 15 s offline in a row on their turn', () => {
  const S = ctx.H.S, r = S.r;
  const p = r.order[r.ti], now = Date.now();
  r.tStart = now - 5000; r.tEnds = now + 120000;        // plenty of time left on the clock
  S.players[p].online = false;
  hdTick(now);                                         // just dropped (reload / switched to the call app)
  hdTick(now + 10000);
  assert.ok(!r.res[p], 'still their turn after 10 s offline');
  S.players[p].online = true;
  hdTick(now + 11000);                                 // back online -> the offline count resets
  S.players[p].online = false;
  hdTick(now + 12000);
  hdTick(now + 26000);
  assert.ok(!r.res[p], 'a fresh drop gets a fresh 15 s');
  hdTick(now + 27500);
  assert.equal(r.res[p].ok, false);
  assert.equal(r.last.why, 'away');
});

test('5 players in the same room: one shared clue, turns run back to back, fastest wins', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const S = ctx.H.S = {
    order: ids, players: Object.fromEntries(ids.map(id => [id, { online: true, spec: false, name: id.toUpperCase(), score: 0 }])),
    hostPid: 'a', settings: { hostPlays: true, room: true, hturn: 2, dares: false }, usedCh: [], round: 0, phase: 'lobby', done: 0,
  };
  assert.equal(hdStart(), true);
  const r = S.r;
  assert.equal(r.groups.length, 1);
  assert.equal(r.groups[0].ids.length, 5);
  assert.ok(Object.values(r.cast).every(i => HD_CH[i].traits.includes(r.groups[0].t)), 'every character fits the clue');
  ids.forEach(id => hdRecv(id, { t: 'hready' }));
  assert.equal(S.phase, 'hplay');
  const times = [30, 12, 45, 25, 8];                   // seconds each player takes, in turn order
  r.order.forEach((pid, i) => {
    assert.equal(r.order[r.ti], pid);
    r.tStart = Date.now() - times[i] * 1000; r.tEnds = r.tStart + r.limit;
    assert.equal(hdRecv(pid, { t: 'hgot' }), true);
    if (i < ids.length - 1) assert.ok(Math.abs(r.tStart - Date.now()) <= 100, 'next timer starts straight away');
  });
  assert.equal(S.phase, 'hres');
  const byTime = r.order.map((pid, i) => [pid, times[i]]).sort((x, y) => x[1] - y[1]).map(x => x[0]);
  assert.deepEqual([...r.rv.rank.map(x => x.pid)], byTime);
});

test('if no fact fits everyone, players split into as few clue groups as possible', () => {
  const pick4 = ['Mickey Mouse', 'Jerry', 'Albert Einstein', 'Isaac Newton'].map(n => HD_CH.find(c => c.n === n).i);
  const deal = hdBuildCast(['a', 'b', 'c', 'd'], 1, [], new Set(pick4), []);
  assert.ok(deal);
  assert.equal(deal.groups.length, 2);
  for (const g of deal.groups) assert.ok(g.ids.every(id => HD_CH[deal.cast[id]].traits.includes(g.t)));
});
