'use strict';
/* =====================================================================
   BEAN HEADS — the "who am I?" game (unlocked by its own admin password).
   Everyone gets a secret character. Characters come in pairs (or one trio)
   that share a true fact, which is the clue: "Both your characters have fur".
   Players take turns; your stopwatch only runs on your turn. Fastest wins.
   Same room: your phone sits on your forehead showing YOUR character.
   Online: you see everyone's character except your own and type guesses.
   Public character portraits are served from pics/; only pictured identities are dealt.
   Runs on the same host/relay engine as game.js (loaded after it).
   ===================================================================== */

/* ---------------- perks for this game ---------------- */
Object.assign(PERKS, {
  hletter: { n:'First Letter', e:'🔤', r:'common', d:'See the first letter of your character’s name.', ph:['hclue','hplay'], g:'heads', info:1 },
  hcount:  { n:'Name Counter', e:'🔢', r:'common', d:'Learn how many words and letters are in your character’s name.', ph:['hclue','hplay'], g:'heads', info:1 },
  hhead:   { n:'Head Start', e:'⏪', r:'common', d:'Knock 10 seconds off your final time.', ph:['hclue','hplay'], g:'heads' },
  hsrc:    { n:'Where From?', e:'🎬', r:'rare', d:'Find out if your character is from a game, movie, TV show, book, comic…', ph:['hclue','hplay'], g:'heads', info:1 },
  hrewind: { n:'Big Rewind', e:'⏮️', r:'rare', d:'Knock 25 seconds off your final time.', ph:['hclue','hplay'], g:'heads' },
  hclue2:  { n:'Bonus Clue', e:'🧩', r:'epic', d:'Get a second true fact about your character.', ph:['hclue','hplay'], g:'heads', info:1 },
  hhalf:   { n:'Time Warp', e:'⌛', r:'legendary', d:'Your final time gets cut in HALF.', ph:['hclue','hplay'], g:'heads' }
});

