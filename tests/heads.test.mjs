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
runInNewContext(chars + '\n' + heads + '\nthis.api={HD_CH,HD_SITE,HD_CATEGORIES,hdAllowed,hdEligiblePics,hdValidDeal,hdCheckSavedRound,hdMatchFile,hdBuildCast,hdStart,hdView,hdFace,hdMatch,hdRecv,hdTick};', ctx);
const { HD_CH, HD_SITE, HD_CATEGORIES, hdAllowed, hdEligiblePics, hdValidDeal, hdCheckSavedRound, hdMatchFile, hdBuildCast, hdStart, hdView, hdFace, hdMatch, hdRecv, hdTick } = ctx.api;

test('all public picture files map uniquely to a known identity', async () => {
  assert.equal(names.length, 243);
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
  assert.equal(HD_CH.filter(c => c.src === 'person').length, 35);
  const beyonce = HD_CH.find(c => c.n === 'Beyoncé');
  const ronaldo = HD_CH.find(c => c.n === 'Cristiano Ronaldo');
  assert.ok(hdMatch('Beyonce', beyonce));
  assert.ok(hdMatch('CR7', ronaldo));
  assert.ok(HD_SITE.map[beyonce.i]);
  assert.ok(HD_SITE.map[ronaldo.i]);
});

test('requested game characters have unique pictures, accepted names and game filters', () => {
  const expected = {
    'Arthur Morgan':['arthur','arthur morgan'], 'Jason Duval':['jason duval'],
    'Lucia Caminos':['lucia'], 'Michael De Santa':['michael de santa'],
    'Franklin Clinton':['franklin'], 'Trevor Philips':['trevor','trevor phillips'],
    'Mario':['mario'], 'Luigi':['luigi'], 'Bowser':['bowser'],
    'Sub-Zero':['sub zero','subzero'], 'Scorpion':['scorpion'],
    'Jin Sakai':['jin sakai'], 'Ghost':['simon riley','ghost'],
    'Soap':['john mactavish','soap'], 'MrBeast':['mr beast'],
    'Marshmello':['marshmellow','marshmello'], 'Kratos':['kratos'],
    'Spider-Man':['peter parker','spiderman']
  };
  for(const [name, aliases] of Object.entries(expected)) {
    const matches = HD_CH.filter(c => c.n === name);
    assert.equal(matches.length,1,name + ' must not be duplicated');
    const c = matches[0];
    assert.ok(HD_SITE.map[c.i],name + ' picture');
    assert.ok(c.traits.includes('game'),name + ' game category');
    assert.ok(aliases.every(alias => hdMatch(alias,c)),name + ' aliases');
    assert.equal(hdAllowed(c,{game:false}),false,name + ' respects exclusion');
  }
  assert.equal(hdMatch('ghost',HD_CH.find(c => c.n === 'Jin Sakai')),false);
  for(const name of ['CJ','Niko Bellic','John Marston','Ezio Auditore','Agent 47','Leon Kennedy','Joel','Ellie','Nathan Drake','Doom Slayer','Captain Price']) {
    assert.ok(!HD_CH.some(c => c.n === name),'Suggestion must await selection: '+name);
  }
});

test('new anime identities have pictures, correct clues and accepted names', () => {
  const c = name => HD_CH.find(c => c.n === name);
  assert.equal(HD_CH.filter(c => c.n === 'Eren Yeager').length, 1);
  assert.ok(c('Eren Yeager').traits.includes('transform'));
  const expected = {
    'Zeke Yeager': ['zeke jaeger', 'beast titan'],
    'Thorfinn': ['thorfin', 'thorfinn karlsefni'],
    'Guts': ['guts'],
    'Subaru Natsuki': ['subaru', 'natsuki subaru'],
    'Ken Kaneki': ['ken kanaki', 'kaneki'],
    'Itachi Uchiha': ['itachi', 'itachi uchia'],
    'Denji': ['chainsaw man', 'denji']
  };
  for (const [name, aliases] of Object.entries(expected)) {
    const ch = c(name);
    assert.ok(ch && HD_SITE.map[ch.i], name + ' must have a picture');
    assert.equal(ch.src, 'anime');
    assert.equal(hdAllowed(ch, {anime:false}), false);
    assert.ok(aliases.every(alias => hdMatch(alias, ch)), name + ' aliases');
    assert.ok(ch.traits.includes(name === 'Zeke Yeager' ? 'fur' : 'suffered'), name);
  }
  assert.ok(c('Zeke Yeager').traits.includes('transform'));
});

