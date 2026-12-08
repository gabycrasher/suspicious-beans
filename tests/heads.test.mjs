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
  fxTo() {}, queueBroadcast() {},
};
const chars = await readFile(new URL('characters.js', root), 'utf8');
const heads = await readFile(new URL('heads.js', root), 'utf8');
runInNewContext(chars + '\n' + heads + '\nthis.api={HD_CH,HD_SITE,hdMatchFile,hdBuildCast,hdStart,hdView,hdFace,hdMatch};', ctx);
const { HD_CH, HD_SITE, hdMatchFile, hdBuildCast, hdStart, hdView, hdFace, hdMatch } = ctx.api;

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

test('clue pairing deals only pictured identities from different franchises', () => {
  const pictured = new Set(Object.keys(HD_SITE.map).map(Number));
  for (const count of [2, 3, 4, 7, 12]) {
    for (let round = 0; round < 30; round++) {
      const deal = hdBuildCast(Array.from({ length: count }, (_, i) => `p${i}`), 1 + round % 5, [], pictured);
      assert.ok(deal, `${count} player deal failed`);
      assert.equal(Object.keys(deal.cast).length, count);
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