/* ---------------- characters ---------------- */
const HD_SRC_T = ['game', 'book', 'comic', 'anime', 'myth', 'person'];
const HD_CH = (window.CHARS || []).map((s, i) => {
  const [n, al, e, src, tier, tr, f] = String(s).split('|');
  const traits = (tr || '').split(/\s+/).filter(t => t && window.TRAITS[t]);
  if (HD_SRC_T.includes(src) && !traits.includes(src)) traits.push(src);
  return { i, n, al: (al || '').split(',').map(x => x.trim()).filter(Boolean), e: e || '❓', src, tier: +tier || 1, traits, f: f || n };
});
const hdNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ')
  .replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(the|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim();
/* accepted answers: full name, aliases, and any name word of 4+ letters that no other character shares */
(() => {
  const GENERIC = new Set('princess prince king queen captain doctor mister miss lord lady baby little great super saint young girl boy man woman'.split(' '));
  const freq = {};
  HD_CH.forEach(c => new Set(hdNorm(c.n).split(' ')).forEach(t => { freq[t] = (freq[t] || 0) + 1; }));
  HD_CH.forEach(c => {
    const full = hdNorm(c.n), acc = new Set([full]);
    c.al.forEach(a => acc.add(hdNorm(a)));
    full.split(' ').forEach(t => { if (t.length >= 4 && freq[t] === 1 && !GENERIC.has(t)) acc.add(t); });
    c.acc = [...acc].filter(Boolean);
  });
})();
function hdLev(a, b){
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
function hdMatch(guess, c){
  const g = hdNorm(guess).replace(/^(is it|am i|i am|i m|its|it s|my character is|i think i am|i think i m|i think its|maybe)\s+/, '').trim();
  if (!g) return false;
  const gs = g.replace(/ /g, '');
  for (const a of c.acc) {
    const as = a.replace(/ /g, '');
    if (gs === as) return true;
    const d = as.length >= 8 ? 2 : as.length >= 4 ? 1 : 0;   // small typos are fine
    if (d && Math.abs(gs.length - as.length) <= d && hdLev(gs, as) <= d) return true;
  }
  return false;
}
const hdCh = i => { const c = HD_CH[i]; return c ? { n: c.n, e: c.e, s: c.src, f: c.f, img: hdImgRef(i) } : { n: '???', e: '❓', s: 'film', f: '' }; };
const hdClean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const fmtMs = ms => fmtTime(Math.max(0, Math.round((ms || 0) / 1000)));
const hdTrait = t => (window.TRAITS && window.TRAITS[t]) || t;

/* pairs (plus one trio if the count is odd) that share a true trait, from different franchises */
function hdPickGroup(pool, k, usedT){
  const by = {};
  pool.forEach(c => c.traits.forEach(t => (by[t] || (by[t] = [])).push(c)));
  let ts = Object.keys(by).filter(t => new Set(by[t].map(c => c.f)).size >= k);
  if (!ts.length) return null;
  const fresh = ts.filter(t => !usedT.has(t)); if (fresh.length) ts = fresh;
  const fun = ts.filter(t => !HD_SRC_T.includes(t)); if (fun.length && rnd() < .85) ts = fun;
  const t = pick(ts), chars = [], fr = new Set();
  for (const c of shuffle(by[t])) { if (fr.has(c.f)) continue; chars.push(c); fr.add(c.f); if (chars.length === k) break; }
  return { t, chars };
}
function hdBuildCast(pids, level, recent, pics){
  const maxT = [1, 1, 2, 3, 3][level - 1] || 1, minT = level >= 5 ? 2 : 1;
  const ids = shuffle(pids), sizes = [];
  for (let left = ids.length; left > 0;) { if (left === 3) { sizes.push(3); left = 0; } else { sizes.push(2); left -= 2; } }
  const taken = new Set(), usedT = new Set(), cast = {}, grp = {}, groups = [];
  // Relax difficulty and recent rules before trying another pictured identity.
  const tries = [c => pics.has(c.i) && c.tier <= maxT && c.tier >= minT && !recent.includes(c.i),
    c => pics.has(c.i) && c.tier <= maxT && !recent.includes(c.i),
    c => pics.has(c.i) && c.tier <= maxT,
    c => pics.has(c.i) && !recent.includes(c.i), c => pics.has(c.i)];
  let at = 0;
  for (let gi = 0; gi < sizes.length; gi++) {
    const k = sizes[gi];
    const who = ids.slice(at, at + k); at += k;
    let res = null, t = 0;
    for (; t < tries.length; t++) { res = hdPickGroup(HD_CH.filter(c => !taken.has(c.i) && tries[t](c)), k, usedT); if (res) break; }
    if (!res) return null;
    usedT.add(res.t);
    who.forEach((pid, j) => { cast[pid] = res.chars[j].i; grp[pid] = gi; taken.add(res.chars[j].i); });
    groups.push({ ids: who, t: res.t });
  }
  return { cast, grp, groups };
}

/* =====================================================================
   HOST
   ===================================================================== */
function hdStart(){
  const S = H.S;
  for (const id of S.order) S.players[id].waiting = false;
  const parts = S.order.filter(id => { const q = S.players[id]; return q.online && !q.spec && !(id === S.hostPid && !S.settings.hostPlays); });
  if (parts.length < 2) { fxTo(S.hostPid, { kind: 'toast', msg: 'You need at least 2 beans online to play 🧠' }); queueBroadcast(); return false; }
  const level = nextLevel(S), room = !!S.settings.room;
  const pics = hdPicSet();
  const deal = pics.size >= parts.length ? hdBuildCast(parts, level, S.usedCh || [], pics) : null;
  if (!deal) { fxTo(S.hostPid, { kind: 'toast', msg: 'Not enough pictured identities can form clue pairs for this group. Add more pictures or use fewer players.', big: true }); return false; }
  const { cast, grp, groups } = deal;
  S.usedCh = (S.usedCh || []).concat(Object.values(cast)).slice(-150);
  S.r = { kind: 'heads', n: ++S.round, level, room, players: parts, cast, grp, groups, ready: {}, clueEnds: Date.now() + (room ? 45000 : 30000),
          order: shuffle(parts), ti: 0, tStart: 0, tEnds: 0, limit: (S.settings.hturn || 2) * 60000,
          res: {}, pen: {}, bonus: {}, half: {}, hints: {}, perks: {}, qa: [], qid: 0, pend: null, last: null,
          drops: {}, stars: {}, lastG: {}, lastQ: {}, rv: null };
  S.phase = 'hclue'; queueBroadcast(); return true;
}
function hdTurnStart(delay){ const r = H.S.r; r.tStart = Date.now() + delay; r.tEnds = r.tStart + r.limit; r.qa = []; r.pend = null; }
function hdToPlay(){
  const S = H.S, r = S.r; if (!r || S.phase !== 'hclue') return;
  r.ti = 0; hdTurnStart(6000); S.phase = 'hplay'; queueBroadcast();
}
function hdProgress(){
  const S = H.S, r = S.r; if (!r) return;
  const on = r.players.filter(id => S.players[id] && S.players[id].online);
  if (S.phase === 'hclue' && on.length && on.every(id => r.ready[id])) hdToPlay();
}
// final time = turn time + wrong-guess penalties − perk bonuses (halved by Time Warp)
function hdFinal(r, pid){
  const x = r.res[pid]; if (!x) return null;
  let t = Math.max(0, x.ms + (r.pen[pid] || 0) * 1000 - (r.bonus[pid] || 0) * 1000);
  if (r.half[pid]) t /= 2;
  return Math.round(t);
}
function hdFinishTurn(ok, ms, why){
  const S = H.S, r = S.r; if (!r || S.phase !== 'hplay') return;
  const pid = r.order[r.ti]; if (!pid) return;
  ms = Math.max(0, Math.min(r.limit, ms == null ? Date.now() - r.tStart : ms));
  r.res[pid] = { ok: !!ok, ms };
  r.last = { pid, ok: !!ok, t: hdFinal(r, pid), why: why || '', at: Date.now() };
  r.pend = null; r.ti++;
  if (r.ti >= r.order.length) return hdToRes();
  hdTurnStart(5000); queueBroadcast();
}
function hdToRes(){
  const S = H.S, r = S.r; if (!r) return;
  const rank = r.players.map(pid => ({ pid, ok: !!(r.res[pid] && r.res[pid].ok), t: hdFinal(r, pid), pen: r.pen[pid] || 0, bonus: r.bonus[pid] || 0, half: !!r.half[pid], c: hdCh(r.cast[pid]) }));
  rank.sort((a, b) => (b.ok - a.ok) || (a.ok ? a.t - b.t : 0));
  const mult = 1 + (r.level - 1) * .25, PTS = [300, 200, 150], deltas = {};
  let k = 0;
  rank.forEach(x => { const pts = x.ok ? Math.round((PTS[k++] || 100) * mult / 5) * 5 : 0; deltas[x.pid] = pts; if (S.players[x.pid]) S.players[x.pid].score += pts; });
  const oks = rank.filter(x => x.ok), win = oks[0] || null, awards = [];
  if (win) awards.push({ pid: win.pid, e: '🧠', t: 'Big Brain' });
  if (oks.length >= 3) awards.push({ pid: oks[oks.length - 1].pid, e: '🐢', t: 'Slow & Steady' });
  if (!r.room) oks.filter(x => !x.pen && x !== win).forEach(x => awards.push({ pid: x.pid, e: '🎯', t: 'First Try' }));
  rank.filter(x => !x.ok).forEach(x => awards.push({ pid: x.pid, e: '🤯', t: 'Total Blank' }));
  let dare = null;
  if (S.settings.dares && rank.length > 1) {
    const fails = rank.filter(x => !x.ok);
    // skip the Suspicious Beans dares that talk about votes, imposters or the next question
    const pool = window.DARES.family.filter(x => !/vot|imposter|next question/i.test(x));
    dare = { pid: fails.length ? pick(fails).pid : rank[rank.length - 1].pid, text: pick(pool.length ? pool : window.DARES.family) };
  }
  /* loot stays rare: only the round winner earns a star (3 stars = guaranteed loot box) + a 10% surprise drop */
  r.stars = {}; r.drops = {};
  if (win && S.players[win.pid]) {
    const p = S.players[win.pid];
    r.stars[win.pid] = 1; p.stars = (p.stars || 0) + 1;
    if (p.stars >= 3) { p.stars -= 3; r.drops[win.pid] = rollPerk(r.level >= 4, 'heads'); }
    else if (rnd() < .1) r.drops[win.pid] = rollPerk(false, 'heads');
    if (r.drops[win.pid] && !givePerk(win.pid, r.drops[win.pid])) delete r.drops[win.pid];
  }
  r.rv = { rank, deltas, awards, dare, groups: r.groups.map(g => ({ ids: g.ids, t: hdTrait(g.t) })), imps: [], at: Date.now() + 300 };
  S.done++; S.phase = 'hres'; queueBroadcast();
}
function hdTick(now){
  const S = H.S, r = S.r; if (!r || r.kind !== 'heads') return;
  if (S.phase === 'hclue' && now > r.clueEnds) hdToPlay();
  else if (S.phase === 'hplay') {
    const pid = r.order[r.ti], p = pid && S.players[pid];
    if (r.pend) { if (now > r.pend.ends) hdFinishTurn(true, r.pend.ms); }      // nobody answered "did you get it?" -> count it
    else if (now > r.tEnds) hdFinishTurn(false, r.limit, 'time');
    else if (p && !p.online && now > r.tStart + 15000) hdFinishTurn(false, r.limit, 'away');
  }
}
function hdSkip(){
  const S = H.S, r = S.r; if (!r) return;
  if (S.phase === 'hclue') hdToPlay();
  else if (S.phase === 'hplay') { if (r.pend) hdFinishTurn(true, r.pend.ms); else hdFinishTurn(false, r.limit, 'skip'); }
}
function hdRemove(pid){
  const S = H.S, r = S.r;
  r.players = r.players.filter(x => x !== pid);
  delete r.ready[pid];
  r.qa.forEach(it => { if (it.a) delete it.a[pid]; });
  const idx = r.order.indexOf(pid);
  if (idx >= 0) {
    r.order.splice(idx, 1);
    if (S.phase === 'hplay') {
      if (idx < r.ti) r.ti--;
      else if (idx === r.ti) { r.pend = null; if (r.ti < r.order.length) hdTurnStart(5000); }
    }
  }
  if (S.phase !== 'hres' && r.players.length < 2) {
    S.phase = 'lobby'; S.r = null;
    fxAll({ kind: 'toast', msg: 'Round cancelled — not enough beans left 😅', big: true });
    return;
  }
  if (S.phase === 'hplay' && r.ti >= r.order.length) hdToRes();
  else if (S.phase === 'hclue') hdProgress();
}
/* messages from players; returns true when the view changed */
function hdRecv(pid, d){
  const S = H.S, r = S.r; if (!r || r.kind !== 'heads' || !r.players.includes(pid)) return false;
  const now = Date.now(), turn = S.phase === 'hplay' && r.order[r.ti] === pid, live = turn && now >= r.tStart && !r.pend;
  const name = S.players[pid].name;
  switch (d.t) {
    case 'hready': if (S.phase !== 'hclue') return false; r.ready[pid] = 1; hdProgress(); return true;
    case 'hask': {
      if (!live || r.room || now - (r.lastQ[pid] || 0) < 1200) return false;
      const q = hdClean(d.q, 90); if (!q) return false;
      r.lastQ[pid] = now; r.qa.push({ id: ++r.qid, q, a: {} }); if (r.qa.length > 16) r.qa.shift();
      for (const id of r.players) if (id !== pid) fxTo(id, { kind: 'sfx', s: 'pop' });
      return true;
    }
    case 'hans': {
      if (S.phase !== 'hplay' || turn || !['y', 'n', 'm'].includes(d.a)) return false;
      const it = r.qa.find(x => x.id === +d.id && x.a); if (!it) return false;
      it.a[pid] = d.a; return true;
    }
    case 'hguess': {
      if (!live || r.room || now - (r.lastG[pid] || 0) < 1500) return false;
      const g = hdClean(d.g, 40); if (!g) return false;
      r.lastG[pid] = now;
      if (hdMatch(g, HD_CH[r.cast[pid]])) { hdFinishTurn(true, now - r.tStart); return true; }
      r.pen[pid] = (r.pen[pid] || 0) + 10;
      r.qa.push({ id: ++r.qid, g }); if (r.qa.length > 16) r.qa.shift();
      fxAll({ kind: 'toast', msg: `❌ ${name} guessed “${g}”… nope! +10s`, sound: 'buzz' });
      return true;
    }
    case 'hgot': if (!live || !r.room) return false; r.pend = { pid, ms: now - r.tStart, ends: now + 20000 }; return true;
    case 'hfin': if (S.phase !== 'hplay' || !r.pend || r.pend.pid !== pid) return false; hdFinishTurn(!!d.ok, r.pend.ms, d.ok ? '' : 'wrong'); return true;
    case 'hgive': if (!turn || now < r.tStart) return false; hdFinishTurn(false, r.limit, 'gave'); return true;
  }
  return false;
}
function hdPerk(pid, d){
  const S = H.S, r = S.r, id = String(d.id), P0 = PERKS[id];
  const no = msg => fxTo(pid, { kind: 'perkno', id, msg });
  if (!P0 || !r || r.kind !== 'heads' || !r.players.includes(pid)) return no("You can only use perks during a round you're playing in.");
  if (P0.g !== 'heads') return no(`${P0.e} ${P0.n} only works in Suspicious Beans rounds.`);
  if (!P0.ph.includes(S.phase)) return no(`${P0.e} ${P0.n} can't be used right now.`);
  if (r.perks[pid]) return no('Only one perk per round! 🙅');
  if (r.res[pid]) return no('Your turn is already over.');
  if (!ownsPerk(pid, id)) return no("You don't have that perk in this lobby.");
  const c = HD_CH[r.cast[pid]], name = S.players[pid].name, hints = r.hints[pid] || (r.hints[pid] = []);
  let priv = null, pub = null;
  switch (id) {
    case 'hletter': {
      const bare = c.n.replace(/^the\s+/i, ''), L = bare[0].toUpperCase(), the = bare !== c.n;
      priv = `Your character’s name starts with <b>${esc(L)}</b>${the ? ' (not counting “The”)' : ''}.`; hints.push(`🔤 Starts with “${L}”`); break;
    }
    case 'hcount': {
      const w = c.n.split(/\s+/).length, l = c.n.replace(/[^A-Za-z0-9]/g, '').length;
      priv = `Your character’s name is <b>${w} word${w > 1 ? 's' : ''}</b>, ${l} letters in total.`; hints.push(`🔢 ${w} word${w > 1 ? 's' : ''}, ${l} letters`); break;
    }
    case 'hsrc': priv = `Your character is from <b>${SRC_LABEL[c.src]}</b>.`; hints.push(`🎬 From ${SRC_LABEL[c.src]}`); break;
    case 'hclue2': {
      const g = r.groups[r.grp[pid]], opts = c.traits.filter(t => !g || t !== g.t);
      if (opts.length) { const t = pick(opts); priv = `Bonus clue: think of characters that <b>${esc(hdTrait(t))}</b>. Yours is one of them.`; hints.push(`🧩 Also: ${hdTrait(t)}`); }
      else { priv = `Bonus clue: your character is from <b>${SRC_LABEL[c.src]}</b>.`; hints.push(`🧩 From ${SRC_LABEL[c.src]}`); }
      break;
    }
    case 'hhead': r.bonus[pid] = (r.bonus[pid] || 0) + 10; pub = `⏪ ${name} used HEAD START! −10s`; break;
    case 'hrewind': r.bonus[pid] = (r.bonus[pid] || 0) + 25; pub = `⏮️ ${name} used BIG REWIND! −25s`; break;
    case 'hhalf': r.half[pid] = 1; pub = `⌛ ${name} used TIME WARP! Their time gets cut in half!`; break;
    default: return no('Unknown perk.');
  }
  r.perks[pid] = id; takePerk(pid, id);
  fxTo(pid, { kind: 'perkok', id, msg: priv });
  if (pub) fxAll({ kind: 'toast', msg: pub, big: true, sound: 'boing' });
  else fxAll({ kind: 'toast', msg: '👀 Someone just used a sneaky perk…' });
  queueBroadcast();
}
/* what each player may see: online you see everyone but yourself; same room you only get your own (for your forehead) */
function hdView(v, pid){
  const S = H.S, r = S.r, ph = S.phase, inR = r.players.includes(pid);
  const R = v.r = { kind: 'heads', n: r.n, level: r.level, room: r.room, order: r.order, ti: r.ti, tStart: r.tStart, tEnds: r.tEnds, limit: r.limit,
                    last: r.last, pend: r.pend ? { pid: r.pend.pid, ms: r.pend.ms } : null, qa: r.qa, pen: r.pen, grp: r.grp,
                    groups: r.groups.map(g => ({ ids: g.ids, t: hdTrait(g.t), people: g.ids.some(id => HD_CH[r.cast[id]].src === 'person') })), cast: {}, res: {} };
  if (ph === 'hclue') R.ends = r.clueEnds;
  for (const id of r.players) {
    if (r.res[id]) R.res[id] = { ok: r.res[id].ok, t: hdFinal(r, id) };
    const show = ph === 'hres' || !!r.res[id] || (inR && (r.room ? id === pid : id !== pid));
    if (show) R.cast[id] = hdCh(r.cast[id]);
  }
  if (ph === 'hclue') v.players.forEach(o => { o.rdy = !!r.ready[o.pid]; });
  if (inR) { v.me.perk = r.perks[pid] || null; v.me.ready = !!r.ready[pid]; v.me.hints = r.hints[pid] || []; }
  if (ph === 'hres') { R.rv = r.rv; v.me.drop = r.drops[pid] || null; v.me.starGain = (r.stars && r.stars[pid]) || 0; }
}

/* =====================================================================
   CLIENT
   ===================================================================== */
const hdKey = () => V.code + ':' + V.round;
const hdLive = () => V && V.r && hostNow() >= V.r.tStart;
const hdTurnPid = () => V.r.order[V.r.ti];
// sunburst colours for the forehead screen: your bean's colour and a darker shade of it
function hdBg(){
  const c = COLORS[validAv(ME.av).c], n = parseInt(c.slice(1), 16);
  const dk = [n >> 16, (n >> 8) & 255, n & 255].map(x => Math.round(x * .68).toString(16).padStart(2, '0')).join('');
  return `--c1:${c};--c2:#${dk}`;
}
const HD_SRC_COL = { game: '#ff5fb0', film: '#ffb020', tv: '#2fe0ff', book: '#7ddc7d', comic: '#ff6b5b', anime: '#b58cff', myth: '#ffd84a', toy: '#ff9a4a' };
const HD_SRC_TAG = { game: '🎮 GAME', film: '🎬 MOVIE', tv: '📺 TV', book: '📚 BOOK', comic: '💥 COMIC', anime: '🌸 ANIME', myth: '✨ LEGEND', toy: '🧸 TOY' };
// entering a Bean Heads lobby: load its fonts, and (host only) the pictures
HD_SRC_COL.person = '#f7b8d4';
HD_SRC_TAG.person = '🌟 FAMOUS PERSON';
function hdEnter(){
  hdFonts();
  if (isHostDev()) Promise.all([hdPackLoad(), hdSiteLoad()]).then(() => { hdPkCount(); if (H.S) queueBroadcast(); });
}
// Bean Heads has its own fonts; only fetch them when this game is actually on screen
function hdFonts(){
  if (document.getElementById('hdFonts')) return;
  const l = document.createElement('link'); l.id = 'hdFonts'; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Bungee&family=Fredoka:wght@600;700&display=swap';
  document.head.appendChild(l);
}
// is this phone showing the full-screen forehead view right now?
function hdFore(){
  if (!V || !V.r || V.r.kind !== 'heads' || !V.r.room || !V.me || !V.me.inR || !inRoom()) return false;
  if (V.phase === 'hplay' && V.r.pend && V.r.pend.pid === ME.pid) return true;
  return (V.phase === 'hclue' || V.phase === 'hplay') && (UI.hReady === hdKey() || UI.hCd === hdKey());
}
function hdScreenKey(base){
  const v = V, r = v.r, k = hdKey(), f = `${UI.hReady === k}|${UI.hCd === k}`;
  if (v.phase === 'hclue') return `${base}|${r.room}|${!!v.me.ready}|${f}`;
  if (v.phase === 'hplay') return `${base}|${r.room}|${r.ti}|${hdLive()}|${r.pend ? r.pend.pid : ''}|${f}|${!!r.res[ME.pid]}`;
  if (v.phase === 'hres') return base + '|' + r.rv.at;
  return base;
}
function hdFit(txt, maxPx, hFrac){
  const len = Math.max(1, [...txt].length), longest = Math.max(1, ...txt.split(/\s+/).map(w => [...w].length));
  const W = Math.min(innerWidth, 1100) - 40, Hh = Math.max(90, innerHeight * hFrac);
  return Math.round(Math.max(22, Math.min(maxPx, W / (0.8 * longest), Math.sqrt(0.5 * W * Hh / (0.85 * len)))));
}
function hdClueHTML(small){
  const r = V.r, g = r.groups[r.grp[ME.pid]]; if (!g) return '';
  const mates = g.ids.filter(id => id !== ME.pid);
  const lead = g.people ? (mates.length > 1 ? `All ${mates.length + 1} identities` : 'Both identities') : (mates.length > 1 ? `All ${mates.length + 1} of your characters` : 'Both your characters');
  return `<p${small ? ' class="small"' : ' style="font-size:18px"'}>🤝 Linked with <b>${mates.map(id => esc(P(id).name)).join(' & ')}</b></p>
    <div class="clue${small ? ' sm' : ''}">${lead} <b>${esc(g.t)}</b></div>`;
}
function hdHintsHTML(){ const hs = (V.me && V.me.hints) || []; return hs.length ? `<div class="hints">${hs.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div>` : ''; }
function hdClockHTML(cls){
  const r = V.r, tp = hdTurnPid(); if (!tp) return '';
  if (r.pend) return `<div class="timer ${cls || ''}">⏸ ${fmtMs(r.pend.ms + (r.pen[tp] || 0) * 1000)}</div>`;
  return `<div class="timer ${cls || ''}" data-from="${r.tStart - (r.pen[tp] || 0) * 1000}" data-tend="${r.tEnds}"></div>`;
}
function hdTurnsHTML(){
  const r = V.r;
  return r.order.map((id, i) => {
    const res = r.res[id], now = V.phase === 'hplay' && i === r.ti && !res;
    return `<span class="chip ${res ? 'done' : now ? 'now' : ''}">${res ? (res.ok ? '✅' : '😅') : now ? '🎤' : '⏳'} ${esc(P(id).name)}${id === ME.pid ? ' (you)' : ''}${res && res.ok ? ' · ' + fmtMs(res.t) : ''}</span>`;
  }).join('');
}
function hdCardHTML(pid, o = {}){
  const r = V.r, c = r.cast[pid], p = P(pid), res = r.res[pid], me = pid === ME.pid;
  return `<div class="hcard${me && !c ? ' me' : ''}${o.turn ? ' turn' : ''}${o.big ? ' big' : ''}"${c ? ` style="--src:${HD_SRC_COL[c.s] || '#3a4bb8'}"` : ''}>${res ? `<span class="chip hr">${res.ok ? '✅ ' + fmtMs(res.t) : '😅'}</span>` : ''}${c ? `<span class="hsrc">${HD_SRC_TAG[c.s] || ''}</span>` : ''}
    <div class="he${c && c.img ? ' pic' : ''}">${c ? hdFace(c) : '?'}</div><div class="hn">${c ? esc(c.n) : me ? 'You' : '???'}</div><div class="hf">${c ? (c.f === c.n ? '' : esc(c.f)) : me ? 'that’s you, no peeking!' : ''}</div>
    <div class="who">${beanSVG(p.av)}<span>${esc(p.name)}${me ? ' (you)' : ''}</span></div></div>`;
}
function hdGridHTML(){ const tp = V.phase === 'hplay' ? hdTurnPid() : null; return V.r.order.map(pid => hdCardHTML(pid, { turn: pid === tp })).join(''); }
function hdFeedHTML(){
  const r = V.r, tp = hdTurnPid(), canAns = V.me.inR && tp !== ME.pid;
  const LAB = { y: '✅ Yes', n: '❌ No', m: '🤷 Sort of' };
  const items = r.qa.slice().reverse().map(it => {
    if (it.g != null) return `<div class="qa bad">❌ Guessed “${esc(it.g)}”, nope! <span class="muted">(+10s)</span></div>`;
    const who = { y: [], n: [], m: [] }; Object.entries(it.a).forEach(([p, a]) => who[a] && who[a].push(P(p).name));
    const mine = it.a[ME.pid];
    const as = ['y', 'n', 'm'].map(a => canAns
      ? `<button class="ab${mine === a ? ' on' : ''}" data-qa="${it.id}" data-a="${a}">${LAB[a]}${who[a].length ? ' · ' + who[a].length : ''}</button>`
      : (who[a].length ? `<span class="ab">${LAB[a]} · ${who[a].map(esc).join(', ')}</span>` : '')).join('');
    return `<div class="qa"><div class="q">❓ ${esc(it.q)}</div><div class="as">${as || '<span class="small muted">waiting for answers…</span>'}</div></div>`;
  });
  return items.length ? items.join('') : `<p class="small muted center">${tp === ME.pid ? 'Ask your first yes/no question!' : 'No questions yet…'}</p>`;
}
function hdBindFeed(){ $$('#hfeed [data-qa]').forEach(b => b.onclick = () => { send({ t: 'hans', id: +b.dataset.qa, a: b.dataset.a }); sfx('click'); }); }
function hdWaitNote(){ const me = V.me; return me.wait ? 'You joined mid-round — you’re in the next one!' : me.spec ? '' : V.isHost && !V.set.hostPlays ? 'You’re just hosting this round.' : 'Sit tight.'; }

/* 3-2-1 before the character appears, so you can get the phone onto your forehead without seeing it */
function hdCountdown(){
  const k = hdKey(); if (UI.hCd === k || UI.hReady === k) return;
  UI.hCd = k; send({ t: 'hready' }); vib(40);
  lastKey = ''; render();
  let n = 3;
  const step = () => {
    if (UI.hCd !== k) return;
    if (n > 0) { const el = $('#hCd'); if (el) { el.textContent = n; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); } sfx('tick'); n--; setTimeout(step, 1000); }
    else { UI.hCd = null; UI.hReady = k; sfx('boing'); vib(90); lastKey = ''; render(); }
  };
  step();
}

/* ---------- clue phase ---------- */
function drawHClue(){
  const r = V.r, me = V.me;
  if (hdFore()) return hdDrawFore();
  let h = roundBanner();
  if (me.inR) {
    h += `<div class="card center"><div class="lbl">🧠 Your secret clue</div>${hdClueHTML()}${hdHintsHTML()}`;
    if (r.room) h += `<p>Next, your phone goes on your forehead, screen facing <b>out</b>. Everyone else will see your character. You won’t. 🙈</p>
        <p class="small muted">Take turns asking yes/no questions out loud. Your timer only runs on your turn. Fastest correct guess wins!</p>
        <button class="btn pink big" id="hReady">📱 Ready — put it on my forehead</button>`;
    else h += `<p>You can see everyone’s character except <b>your own</b>. On your turn, ask yes/no questions and type your guess. Your timer only runs on your turn. Fastest wins!</p>
        ${me.ready ? '<p class="accent"><b>✅ Ready! Waiting for the others…</b></p>' : '<button class="btn pink big" id="hReady">✅ Got it</button>'}`;
    h += `<div class="timer" data-ends="${r.ends}"></div></div>`;
    if (!r.room) h += `<div class="card"><h3>👀 Everyone’s characters</h3><div class="hgrid" id="hgrid"></div></div>`;
  } else {
    h += `<div class="card center"><div class="big-emoji wiggle">🧠</div><h2>Everyone’s reading their secret clue…</h2><p class="muted">${hdWaitNote()}</p><div class="timer big" data-ends="${r.ends}"></div></div>`;
  }
  h += `<div class="card"><h3>Who’s ready? <span id="doneCount" class="muted"></span></h3><div id="plist" class="plist" style="margin-top:8px"></div></div>`;
  $('#app').innerHTML = h;
  const b = $('#hReady');
  if (b) b.onclick = () => { sfx('pop'); if (r.room) hdCountdown(); else send({ t: 'hready' }); };
}
function patchHClue(){
  const inR = V.players.filter(p => p.inR), n = inR.filter(p => p.rdy).length;
  if ($('#doneCount')) $('#doneCount').textContent = `${n}/${inR.length}`;
  if ($('#plist')) $('#plist').innerHTML = inR.map(p => plHTML(p, { tick: p.rdy })).join('');
  if ($('#hgrid')) $('#hgrid').innerHTML = hdGridHTML();
  if ($('#hWaitN')) $('#hWaitN').textContent = `${n}/${inR.length} ready`;
}

/* ---------- same room: the forehead screen ---------- */
function hdDrawFore(){
  const r = V.r, k = hdKey(), c = r.cast[ME.pid] || { n: '???', e: '❓', f: '' };
  const wrap = inner => { $('#app').innerHTML = `<div class="fore" style="${hdBg()}">${inner}</div>`; };
  if (UI.hCd === k) {
    wrap(`<div class="ftop">📱 Onto your forehead! Screen facing OUT</div><div class="cd" id="hCd">3</div><div class="ff">🙈 no peeking</div>`);
    return;
  }
  const tp = V.phase === 'hplay' ? hdTurnPid() : null, mine = tp === ME.pid, done = r.res[ME.pid];
  if (r.pend && r.pend.pid === ME.pid) {   // you tapped "I got it": the clock is stopped, now check
    wrap(`<div class="ftop">⏸ Clock stopped at ${fmtMs(r.pend.ms)}</div><div class="ff">You were…</div><div class="fe${c.img ? ' pic' : ''}">${hdFace(c)}</div>
      <div class="fn" style="font-size:${hdFit(c.n, 120, .2)}px">${esc(c.n)}</div>${c.f === c.n ? '' : `<div class="ff">${esc(c.f)}</div>`}
      <div class="ff"><b>Did you say it right?</b></div>
      <div class="acts"><button class="btn mint big" id="hYes">✅ Yes — Finish</button><button class="btn white" id="hNo">😅 No, I was wrong</button></div>`);
    $('#hYes').onclick = () => { send({ t: 'hfin', ok: true }); sfx('fanfare'); };
    $('#hNo').onclick = () => { send({ t: 'hfin', ok: false }); sfx('sad'); };
    return;
  }
  let top;
  if (V.phase === 'hclue') top = `⏳ Waiting for everyone… <span id="hWaitN"></span>`;
  else if (!tp) top = '🏁 All done!';
  else if (r.pend) top = `⏸ ${esc(P(r.pend.pid).name)} is checking… ${hdClockHTML('fclock')}`;
  else if (!hdLive()) top = `Next up: <b>${mine ? 'YOU' : esc(P(tp).name)}</b> ${hdClockHTML('fclock')}`;
  else top = `🎤 ${mine ? 'YOUR TURN!' : esc(P(tp).name) + '’s turn'} ${hdClockHTML('fclock')}`;
  const sub = done ? `<div class="ff">${done.ok ? `✅ You got it in ${fmtMs(done.t)}` : '😅 Not this time'}</div>` : '';
  const acts = mine && hdLive() && !r.pend && !done
    ? `<div class="acts"><button class="btn mint big" id="hGot">✅ I got it!</button><button class="btn white sm" id="hGive">🏳️ Give up</button></div>` : '';
  wrap(`<div class="ftop">${top}</div><div class="fe${c.img ? ' pic' : ''}">${hdFace(c)}</div><div class="fn" style="font-size:${hdFit(c.n, c.img ? 120 : 170, c.img ? .14 : acts ? .2 : .26)}px">${esc(c.n)}</div>${c.f === c.n ? '' : `<div class="ff">${esc(c.f)}</div>`}${sub}${acts}`);
  if ($('#hGot')) $('#hGot').onclick = () => { send({ t: 'hgot' }); sfx('ding'); vib(60); };
  if ($('#hGive')) $('#hGive').onclick = async () => { if (await ask('Give up?', 'Your turn ends and you won’t score this round.', '🏳️ Give up', 'Keep going')) send({ t: 'hgive' }); };
  patchHClue();
}

/* ---------- turns ---------- */
function drawHPlay(){
  const r = V.r, me = V.me, tp = hdTurnPid(), mine = tp === ME.pid, live = hdLive();
  if (me.inR && r.room) {
    if (hdFore()) return hdDrawFore();
    $('#app').innerHTML = roundBanner() + `<div class="card center"><div class="big-emoji">📱</div><h2>Phone on forehead time!</h2>${hdClueHTML()}${hdHintsHTML()}
      <p>Tap Ready, then put your phone on your forehead with the screen facing <b>out</b>.</p><button class="btn pink big" id="hReady">📱 Ready</button></div>
      <div class="card center"><div class="turns" id="hturns"></div></div>`;
    $('#hReady').onclick = () => { sfx('pop'); hdCountdown(); };
    patchHPlay();
    return;
  }
  const who = mine ? 'YOUR TURN!' : tp ? `${esc(P(tp).name)}’s turn` : '';
  let h = `<div class="card center"><div class="lbl">${live ? '🎤 Now guessing' : '⏳ Next up'}</div><h2>${live ? who : (mine ? 'You’re up next — get ready!' : who.replace('’s turn', ''))}</h2>${hdClockHTML('big')}
    <p class="small muted">Turn limit ${fmtTime(Math.round(r.limit / 1000))} · your stopwatch only runs on your turn</p><div class="turns" id="hturns"></div></div>`;
  if (r.room) {
    h += `<div class="card center"><div class="big-emoji wiggle">🤔</div><p>Phones on foreheads! ${tp ? `<b>${esc(P(tp).name)}</b> asks yes/no questions out loud.` : ''}</p><p class="small muted">${hdWaitNote()}</p></div>`;
  } else {
    if (mine && live) {
      h += `<div class="card">${hdClueHTML(true)}${hdHintsHTML()}
        <div class="lbl" style="margin-top:10px">Ask a yes/no question</div>
        <div class="row"><input id="hq" class="grow" maxlength="90" placeholder="e.g. Am I an animal?" autocomplete="off"><button class="btn blue" id="hqBtn">Ask</button></div>
        <div class="lbl" style="margin-top:12px">Know who you are?</div>
        <div class="row"><input id="hg" class="grow" maxlength="40" placeholder="Type your guess…" autocomplete="off"><button class="btn pink" id="hgBtn">Guess</button></div>
        <p class="small muted">Small typos are OK. Wrong guesses add 10 seconds.</p>
        <button class="btn sm white" id="hGive">🏳️ Give up</button></div>`;
    } else if (mine) {
      h += `<div class="card center">${hdClueHTML(true)}${hdHintsHTML()}<p class="small muted">When the countdown ends, ask questions and type your guess.</p></div>`;
    } else if (tp && r.cast[tp]) {
      h += `<div class="card center"><div class="lbl">${esc(P(tp).name)} is trying to work out who they are</div><div class="hgrid one">${hdCardHTML(tp, { big: true })}</div>
        <p class="small">Answer their questions honestly below. ✅ ❌ 🤷</p></div>`;
    }
    h += `<div class="card"><h3>💬 Questions & guesses</h3><div class="feed" id="hfeed"></div></div>
      <div class="card"><h3>👀 Characters</h3><div class="hgrid" id="hgrid"></div></div>`;
  }
  $('#app').innerHTML = h;
  const q = $('#hq'), g = $('#hg');
  if (q) {
    const ask1 = () => { const t = q.value.trim(); if (!t) { q.focus(); return; } if (send({ t: 'hask', q: t })) { q.value = ''; sfx('pop'); } q.focus(); };
    const guess = () => { const t = g.value.trim(); if (!t) { g.focus(); return; } if (send({ t: 'hguess', g: t })) { g.value = ''; sfx('click'); } };
    $('#hqBtn').onclick = ask1; q.onkeydown = e => { if (e.key === 'Enter') ask1(); };
    $('#hgBtn').onclick = guess; g.onkeydown = e => { if (e.key === 'Enter') guess(); };
  }
  if ($('#hGive')) $('#hGive').onclick = async () => { if (await ask('Give up?', 'Your turn ends and you won’t score this round.', '🏳️ Give up', 'Keep going')) send({ t: 'hgive' }); };
  patchHPlay();
}
function patchHPlay(){
  if ($('#hturns')) $('#hturns').innerHTML = hdTurnsHTML();
  if ($('#hfeed')) { $('#hfeed').innerHTML = hdFeedHTML(); hdBindFeed(); }
  if ($('#hgrid')) $('#hgrid').innerHTML = hdGridHTML();
}

/* ---------- results ---------- */
function drawHRes(){
  const r = V.r, rv = r.rv, me = V.me, myD = rv.deltas[ME.pid], win = rv.rank.find(x => x.ok);
  let h = `<div class="card center"><div class="lbl">Round ${r.n} results</div>${win
    ? `<div class="big-emoji">🏆</div><h2>${esc(P(win.pid).name)}${win.pid === ME.pid ? ' (YOU!)' : ''} wins!</h2><p>Worked out <b>${hdThumb(win.c)}${esc(win.c.n)}</b> in <b class="accent" style="font-size:22px">${fmtMs(win.t)}</b></p>`
    : '<div class="big-emoji">🤯</div><h2>Nobody got it!</h2><p>Those were some tough ones.</p>'}</div>`;
  if (myD != null) {
    const n = me.stars || 0, gain = me.starGain || 0;
    h += `<div class="card center"><div class="lbl">Your round</div><div class="pts">+${myD}</div>
      <div style="margin-top:10px"><div class="lbl">Loot meter</div><div class="stars">${'⭐'.repeat(n)}${'☆'.repeat(Math.max(0, 3 - n))}</div>
      <div class="small">${gain ? '+1 ⭐ for winning! ' : 'Win a round to earn a ⭐. '}${me.drop ? 'You found loot! 🎁' : `${3 - n} more ⭐ until a guaranteed loot box`}</div></div></div>`;
  }
  if (me.drop) h += `<div class="card center" id="lootCard"><div class="loot"><button class="lootbox" id="lootBtn">🎁</button><b>You found loot! Tap to open</b></div></div>`;
  if (rv.dare) h += `<div class="card dare center"><div class="lbl">🎲 Dare time for</div><h2>${esc(P(rv.dare.pid).name)}${rv.dare.pid === ME.pid ? ' (YOU 😬)' : ''}</h2><p class="dtext">${esc(rv.dare.text)}</p></div>`;
  let k = 0;
  h += `<div class="card"><h3>⏱ Fastest heads</h3><div class="scores">${rv.rank.map(x => {
    const p = P(x.pid), notes = [x.pen ? `+${x.pen}s wrong guesses` : '', x.bonus ? `−${x.bonus}s perk` : '', x.half ? '⌛ halved' : ''].filter(Boolean).join(' · ');
    return `<div class="srow"><div class="rk">${x.ok ? (++k === 1 ? '🏆' : k) : '😅'}</div>${beanSVG(p.av)}<div><b>${esc(p.name)}</b>${x.pid === ME.pid ? ' <span class="muted small">(you)</span>' : ''}<div class="small">${hdThumb(x.c)}${esc(x.c.n)}</div>${notes ? `<div class="small muted">${notes}</div>` : ''}</div>
      <div class="pt">${x.ok ? fmtMs(x.t) : '—'}${rv.deltas[x.pid] ? `<span class="d">+${rv.deltas[x.pid]}</span>` : ''}</div></div>`;
  }).join('')}</div></div>`;
  const chOf = pid => { const x = rv.rank.find(y => y.pid === pid); return x ? `${hdThumb(x.c)}${esc(x.c.n)}` : '?'; };
  h += `<div class="card"><h3>🤝 The links</h3>${rv.groups.map(g => `<p><b>${g.ids.map(id => `${esc(P(id).name)} (${chOf(id)})`).join(' + ')}</b><br><span class="small">${g.ids.length > 2 ? 'All of them' : 'Both'} ${esc(g.t)}</span></p>`).join('')}</div>`;
  if (rv.awards.length) h += `<div class="card"><h3>🏅 Awards</h3><div class="awards">${rv.awards.map(a => `<div class="aw">${beanSVG(P(a.pid).av)}<div><b>${a.e} ${a.t}</b><div class="small muted">${esc(P(a.pid).name)}</div></div></div>`).join('')}</div></div>`;
  h += `<div class="card"><h3>🏆 Scores</h3>${scoreHTML(rv.deltas)}</div>`;
  if (V.isHost) h += `<button class="btn big pink" id="nextBtn">▶ Next round — Level ${V.nextLevel} ${lvlEmoji(V.nextLevel)}</button>
    <div class="row" style="margin-top:12px"><button class="btn grow white" id="lobbyBtn">🏠 Back to lobby</button><button class="btn grow red" id="endBtn2">🛑 End lobby</button></div>`;
  else h += `<p class="center muted">⏳ Waiting for the host to start the next round…</p>`;
  $('#app').innerHTML = h;
  bindAfter();
  const fresh = hostNow() - rv.at < 6000;
  if (fresh) { if (win && win.pid === ME.pid) { sfx('fanfare'); confetti(200); } else if (win) { sfx('ding'); confetti(50); } else sfx('sad'); }
  hdClaim();
}
function hdClaim(){
  const k = V.code + ':' + V.round; if (UI.claimed.includes(k)) return;
  UI.claimed.push(k); LS.set('claimed', UI.claimed.slice(-200));
  if (V.me.inR) { const st = LS.get('stats', { g: 0, w: 0, i: 0 }), w = V.r.rv.rank.find(x => x.ok); st.g++; if (w && w.pid === ME.pid) st.w++; LS.set('stats', st); }
  renderDock();
}

/* ---------- lobby settings ---------- */
function hdSettingsHTML(){
  const s = V.set, t = s.hturn || 2;
  return `<div class="card" id="settings"><h3>⚙️ Game settings</h3>
  <div class="lbl">Where are you playing?</div>
  <div class="seg" id="sRoom"><button data-v="1">🛋️ Same room</button><button data-v="0">🌍 Online</button></div>
  <p class="small muted" id="roomHint" style="margin:4px 0 12px"></p>
  <div class="sgrid">
    <label>⏱ Time limit per turn<select id="sTurn">${[1,2,3,4,5].map(m => `<option value="${m}" ${t == m ? 'selected' : ''}>${m} minute${m > 1 ? 's' : ''}</option>`).join('')}</select></label>
    <label>📈 Difficulty now<select id="sLvl">${[1,2,3,4,5].map(l => `<option value="${l}" ${V.level == l ? 'selected' : ''}>Level ${l} — ${lvlName(l)} ${lvlEmoji(l)}</option>`).join('')}</select></label>
    <label>⬆️ Level up every<select id="sEvery">${[1,2,3].map(n => `<option value="${n}" ${s.every == n ? 'selected' : ''}>${n} round${n > 1 ? 's' : ''}</option>`).join('')}</select></label>
  </div>
  <button type="button" class="btn full blue" id="pkBtn" style="margin-top:12px">🖼️ Picture pack · <span id="pkN">${hdPicSet().size}</span> pictures</button>
  <p class="small muted">Every Bean Heads identity has a real picture. Add more in the picture pack.</p>
  <label class="tog"><input type="checkbox" id="sDares" ${s.dares ? 'checked' : ''}> 🎲 Slowest bean gets a dare</label>
  <label class="tog"><input type="checkbox" id="sPlay" ${s.hostPlays ? 'checked' : ''}> 🎮 I'm playing too (I get zero secret info — same screen as everyone)</label>
  </div>`;
}
const HD_ROOM_HINT = { 1: 'Everyone puts their phone on their forehead. Your phone shows YOUR character to everyone else. Ask questions out loud.', 0: 'You see everyone’s character except your own. Ask questions and type guesses on your phone. Great for video calls.' };

/* ---------- events, timers ---------- */
function hdOnView(prev, v){
  const r = v.r; if (!r || r.kind !== 'heads') return;
  const same = prev && prev.round === v.round && prev.r && prev.r.kind === 'heads', pr = same ? prev.r : null;
  const newPhase = !prev || prev.phase !== v.phase || prev.round !== v.round;
  if (newPhase && v.phase === 'hclue') {
    sfx('whoosh'); vib(60);
    if (r.level > UI.lastLevel) setTimeout(() => { toast(`⬆️ LEVEL ${r.level}! ${lvlName(r.level)} ${lvlEmoji(r.level)}`, true); sfx('fanfare'); }, 300);
    UI.lastLevel = r.level;
  }
  if (v.phase === 'hplay' && (newPhase || (pr && pr.ti !== r.ti))) {
    const tp = r.order[r.ti];
    if (tp === ME.pid) { vib([120, 60, 120]); setTimeout(() => toast('🎤 You’re up next!', true), r.last ? 1600 : 0); }
    else sfx('ding');
  }
  if (pr && r.last && (!pr.last || pr.last.at !== r.last.at)) {
    const L = r.last, nm = L.pid === ME.pid ? 'You' : P(L.pid).name, c = r.cast[L.pid], ch = c ? ` ${c.n}` : '';
    if (L.ok) { toast(`🎉 ${nm} got it in ${fmtMs(L.t)}!${ch}`, true); sfx('fanfare'); confetti(L.pid === ME.pid ? 160 : 50); }
    else { toast(`${{ time: '⌛ Time’s up!', away: '📴 Skipped (offline)', skip: '⏭ Skipped', gave: '🏳️ Gave up', wrong: '😅 Not quite' }[L.why] || '😅'} ${nm === 'You' ? 'You were' : nm + ' was'}${ch || ' …'}`, true); sfx('sad'); }
  }
}
function hdTicker(now){
  $$('[data-from]').forEach(el => {
    const ms = now - +el.dataset.from, tend = +el.dataset.tend || 0;
    if (ms < 0) { el.textContent = '⏳ ' + Math.ceil(-ms / 1000); el.classList.remove('hurry'); return; }
    el.textContent = '⏱ ' + fmtMs(Math.floor(ms / 1000) * 1000);
    el.classList.toggle('hurry', !!tend && tend - now <= 10000 && tend > now);
  });
  if (!inRoom() || !V || V.mode !== 'heads' || !V.r || V.r.kind !== 'heads') return;
  if (screenKey() !== lastKey) render();           // e.g. the countdown finished -> unlock the turn
  if (V.phase === 'hplay' && !V.r.pend) {
    const pre = Math.ceil((V.r.tStart - now) / 1000), left = Math.ceil((V.r.tEnds - now) / 1000);
    const s = pre > 0 ? 'p' + pre : left <= 5 && left > 0 ? 'l' + left : null;
    if (s && pre <= 3 && s !== UI.lastTick) { UI.lastTick = s; sfx('tick'); }
  }
}
let hdRz = null;
addEventListener('resize', () => { clearTimeout(hdRz); hdRz = setTimeout(() => { if (hdFore() && !UI.hCd) { lastKey = ''; render(); } }, 250); });

/* =====================================================================
   PICTURES — real character pictures, two ways:
   1) Picture pack: the host picks images on their own phone. They're shrunk,
      kept in this browser only (IndexedDB), and sent over the game link only
      to players in the lobby who are allowed to see that character.
   2) Site folder: image files in /pics named after a character are used
      automatically (the owner decides what goes there).
   ===================================================================== */
UI.hImgs = {};
const HD_PACK = { map: {}, ver: {}, loaded: null };
const HD_SITE = { map: {}, loaded: null };
const HD_SENT = new WeakMap();
const HD_BY_NAME = {}; HD_CH.forEach(c => { HD_BY_NAME[c.n] = c; });
const HD_IMG_EXT = /\.(jpe?g|png|webp|gif|avif|svg)$/i;

function hdDb(){
  return hdDb.p || (hdDb.p = new Promise((res, rej) => {
    const q = indexedDB.open('sbeans-pics', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('pics');
    q.onsuccess = () => res(q.result);
    q.onerror = () => { hdDb.p = null; rej(q.error); };
  }));
}
function hdStore(mode, fn){
  return hdDb().then(db => new Promise((res, rej) => {
    const tx = db.transaction('pics', mode), req = fn(tx.objectStore('pics'));
    tx.oncomplete = () => res(req && req.result);
    tx.onerror = tx.onabort = () => rej(tx.error);
  }));
}
function hdPackLoad(){
  return HD_PACK.loaded || (HD_PACK.loaded = hdDb().then(db => new Promise(res => {
    const map = {}, cur = db.transaction('pics', 'readonly').objectStore('pics').openCursor();
    cur.onsuccess = () => { const k = cur.result; if (!k) { HD_PACK.map = Object.assign(map, HD_PACK.map); return res(); } const c = HD_BY_NAME[k.key]; if (c && typeof k.value === 'string') map[c.i] = k.value; k.continue(); };
    cur.onerror = () => res();
  })).catch(() => {}));
}
// Which files are in the site's pics/ folder? Read pics/list.json AND, on GitHub Pages, ask GitHub too,
// so a picture uploaded on github.com shows up without editing list.json. Both run at once; list.json wins
// if a character is in both, and if GitHub is slow, rate-limited or offline, list.json still works on its own.
function hdPicsApi(){
  const gh = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i), repo = location.pathname.split('/').filter(Boolean)[0];
  return gh && repo ? `https://api.github.com/repos/${gh[1]}/${repo}/contents/pics` : '';
}
function hdSiteLoad(){
  return HD_SITE.loaded || (HD_SITE.loaded = (async () => {
    const getJSON = async (url, opt, ms) => {
      const ac = typeof AbortController === 'function' ? new AbortController() : null, t = ac && setTimeout(() => ac.abort(), ms);
      try { const r = await fetch(url, Object.assign({}, opt, ac ? { signal: ac.signal } : {})); return r.ok ? await r.json() : null; }
      catch (e) { return null; } finally { if (t) clearTimeout(t); }
    };
    const add = names => names.filter(n => HD_IMG_EXT.test(n)).forEach(n => { const c = hdMatchFile(n); if (c && !HD_SITE.map[c.i]) HD_SITE.map[c.i] = 'pics/' + encodeURIComponent(n); });
    const api = hdPicsApi();
    const fromGh = api ? getJSON(api, {}, 6000) : null;
    // list.json first: the game can deal as soon as it arrives, and its pictures win over GitHub's list
    const list = await getJSON('pics/list.json', { cache: 'no-cache' }, 8000);
    if (Array.isArray(list)) add(list.map(String));
    if (fromGh) {
      const ghDone = fromGh.then(gh => {
        if (Array.isArray(gh)) add(gh.filter(f => f && f.type === 'file' && typeof f.name === 'string').map(f => f.name));
        hdPkCount(); if (H.S) queueBroadcast();
      });
      if (!Array.isArray(list) || !list.length) await ghDone;   // no list.json: GitHub's list is all there is, so wait for it
    }
  })());
}
// "Sonic.jpg", "judy-hopps (1).png", "SpongeBob_SquarePants.webp" -> the character
function hdMatchFile(name){
  const base = String(name).replace(/\.[a-z0-9]+$/i, '').replace(/\(\d+\)/g, ' ').replace(/[_+.\-]+/g, ' ').replace(/\s\d+\s*$/, ' ');
  const ns = hdNorm(base).replace(/ /g, ''); if (!ns) return null;
  return HD_CH.find(c => hdNorm(c.n).replace(/ /g, '') === ns)
      || HD_CH.find(c => c.acc.some(a => a.replace(/ /g, '') === ns))
      || HD_CH.find(c => hdMatch(base, c)) || null;
}
const hdImgRef = i => HD_PACK.map[i] ? '#' + i : (HD_SITE.map[i] || null);
const hdPicSet = () => new Set([...Object.keys(HD_PACK.map), ...Object.keys(HD_SITE.map)].map(Number));
function hdPkCount(){ const el = $('#pkN'); if (el) el.textContent = hdPicSet().size; }

/* the emoji, covered by the real picture once it has arrived */
function hdImgSrc(c){
  if (!c || !c.img) return '';
  if (c.img[0] !== '#') return c.img;
  const k = c.img.slice(1); return UI.hImgs[k] || (H.S && HD_PACK.map[k]) || '';
}
function hdFace(c){
  if (!c || !c.img) return '<span class="img-fallback on" aria-hidden="true">Picture unavailable</span>';
  const src = hdImgSrc(c), k = c.img[0] === '#' ? c.img.slice(1) : '';
  return `<span class="img-fallback" aria-hidden="true">Picture unavailable</span><img alt="${esc(c.n)}"${k ? ` data-k="${k}"` : ''}${src ? ` src="${esc(src)}"` : ''} onload="this.previousElementSibling.classList.remove('on')" onerror="this.removeAttribute('src');this.previousElementSibling.classList.add('on')">`;
}
const hdThumb = c => `<span class="hthumb${c && c.img ? ' pic' : ''}">${hdFace(c)}</span>`;

/* host: send pack pictures along with a view, only for characters that view shows (once per connection) */
function hdSendImgs(c, v){
  const cast = v.r && v.r.cast; if (!cast) return;
  let sent = HD_SENT.get(c); if (!sent) HD_SENT.set(c, sent = new Set());
  for (const id in cast) {
    const ref = cast[id] && cast[id].img; if (!ref || ref[0] !== '#') continue;
    const k = ref.slice(1), d = HD_PACK.map[k], tag = k + '.' + (HD_PACK.ver[k] || 0);
    if (!d || sent.has(tag)) continue;
    c.send({ t: 'img', k, d }); sent.add(tag);
  }
}
/* player: a picture arrived from the host */
function hdImg(k, d){
  if (typeof d !== 'string' || !/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(d) || d.length > 700000) return;
  k = String(k).replace(/\D/g, ''); if (!k) return;
  UI.hImgs[k] = d;
  $$(`img[data-k="${k}"]`).forEach(el => { el.src = d; });
}

/* shrink a picture so it's quick to send (max 360px, JPEG) */
async function hdShrink(file){
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
    const w0 = img.naturalWidth || 360, h0 = img.naturalHeight || 360, s = Math.min(1, 360 / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * s)), h = Math.max(1, Math.round(h0 * s));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
    return cv.toDataURL('image/jpeg', .82);
  } finally { URL.revokeObjectURL(url); }
}
async function hdImport(files, forceI, onStep){
  await hdPackLoad();
  const miss = [], added = [];
  for (let j = 0; j < files.length; j++) {
    const f = files[j]; if (onStep) onStep(j + 1, files.length);
    const c = forceI != null ? HD_CH[forceI] : hdMatchFile(f.name);
    if (!c) { miss.push(f.name); continue; }
    try {
      const d = await hdShrink(f);
      await hdStore('readwrite', s => s.put(d, c.n));
      HD_PACK.map[c.i] = d; HD_PACK.ver[c.i] = (HD_PACK.ver[c.i] || 0) + 1; added.push(c.n);
    } catch (e) { miss.push(f.name); }
  }
  return { added, miss };
}
async function hdPackDel(i){
  const c = HD_CH[i]; if (!c) return;
  await hdStore('readwrite', s => s.delete(c.n)); delete HD_PACK.map[i];
}