test('suffering clue supports the revised mixed cast and respects category filters', () => {
  const pool = new Set(HD_CH.filter(c => c.traits.includes('suffered') && HD_SITE.map[c.i]).map(c => c.i));
  const expected = ['Thorfinn','Guts','Subaru Natsuki','Ken Kaneki','Denji','Itachi Uchiha','Batman','Spider-Man','Frank Castle','Eren Yeager','Jesse Pinkman'];
  assert.deepEqual([...pool].map(i => HD_CH[i].n).sort(), expected.sort());
  for (const [name, alias] of [['Batman','bruce wayne'],['Spider-Man','peter parker'],['Frank Castle','the punisher'],['Jesse Pinkman','jesse pickman']]) {
    const ch = HD_CH.find(c => c.n === name);
    assert.ok(hdMatch(alias,ch));
    assert.ok(hdAllowed(ch,{anime:false}));
  }
  assert.equal(ctx.window.TRAITS.suffered, 'have suffered a lot');
  const recentTraits = Object.keys(ctx.window.TRAITS).filter(t => t !== 'suffered');
  for (let n = 2; n <= 10; n++) {
    const ids = Array.from({length:n}, (_,i) => 'anime'+i);
    const deal = hdBuildCast(ids, 4, [], pool, recentTraits);
    assert.ok(hdValidDeal(deal, ids, pool));
    assert.equal(deal.groups.length, 1);
    assert.equal(deal.groups[0].t, 'suffered');
    assert.equal(new Set(Object.values(deal.cast).map(i => HD_CH[i].f)).size, n);
  }
  assert.equal(hdBuildCast(Array.from({length:12}, (_,i) => 'p'+i), 4, [], pool, recentTraits), null);
  const noAnime = hdEligiblePics({anime:false});
  for (const i of pool) assert.equal(noAnime.has(i), HD_CH[i].src !== 'anime');
  const ids = ['a','b','c'];
  const mixed = hdBuildCast(ids,4,[],new Set([...pool].filter(i => noAnime.has(i))),recentTraits);
  assert.ok(hdValidDeal(mixed,ids,noAnime));
  assert.equal(mixed.groups[0].t,'suffered');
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

test('the requested people have pictures and familiar spellings work', () => {
  for (const name of ['Jomo Kenyatta','Paul Kagame','George Washington','Abraham Lincoln','Donald Trump','Joe Biden','Bob Marley','Muhammad Ali','Michael Jordan','Martin Luther King Jr.','Tom Cruise','Nicolas Cage','Will Smith','The Weeknd','Jesus']) {
    const c = HD_CH.find(c => c.n === name);
    assert.ok(c && HD_SITE.map[c.i], name);
  }
  assert.ok(hdMatch('Nicholas Cage', HD_CH.find(c => c.n === 'Nicolas Cage')));
  assert.ok(hdMatch('The Weekend', HD_CH.find(c => c.n === 'The Weeknd')));
});

test('removed identities cannot be imported or dealt, and stale rounds return to the lobby', () => {
  for (const name of ['Piglet','Dobby','Ned Flanders','Cookie Monster','Shinji Ikari','Hyakkimaru','Edward Elric']) {
    assert.ok(!HD_CH.some(c => c.n === name));
    assert.equal(hdMatchFile(name+'.webp'), null);
    assert.ok(!names.includes(name+'.webp'));
  }
  const retired = HD_CH.findIndex(c => !c.n);
  assert.ok(retired >= 0);
  assert.equal(hdAllowed(HD_CH[retired]), false);
  const ids = ['a','b'], deal = hdBuildCast(ids,1,[],hdEligiblePics(),[]);
  const S = {phase:'hplay',settings:{},order:ids,players:{a:{waiting:true,score:10},b:{waiting:true,score:20}},r:{kind:'heads',players:ids,...deal}};
  assert.equal(hdCheckSavedRound(S), false);
  S.r.cast.a = retired;
  assert.equal(hdCheckSavedRound(S), true);
  assert.equal(S.phase, 'lobby'); assert.equal(S.r, null);
  assert.equal(S.players.a.waiting, false); assert.equal(S.players.a.score, 10);
});

test('category overlaps are excluded, while famous people stay available', () => {
  const c = name => HD_CH.find(c => c.n === name);
  for (const name of ['Goku','Naruto','Pikachu','Charizard','Ash Ketchum']) assert.equal(hdAllowed(c(name), { anime:false }), false, name);
  for (const name of ['Mario','Pikachu','Sonic the Hedgehog']) assert.equal(hdAllowed(c(name), { game:false }), false, name);
  for (const name of ['Harry Potter','Winnie the Pooh','Ron Weasley']) assert.equal(hdAllowed(c(name), { book:false }), false, name);
  for (const name of ['SpongeBob SquarePants','Fiona','Jessie','Garfield','Winnie the Pooh','Perry the Platypus']) assert.equal(hdAllowed(c(name), { cartoon:false }), false, name);
  const off = Object.fromEntries(Object.keys(HD_CATEGORIES).map(k => [k,false]));
  for (const name of ['Jomo Kenyatta','Jesus','The Weeknd','Walter White']) assert.ok(hdAllowed(c(name), off), name);
  assert.ok(hdAllowed(c('Goku'), { cartoon:false }), 'anime remains its own category');
});

test('all 16 filter combinations deal valid, unique pictures for 2–16 players', () => {
  const keys = Object.keys(HD_CATEGORIES);
  for (let mask = 0; mask < 16; mask++) {
    const filters = Object.fromEntries(keys.map((k,i) => [k, !!(mask & (1 << i))]));
    const pics = hdEligiblePics(filters);
    let recent = [];
    for (const count of [2,3,4,5,6,7,8,12,16]) {
      for (let level = 1; level <= 5; level++) {
        const ids = Array.from({length:count}, (_,i) => 'p'+i);
        const deal = hdBuildCast(ids, level, recent, pics, ['person','cartoon']);
        assert.ok(hdValidDeal(deal, ids, pics), `mask ${mask}, ${count} players, level ${level}`);
        assert.equal(deal.groups.length, 1, 'one shared clue with the shipped collection');
        assert.ok(Object.values(deal.cast).every(i => hdAllowed(HD_CH[i], filters)));
        recent = recent.concat(Object.values(deal.cast)).slice(-150);
      }
    }
  }
});

test('deal validation rejects mismatched clues, duplicate pictures and wrong group membership', () => {
  const ids = ['a','b','c'], pics = hdEligiblePics();
  const deal = hdBuildCast(ids, 1, [], pics, []);
  assert.ok(hdValidDeal(deal, ids, pics));
  const copy = () => JSON.parse(JSON.stringify(deal));
  let bad = copy(); bad.groups[0].t = 'not-a-trait'; assert.equal(hdValidDeal(bad, ids, pics), false);
  bad = copy(); bad.cast.b = bad.cast.a; assert.equal(hdValidDeal(bad, ids, pics), false);
  bad = copy(); bad.grp.a = 99; assert.equal(hdValidDeal(bad, ids, pics), false);
  bad = copy(); bad.groups[0].ids[0] = 'unknown'; assert.equal(hdValidDeal(bad, ids, pics), false);
  assert.equal(hdValidDeal(deal, ids, new Set()), false);
  assert.equal(hdBuildCast(['a'], 1, [], pics), null);
});

test('host settings survive reload and the actual round obeys them for every player view', async () => {
  const game = await readFile(new URL('game.js', root), 'utf8');
  runInNewContext(game.slice(game.indexOf('function applySettings('), game.indexOf('function pickQuestion(')) + '\nthis.applySettings=applySettings;', ctx);
  const ids = Array.from({length:16}, (_,i) => 'p'+i);
  ctx.H.S = {mode:'heads', settings:{hostPlays:true,room:false}, order:ids, hostPid:ids[0], players:Object.fromEntries(ids.map(id=>[id,{online:true,spec:false}])), usedCh:[], phase:'lobby', round:0};
  ctx.applySettings({hcategories:{anime:false,game:false,book:false,cartoon:false,unknown:true}});
  ctx.H.S = JSON.parse(JSON.stringify(ctx.H.S));
  assert.equal(ctx.H.S.settings.hcategories.unknown, undefined);
  assert.ok(hdStart());
  const r = ctx.H.S.r;
  assert.ok(Object.values(r.cast).every(i => hdAllowed(HD_CH[i],ctx.H.S.settings.hcategories)));
  for (const pid of ids) {
    const v = {me:{},players:ids.map(pid=>({pid}))}; hdView(v,pid);
    const g = r.groups[r.grp[pid]];
    assert.equal(v.r.groups[r.grp[pid]].t, ctx.window.TRAITS[g.t]);
    for (const other of ids) {
      assert.ok(HD_CH[r.cast[other]].traits.includes(g.t));
      if (other === pid) assert.equal(v.r.cast[other], undefined);
      else assert.equal(v.r.cast[other].img, HD_SITE.map[r.cast[other]]);
    }
  }
});

test('a typo never turns another character\'s exact name into a right answer', () => {
  const byName = n => HD_CH.find(c => c.n === n);
  assert.equal(hdMatch('Mario', byName('Wario')), false);
  assert.equal(hdMatch('Wario', byName('Mario')), false);
  assert.equal(hdMatch('Zoro', byName('Sub-Zero')), false);
  assert.equal(hdMatch('Marge Simpson', byName('Maggie Simpson')), false);
  assert.ok(hdMatch('Marjo', byName('Mario')), 'ordinary typos still count');
  assert.ok(hdMatch('Arthur', byName('King Arthur')), 'King Arthur keeps his short answer');
  assert.ok(hdMatch('Arthur', byName('Arthur Morgan')));
  const live = HD_CH.filter(c => c && c.n);
  for (const c of live) {
    const own = new Set(c.acc.map(a => a.replace(/ /g, '')));
    for (const o of live) {
      if (o === c) continue;
      for (const a of o.acc) if (!own.has(a.replace(/ /g, ''))) assert.equal(hdMatch(a, c), false, `"${a}" (${o.n}) must not count for ${c.n}`);
    }
  }
});