/* host: the picture pack screen */
async function hdPackSheet(){
  await Promise.all([hdPackLoad(), hdSiteLoad()]);
  const st = { q: '', f: 'all' };
  sheet(`<h2>🖼️ Picture pack</h2>
    <p class="small">Real pictures for Bean Heads. They stay on <b>this phone</b> and only go to the players in your lobby while you play. Nothing gets uploaded to the website.</p>
    <div class="card small center" id="pkStat" style="margin:10px 0"></div>
    <label class="btn full pink">📂 Add pictures (pick lots at once)<input type="file" accept="image/*" multiple hidden id="pkFiles"></label>
    <p class="small muted">Name the files after the characters, like <b>Sonic.jpg</b> or <b>judy-hopps.png</b>, and they get matched automatically. Picture with a random name? Find the character below and tap 📷.</p>
    <div id="pkLog" class="small"></div>
    <input id="pkQ" placeholder="🔎 Search characters…" autocomplete="off" style="margin-top:12px">
    <div class="seg" id="pkF" style="margin-top:8px"><button data-f="all" class="on">All</button><button data-f="have">🖼️ Have one</button><button data-f="miss">Missing</button></div>
    <div class="pklist" id="pkList"></div>
    <button class="btn full red" id="pkClear" style="margin-top:14px">🗑 Remove all pictures from this phone</button>`);
  const after = () => { hdPkCount(); if (H.S) queueBroadcast(); draw(); };
  const log = h => { const el = $('#pkLog'); if (el) el.innerHTML = h; };
  const report = r => log(`${r.added.length ? `✅ Added <b>${r.added.length}</b>: ${r.added.slice(0, 8).map(esc).join(', ')}${r.added.length > 8 ? '…' : ''}` : ''}${r.miss.length ? `<br>❓ Couldn’t tell who ${r.miss.length > 1 ? 'these are' : 'this is'}: ${r.miss.slice(0, 8).map(esc).join(', ')}${r.miss.length > 8 ? '…' : ''}. Rename the file to the character’s name, or use 📷 below.` : ''}`);
  function draw(){
    const pics = hdPicSet(), q = hdNorm(st.q), nMine = Object.keys(HD_PACK.map).length, nSite = Object.keys(HD_SITE.map).length;
    $('#pkStat').innerHTML = `<b>${pics.size}</b> of ${HD_CH.length} characters have a picture<br><span class="muted">${nMine} on this phone · ${nSite} in the website’s pics folder</span>`;
    let list = HD_CH.slice().sort((a, b) => a.n.localeCompare(b.n));
    if (st.f === 'have') list = list.filter(c => pics.has(c.i)); else if (st.f === 'miss') list = list.filter(c => !pics.has(c.i));
    if (q) list = list.filter(c => hdNorm([c.n, c.f].concat(c.al).join(' ')).includes(q));
    const shown = list.slice(0, 80);
    let h = shown.map(c => {
      const mine = !!HD_PACK.map[c.i], site = !!HD_SITE.map[c.i], ci = hdCh(c.i);
      return `<div class="pkrow">${hdThumb(ci)}<div class="grow"><b>${esc(c.n)}</b><div class="small muted">${esc(c.f)}${site ? ' · 🌐 website picture' : ''}</div></div>
        <label class="btn sm white">📷 ${mine ? 'Change' : 'Add'}<input type="file" accept="image/*" hidden data-pi="${c.i}"></label>${mine ? `<button class="btn sm red" data-pdel="${c.i}" title="Remove">✕</button>` : ''}</div>`;
    }).join('');
    if (!shown.length) h = '<p class="muted center">No characters here.</p>';
    else if (list.length > shown.length) h += `<p class="small muted center">…and ${list.length - shown.length} more. Search to find them.</p>`;
    $('#pkList').innerHTML = h;
    $$('#pkList [data-pi]').forEach(inp => inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      report(await hdImport([f], +inp.dataset.pi)); sfx('pop'); after();
    });
    $$('#pkList [data-pdel]').forEach(b => b.onclick = async () => { await hdPackDel(+b.dataset.pdel); sfx('click'); after(); });
  }
  $('#pkFiles').onchange = async e => {
    const files = [...(e.target.files || [])]; e.target.value = ''; if (!files.length) return;
    const r = await hdImport(files, null, (j, n) => log(`⏳ Adding ${j}/${n}…`));
    report(r); sfx(r.added.length ? 'loot' : 'buzz'); after();
  };
  $('#pkQ').oninput = e => { st.q = e.target.value; draw(); };
  $$('#pkF button').forEach(b => b.onclick = () => { st.f = b.dataset.f; $$('#pkF button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  $('#pkClear').onclick = async () => {
    if (!(await ask('Remove all pictures?', 'This deletes every picture saved on this phone. Website pictures stay.', '🗑 Remove all', 'Keep them'))) { hdPackSheet(); return; }
    await hdStore('readwrite', s => s.clear()); HD_PACK.map = {}; hdPkCount(); if (H.S) queueBroadcast(); hdPackSheet();
  };
  draw();
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#pkBtn')) { sfx('pop'); hdPackSheet(); } });
