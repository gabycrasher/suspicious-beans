'use strict';
/* =====================================================================
   BEAN PARTY — eight bluffing and knowledge games for a big group in one room (13 or more, up to 24)
   (loaded after game.js, which calls the py* functions; the questions are in facts.js, the screens in partyui.js).
   The host's device runs everything. Each phone is only ever sent what that player is allowed to know.

   Every game in PY has: min (players), start(r), next(r) = the timer ran out or everybody has acted,
   recv(r, pid, d), view(R, me, pid, r), and sometimes tick(r, now) and gone(r, pid).
   A round is a chain of steps (pyStep). r.must lists who the step is waiting for, so it can end early.
   ===================================================================== */
const PY_CAP = 24, PY_SPEED = { fast: .7, normal: 1, slow: 1.5 };
const PY_ORDER = ['wrong', 'poker', 'liars', 'twins', 'bean', 'dealer', 'customs', 'tea'];
const PY_NAMES = { wrong: 'Who Got It Wrong?', poker: 'Bean Poker', liars: 'Two Liars, One Genius', twins: 'Secret Twins', bean: 'Hot Bean', dealer: 'Dodgy Dealer', customs: 'Customs Check', tea: 'Poisoned Tea', mix: 'Surprise mix' };
const PY_ANTE = 5, PY_CHIPS = 100, PY_LOAN = 50;

/* ---------- helpers ---------- */
const pyNm = pid => (H.S.players[pid] || {}).name || 'Someone';
const pyOn = pid => !!(H.S.players[pid] && H.S.players[pid].online);
const pyT = secs => Math.round(secs * (PY_SPEED[H.S.settings.pspeed] || 1));
const pyNo = (pid, msg) => { fxTo(pid, { kind: 'toast', msg, sound: 'buzz' }); return false; };
const pyCut = line => { const i = line.lastIndexOf('@'); return (i < 0 ? line : line.slice(0, i)).split('|'); };
// take something from the bank that this phone has not used yet; start again once everything has been used
function pyDraw(kind, list, ok){
  const fits = i => i < list.length && (!ok || ok(list[i]));
  const all = LS.get('used_party', {}) || {}; let used = (all[kind] || []).filter(i => i < list.length);
  let pool = list.map((_, i) => i).filter(i => fits(i) && !used.includes(i));
  if (!pool.length) { used = used.filter(i => !fits(i)); pool = list.map((_, i) => i).filter(fits); }
  const i = pick(pool); all[kind] = used.concat(i); LS.set('used_party', all); return list[i];
}
// one line of the quiz: "E1*|question|right|wrong|wrong|wrong@page", with the four answers shuffled
function pyQuiz(line){
  const p = pyCut(line), opts = shuffle(p.slice(2, 6)); return { c: p[0][0], q: p[1], opts, ans: opts.indexOf(p[2]) };
}
const pyLv = line => +line[1];
function pyStep(step, secs, must){
  const r = H.S.r, now = Date.now(); r.step = step; r.start = now; r.ends = secs ? now + secs * 1000 : 0; r.acted = {}; r.must = must || null; r.hold = 0; r.seq++;
}
const pyLog = o => { const r = H.S.r; r.log.push(o); r.log = r.log.slice(-60); };
// whoever has done this job the fewest times goes next, so everybody gets a turn
function pyTurn(key, parts, n){
  const S = H.S, c = S[key] = S[key] || {}, got = shuffle(parts).sort((a, b) => (c[a] || 0) - (c[b] || 0)).slice(0, n);
  for (const id of got) c[id] = (c[id] || 0) + 1;
  return got;
}
// rv: { deltas, dareTo: [pids], why, … }. Nobody's score ever goes below 0
function pyEnd(rv){
  const S = H.S, r = S.r, d = {};
  for (const pid in rv.deltas) { const p = S.players[pid]; if (!p) continue; const was = p.score; p.score = Math.max(0, was + rv.deltas[pid]); if (p.score !== was) d[pid] = p.score - was; }
  const pool = (window.DARES || {}).party || [], to = (rv.dareTo || []).filter(id => S.players[id]);
  rv.dare = S.settings.dares && pool.length && to.length ? { pid: pick(to), text: pyDraw('dare', pool), why: rv.why || '', k: 0 } : null;
  delete rv.dareTo; delete rv.why;
  r.rv = Object.assign(rv, { deltas: d, at: Date.now() + 200 }); r.ends = 0; r.must = null; r.seq++; S.phase = 'pres'; S.done++;
}
const pySum = (list, f) => { const o = {}; for (const id of list) { const n = f(id); if (n) o[id] = n; } return o; };

/* ---------- the round ---------- */
function pyStart(){
  const S = H.S; for (const id of S.order) S.players[id].waiting = false;
  const parts = kdElig(S); let g = S.settings.pgame || 'wrong';
  if (g === 'mix') {
    let q = (S.pmix || []).filter(x => parts.length >= PY[x].min);
    if (!q.length) { q = shuffle(PY_ORDER.filter(x => parts.length >= PY[x].min)); if (q.length > 1 && q[0] === S.plast) q.push(q.shift()); }
    g = q.shift() || 'wrong'; S.pmix = q;
  }
  const G = PY[g];
  if (parts.length < G.min) { fxTo(S.hostPid, { kind: 'toast', msg: `${PY_NAMES[g]} needs at least ${G.min} beans online 🫘` }); if (S.phase !== 'lobby') { S.phase = 'lobby'; S.r = null; } queueBroadcast(); return false; }
  S.plast = g;
  S.r = { kind: 'party', g, n: ++S.round, level: 1, room: false, players: shuffle(parts), step: '', start: 0, ends: 0, seq: 0, acted: {}, must: null, hold: 0, log: [], rv: null };
  S.phase = 'pplay'; G.start(S.r); queueBroadcast(); return true;
}
function pyTick(now){
  const S = H.S, r = S.r; if (S.phase !== 'pplay') return;
  const G = PY[r.g]; if (G.tick && G.tick(r, now)) queueBroadcast();
  if (S.phase !== 'pplay' || S.r !== r) return;
  const need = r.must && r.must.filter(pyOn), all = need && need.length && need.every(id => r.acted[id]);
  if ((r.ends && now > r.ends) || (all && now > r.start + 900 && now > r.hold)) { G.next(r); queueBroadcast(); }
}
function pySkip(){ const S = H.S; if (S.phase === 'pplay') PY[S.r.g].next(S.r, true); }
function pyRemove(pid){
  const S = H.S, r = S.r; r.players = r.players.filter(x => x !== pid); delete r.acted[pid]; if (r.must) r.must = r.must.filter(x => x !== pid);
  if (S.phase !== 'pplay') return;
  if (r.players.length < Math.min(3, PY[r.g].min)) { S.phase = 'lobby'; S.r = null; fxAll({ kind: 'toast', msg: 'Round stopped. Not enough beans left 😅', big: true }); return; }
  if (PY[r.g].gone) PY[r.g].gone(r, pid);
}
// returns true (send everyone the new view), 'me' (only that player needs it) or false (nothing changed)
function pyRecv(pid, d){
  const S = H.S, r = S.r; if (d.t !== 'py' || !r || r.kind !== 'party') return false;
  if (S.phase === 'pres') {                                   // a dare someone can't do is swapped for another one
    const x = r.rv.dare; if (d.a !== 'redare' || !x || (pid !== x.pid && pid !== S.hostPid) || x.k >= 5) return false;
    x.text = pyDraw('dare', window.DARES.party); x.k++; return true;
  }
  if (S.phase !== 'pplay' || d.q !== r.seq || !r.players.includes(pid)) return false;
  return PY[r.g].recv(r, pid, d) || false;
}
const pyDid = (r, pid) => { r.acted[pid] = 1; return true; };
function pyView(v, pid){
  const S = H.S, r = S.r, inR = r.players.includes(pid);
  const R = v.r = { kind: 'party', g: r.g, n: r.n, step: r.step, seq: r.seq, start: r.start, ends: r.ends, players: r.players, acted: Object.keys(r.acted), must: r.must, log: r.log };
  v.me.did = !!r.acted[pid];
  if (S.phase === 'pres') R.rv = r.rv;
  PY[r.g].view(R, v.me, pid, r, inR, S.phase === 'pres');
}
function pySettings(st, s){
  if (PY_ORDER.includes(s.pgame) || s.pgame === 'mix') st.pgame = s.pgame;
  if (PY_SPEED[s.pspeed]) st.pspeed = s.pspeed;
}

const PY = {};
/* =====================================================================
   WHO GOT IT WRONG? — answer in secret, then everyone claims they got it right
   ===================================================================== */
PY.wrong = {
  min: 3,
  start(r){ const lv = Math.random() < .35 ? 1 : 2; r.q = pyQuiz(pyDraw('quiz', PQ.quiz, l => pyLv(l) === lv)); r.pick = {}; r.votes = {}; pyStep('ask', pyT(20), r.players); },
  next(r){
    if (r.step === 'ask') {
      const inn = r.players.filter(id => id in r.pick || pyOn(id)), right = inn.filter(id => r.pick[id] === r.q.ans), wrong = inn.filter(id => !right.includes(id));
      r.inn = inn; r.right = right; r.flip = wrong.length > right.length; r.hunt = r.flip ? right : wrong;
      if (!wrong.length || !right.length) return pyEnd({ how: wrong.length ? 'all' : 'none', deltas: pySum(right, () => 50), hunt: [], caught: [], count: {} });
      r.max = Math.min(3, r.hunt.length); r.hot = shuffle(inn); return pyStep('talk', pyT(60), inn);
    }
    if (r.step === 'talk') return pyStep('vote', pyT(30), r.inn);
    const count = {}, inn = r.inn.filter(id => r.players.includes(id)), hunt = r.hunt.filter(id => inn.includes(id)); for (const v in r.votes) for (const t of r.votes[v]) count[t] = (count[t] || 0) + 1;
    const bar = Math.max(1, Math.ceil((inn.length - 1) / 3)), caught = hunt.filter(id => (count[id] || 0) >= bar).sort((a, b) => count[b] - count[a]);
    const hits = id => (r.votes[id] || []).filter(t => hunt.includes(t)).length, blind = inn.filter(id => r.votes[id] && !hits(id) && !hunt.includes(id));
    pyEnd({ how: 'vote', hunt, caught, count, bar, deltas: pySum(inn, id => (r.right.includes(id) ? 50 : 0) + 40 * hits(id) + (hunt.includes(id) && !caught.includes(id) ? 80 : 0)),
      dareTo: caught.length ? caught.filter(id => count[id] === count[caught[0]]) : blind, why: caught.length ? 'Caught by the most votes' : 'The worst detective in the room' });
  },
  recv(r, pid, d){
    if (r.step === 'ask' && d.a === 'pick' && !(pid in r.pick) && d.i >= 0 && d.i < 4 && Number.isInteger(d.i)) { r.pick[pid] = d.i; return pyDid(r, pid); }
    if (r.step === 'talk' && d.a === 'ready' && r.inn.includes(pid)) return pyDid(r, pid);
    if (r.step === 'vote' && d.a === 'vote' && r.inn.includes(pid) && !r.votes[pid] && Array.isArray(d.ids)) {
      const ids = [...new Set(d.ids.map(String))].filter(id => id !== pid && r.inn.includes(id)).slice(0, r.max); if (!ids.length) return false;
      r.votes[pid] = ids; return pyDid(r, pid);
    }
    return false;
  },
  view(R, me, pid, r, inR, end){
    R.q = { c: r.q.c, q: r.q.q, opts: r.q.opts };
    if (inR && pid in r.pick) me.pick = r.pick[pid];
    if (r.step === 'ask' && !end) return;
    R.count = r.hunt.length; R.flip = r.flip; R.max = r.max; R.inn = r.inn; R.hot = r.hot;
    if (inR || end) { me.right = r.right.includes(pid); R.ans = r.q.ans; me.votes = r.votes[pid] || null; me.inn = r.inn.includes(pid); }
    if (end) { R.picks = r.pick; R.right = r.right; }
  }
};
/* =====================================================================
   BEAN POKER — lock in a guess, then bet on it while the hints come out. The closest guess still in takes the pot
   ===================================================================== */
const pyNice = x => { if (x < 10) return Math.round(x); const m = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / m) * m; };
// two hints made from the answer itself: first one side of it, then a range around it
function pyHints(ans, unit){
  const say = n => unit === 'year' ? String(n) : n.toLocaleString('en-US'); let lo, hi, low, high;
  if (unit === 'year') { low = Math.floor((ans - 12 - ri(25)) / 10) * 10; high = Math.min(2030, Math.ceil((ans + 12 + ri(25)) / 10) * 10); lo = ans - 4 - ri(8); hi = ans + 4 + ri(8); }
  else if (ans < 20) { low = Math.max(0, ans - 2 - ri(4)); high = ans + 3 + ri(6); lo = Math.max(0, ans - 1 - ri(3)); hi = ans + 2 + ri(3); }
  else { const f = (a, b) => ans * (a + Math.random() * (b - a)); low = pyNice(f(.4, .7)); high = pyNice(f(1.5, 2.4)); lo = pyNice(f(.75, .9)); hi = pyNice(f(1.12, 1.3)); if (lo >= ans) lo = ans - 1; if (hi <= ans) hi = ans + 1; }
  const up = Math.random() < .5, yr = unit === 'year';
  return [up ? `${yr ? 'It was after' : 'It is more than'} ${say(low)}` : `${yr ? 'It was before' : 'It is less than'} ${say(high)}`, `${yr ? 'It was' : 'It is'} between ${say(lo)} and ${say(hi)}`];
}
PY.poker = {
  min: 3,
  start(r){
    const S = H.S, p = pyCut(pyDraw('nums', PQ.nums)); r.q = { q: p[0], ans: +p[1], unit: p[2], fun: p[3] }; r.hints = pyHints(r.q.ans, r.q.unit);
    r.pot = 0; r.stake = {}; r.out = {}; r.guess = {}; r.move = {}; r.k = 0; r.top = 0; r.loan = [];
    for (const id of r.players) {
      const q = S.players[id]; if (!Number.isFinite(q.chips)) q.chips = PY_CHIPS;
      if (q.chips < 15) { q.chips = PY_LOAN; r.loan.push(id); }
      r.stake[id] = 0; this.pay(r, id, PY_ANTE);
    }
    pyStep('guess', pyT(40), r.players);
  },
  pay(r, id, n){ const q = H.S.players[id]; if (!q) return; const a = Math.min(n, q.chips); q.chips -= a; r.stake[id] += a; r.pot += a; },
  left: r => r.players.filter(id => !r.out[id]),
  bet(r){ r.move = {}; r.top = 0; const can = this.left(r).filter(id => H.S.players[id].chips > 0); if (can.length < 2) return r.k < 2 ? (r.k++, this.bet(r)) : this.show(r); pyStep('bet', pyT(25), can); },
  next(r){
    if (r.step === 'guess') { for (const id of r.players) if (!(id in r.guess)) r.out[id] = 'slow'; if (this.left(r).length < 2) return this.show(r); r.k = 0; return this.bet(r); }
    if (r.step === 'bet') {
      const amt = { r10: 10, r20: 20 }, L = this.left(r); r.top = Math.max(0, ...L.map(id => amt[r.move[id]] || 0));
      for (const id of L) { if (r.move[id] === 'fold') r.out[id] = 'fold'; else this.pay(r, id, amt[r.move[id]] || 0); }
      const on = this.left(r); if (on.length < 2) return this.show(r);
      r.owe = {}; for (const id of on) { const n = r.top - (amt[r.move[id]] || 0); if (n > 0 && H.S.players[id].chips > 0) r.owe[id] = n; }
      const up = on.filter(id => amt[r.move[id]] === r.top); if (r.top) pyLog({ e: 'raise', by: up, n: r.top, k: r.k });
      if (Object.keys(r.owe).length) { r.up = up; r.move = {}; return pyStep('call', pyT(18), Object.keys(r.owe)); }
    } else if (r.step === 'call') {
      for (const id in r.owe) { if (!r.players.includes(id)) continue; if (r.move[id] === 'match') this.pay(r, id, r.owe[id]); else r.out[id] = 'fold'; }
      if (this.left(r).length < 2) return this.show(r);
    }
    if (r.k < 2) { r.k++; this.bet(r); } else this.show(r);
  },
  show(r){
    const S = H.S, off = id => Math.abs(r.guess[id] - r.q.ans), L = this.left(r), how = L.length > 1 ? 'close' : L.length ? 'fold' : 'none';
    const best = L.length ? Math.min(...L.map(off)) : 0, win = how === 'fold' ? L : L.filter(id => off(id) === best), share = win.length ? Math.floor(r.pot / win.length) : 0, deltas = {};
    for (const id of win) { const exact = how === 'close' && best === 0; S.players[id].chips += share; deltas[id] = Math.max(0, share - r.stake[id]) + (exact ? 50 : 0); }
    if (!win.length) for (const id of r.players) S.players[id].chips += r.stake[id];
    const lost = r.players.filter(id => !win.includes(id) && r.stake[id] > PY_ANTE), most = Math.max(0, ...lost.map(id => r.stake[id]));
    pyEnd({ how, win, share, pot: r.pot, exact: how === 'close' && best === 0, deltas, dareTo: lost.filter(id => r.stake[id] === most), why: 'Lost the most beans on that one' });
  },
  recv(r, pid, d){
    if (r.step === 'guess' && d.a === 'guess' && !(pid in r.guess)) { const n = Math.round(+d.n); if (!Number.isFinite(n) || n < 0 || n > 1e9) return false; r.guess[pid] = n; return pyDid(r, pid); }
    if (r.out[pid] || !(r.must || []).includes(pid) || r.move[pid]) return false;
    if (r.step === 'bet' && ['check', 'r10', 'r20', 'fold'].includes(d.a)) { r.move[pid] = d.a; return pyDid(r, pid); }
    if (r.step === 'call' && ['match', 'fold'].includes(d.a)) { r.move[pid] = d.a; return pyDid(r, pid); }
    return false;
  },
  view(R, me, pid, r, inR, end){
    const S = H.S; R.q = { q: r.q.q, unit: r.q.unit }; R.pot = r.pot; R.stake = r.stake; R.out = r.out; R.k = r.k; R.loan = r.loan; R.top = r.top; R.up = r.up;
    R.hints = r.hints.slice(0, r.step === 'guess' ? 0 : r.k); R.chips = {}; for (const id of r.players) if (S.players[id]) R.chips[id] = S.players[id].chips;
    if (inR) { me.guess = pid in r.guess ? r.guess[pid] : null; me.move = r.move[pid] || null; me.owe = r.step === 'call' ? (r.owe || {})[pid] || 0 : 0; me.out = r.out[pid] || null; }
    if (end) { R.q.ans = r.q.ans; R.q.fun = r.q.fun; R.guess = r.guess; R.hints = r.hints; }
  }
};
/* =====================================================================
   TWO LIARS, ONE GENIUS — three people explain "their" answer, only one of them was shown it
   ===================================================================== */
PY.liars = {
  min: 4,
  start(r){
    const p = pyCut(pyDraw('explain', PQ.explain)); r.q = { q: p[0], a: p[1] }; r.stage = pyTurn('pstage', r.players, 3); r.genius = pick(r.stage); r.spk = 0; r.votes = {};
    pyStep('ready', pyT(25), r.stage);
  },
  next(r){
    if (r.step === 'ready') return pyStep('talk', pyT(35), [r.stage[0]]);
    if (r.step === 'talk') { if (++r.spk < 3) return pyStep('talk', pyT(35), [r.stage[r.spk]]); return pyStep('vote', pyT(25), r.players.filter(id => !r.stage.includes(id))); }
    const n = id => Object.values(r.votes).filter(t => t === id).length, liars = r.stage.filter(id => id !== r.genius), low = Math.min(...liars.map(n));
    const deltas = {}; for (const id of r.players) deltas[id] = r.stage.includes(id) ? 25 * n(id) : r.votes[id] === r.genius ? 100 : 0;
    pyEnd({ deltas, votes: r.votes, dareTo: liars.filter(id => n(id) === low), why: 'The liar who fooled the fewest people' });
  },
  recv(r, pid, d){
    if (r.step === 'ready' && d.a === 'ready' && r.stage.includes(pid)) return pyDid(r, pid);
    if (r.step === 'talk' && d.a === 'done' && r.stage[r.spk] === pid) return pyDid(r, pid);
    if (r.step === 'vote' && d.a === 'vote' && !r.stage.includes(pid) && !r.votes[pid] && r.stage.includes(d.to)) { r.votes[pid] = d.to; return pyDid(r, pid); }
    return false;
  },
  gone(r, pid){ if (r.stage.includes(pid)) { fxAll({ kind: 'toast', msg: 'Someone on stage left, so here is a new question 🎭' }); pyStart(); } else delete r.votes[pid]; },
  view(R, me, pid, r, inR, end){
    R.q = r.q.q; R.stage = r.stage; R.spk = r.step === 'talk' ? r.spk : r.step === 'ready' ? -1 : 3; me.stage = r.stage.includes(pid);
    if (me.stage) { me.genius = r.genius === pid; if (me.genius) me.ans = r.q.a; }
    if (inR && r.votes[pid]) me.vote = r.votes[pid];
    if (end) { R.a = r.q.a; R.genius = r.genius; }
  }
};
/* =====================================================================
   SECRET TWINS — find the other half of your word. Some people have no twin and want to steal yours
   ===================================================================== */
const pyFakes = n => n % 2 ? (n >= 13 ? 3 : 1) : n >= 18 ? 4 : 2;
PY.twins = {
  min: 5,
  start(r){
    const keys = Object.keys(PQ.pairs), key = pyDraw('twins', keys), set = PQ.pairs[key], n = r.players.length, f = pyFakes(n), L = shuffle(r.players), pairs = shuffle(set.list).slice(0, (n - f) / 2);
    r.theme = { name: set.name, e: set.e }; r.word = {}; r.twin = {}; r.fake = L.slice(0, f); r.want = {}; r.link = [];
    L.slice(f).forEach((id, i, a) => { const w = pairs[i >> 1].split('|'); r.word[id] = w[i % 2]; r.twin[id] = a[i % 2 ? i - 1 : i + 1]; });
    pyStep('look', 9);
  },
  linked: (r, id) => r.link.find(l => l.a === id || l.b === id),
  free(r){ return r.players.filter(id => !this.linked(r, id)); },
  next(r){
    if (r.step === 'look') return pyStep('find', pyT(150));
    const fake = id => r.fake.includes(id), deltas = {}, robbed = [], wrong = []; let k = 0;
    for (const l of r.link) {
      if (r.twin[l.a] === l.b) { l.how = 'twins'; l.pts = 100 + Math.max(0, 50 - 10 * k++); deltas[l.a] = deltas[l.b] = l.pts; }
      else if (fake(l.a) && fake(l.b)) { l.how = 'fakes'; deltas[l.a] = deltas[l.b] = 30; }
      else if (fake(l.a) || fake(l.b)) { l.how = 'stolen'; l.thief = fake(l.a) ? l.a : l.b; robbed.push(l.thief === l.a ? l.b : l.a); deltas[l.thief] = 120; }
      else { l.how = 'mixed'; wrong.push(l.a, l.b); }
    }
    const alone = this.free(r), sad = r.fake.filter(id => alone.includes(id));
    pyEnd({ deltas, links: r.link, alone, dareTo: robbed.length ? robbed : wrong.length ? wrong : sad.length ? sad : alone, why: robbed.length ? 'Fooled by a faker' : wrong.length ? 'Held hands with a stranger' : 'Left all alone' });
  },
  tick(r, now){ if (r.step === 'find' && now > r.start + 3000 && this.free(r).length < 2) { this.next(r); return true; } return false; },
  recv(r, pid, d){
    if (r.step !== 'find' || d.a !== 'want' || this.linked(r, pid)) return false;
    const to = String(d.to || ''); if (r.want[pid] === to || !to) { if (!r.want[pid]) return false; delete r.want[pid]; return true; }
    if (to === pid || !r.players.includes(to)) return false;
    if (this.linked(r, to)) return pyNo(pid, `${pyNm(to)} is already linked with someone.`);
    r.want[pid] = to;
    if (r.want[to] === pid) {
      r.link.push({ a: pid, b: to, s: Math.round((Date.now() - r.start) / 1000) }); delete r.want[pid]; delete r.want[to];
      for (const id in r.want) if (r.want[id] === pid || r.want[id] === to) { delete r.want[id]; fxTo(id, { kind: 'toast', msg: 'Too late. The bean you picked just linked with someone else 💔', sound: 'sad' }); }
      fxTo(to, { kind: 'sfx', s: 'loot' });
    }
    return true;
  },
  gone(r, pid){
    delete r.want[pid]; for (const id in r.want) if (r.want[id] === pid) delete r.want[id];
    r.link = r.link.filter(l => l.a !== pid && l.b !== pid); const t = r.twin[pid]; delete r.twin[pid];
    if (t && r.twin[t]) { delete r.twin[t]; if (!this.linked(r, t)) { r.fake.push(t); fxTo(t, { kind: 'toast', msg: 'Your twin left the lobby. You are a faker now! 🎭', big: true }); } }
    r.fake = r.fake.filter(x => x !== pid);
  },
  view(R, me, pid, r, inR, end){
    R.theme = r.theme; R.fakes = r.fake.length; R.linked = r.link.map(l => [l.a, l.b]);
    if (inR) {
      const l = this.linked(r, pid); me.fake = r.fake.includes(pid); me.word = me.fake && !end ? null : r.word[pid] || null; me.want = r.want[pid] || null;
      me.mate = l ? (l.a === pid ? l.b : l.a) : null; me.fans = l ? [] : Object.keys(r.want).filter(id => r.want[id] === pid);
    }
    if (end) { R.word = r.word; R.fake = r.fake; R.twin = r.twin; }
  }
};
/* =====================================================================
   HOT BEAN — everybody answers questions, but one phone is holding a bomb. A right answer throws it to someone else
   ===================================================================== */
PY.bean = {
  min: 4, OPEN: 20000,
  start(r){
    r.deck = shuffle(PQ.quiz.map((_, i) => i).filter(i => pyLv(PQ.quiz[i]) === 1)); r.at = {}; r.p = {}; r.pts = {}; r.acc = {}; r.path = []; r.heat = 0; r.from = null;
    r.players.forEach((id, i) => { r.at[id] = i * 7; r.pts[id] = 0; this.ask(r, id); });
    r.holder = pick(r.players.filter(pyOn)); r.moved = Date.now(); pyStep('look', 6);
  },
  ask(r, id, bad){ const l = PQ.quiz[r.deck[r.at[id]++ % r.deck.length]]; r.p[id] = { n: (r.p[id] ? r.p[id].n : 0) + 1, m: 'q', q: pyQuiz(l), bad: bad || null, until: bad ? Date.now() + 1800 : 0 }; },
  next(r){
    if (r.step === 'look') { const now = Date.now(); pyStep('play', 0); r.fuse = pyT(45 + ri(56)) * 1000; r.boom = now + r.fuse; r.moved = now; return; }
    this.finish(r, 'boom');
  },
  tick(r, now){
    if (r.step !== 'play') return false;
    if (now > r.boom) { this.finish(r, 'boom'); return true; }
    let ch = false; const gone = (now - r.start) / r.fuse, heat = gone > .78 ? 2 : gone > .45 ? 1 : 0; if (heat !== r.heat) { r.heat = heat; ch = true; }
    if (!pyOn(r.holder) && now - r.moved > 5000) { this.pass(r, this.other(r, r.holder)); ch = true; }     // their phone dropped off, so the bean moves on
    return ch;
  },
  other(r, id){ const L = r.players.filter(x => x !== id), on = L.filter(pyOn); return pick(on.length ? on : L); },
  pass(r, to){ r.path.push([r.holder, to]); r.from = r.holder; r.holder = to; r.moved = Date.now(); },
  recv(r, pid, d){
    if (r.step !== 'play') return false; const p = r.p[pid], now = Date.now(); if (!p) return false;
    if (d.a === 'ans' && d.n === p.n && p.m === 'q' && now >= p.until - 300) {
      if (d.i === p.q.ans) { p.m = 'throw'; r.pts[pid] = Math.min(50, r.pts[pid] + 5); fxTo(pid, { kind: 'sfx', s: 'ding' }); } else { this.ask(r, pid, p.q.opts[p.q.ans]); fxTo(pid, { kind: 'sfx', s: 'buzz' }); }
      return 'me';
    }
    if (d.a === 'throw' && d.n === p.n && p.m === 'throw' && d.to !== pid && r.players.includes(d.to)) {
      if (pid !== r.holder) { this.ask(r, pid); return 'me'; }                                               // a pretend throw, so nobody can tell who really has it
      if (d.to === r.from && r.players.length > 2) return pyNo(pid, `Not straight back to ${pyNm(d.to)}! Pick someone else.`);
      if (!pyOn(d.to)) return pyNo(pid, `${pyNm(d.to)} is offline. Pick someone else.`);
      this.pass(r, d.to); this.ask(r, pid); return true;
    }
    if (d.a === 'accuse' && !r.acc[pid] && d.to !== pid && r.players.includes(d.to)) {
      if (now < r.start + this.OPEN - 400) return false;
      r.acc[pid] = d.to; pyLog({ e: 'accuse', by: pid, to: d.to });
      if (d.to === r.holder) { r.hero = pid; this.finish(r, 'caught'); } else fxAll({ kind: 'toast', msg: `🫵 ${pyNm(pid)} accused ${pyNm(d.to)}. Wrong! 😂`, sound: 'sad' });
      return true;
    }
    return false;
  },
  finish(r, how){
    const lose = r.holder, deltas = {}; for (const id of r.players) if (id !== lose) deltas[id] = Math.max(0, r.pts[id] + 30 - (r.acc[id] && id !== r.hero ? 20 : 0)) + (id === r.hero ? 100 : 0);
    pyEnd({ how, lose, hero: r.hero || null, path: r.path.slice(-12), throws: r.path.length, deltas, dareTo: [lose], why: how === 'boom' ? 'Was holding the bean when it blew up' : 'Got caught with the bean' });
  },
  gone(r, pid){ if (r.holder === pid) this.pass(r, this.other(r, pid)); if (r.from === pid) r.from = null; r.path = r.path.filter(p => p[0] !== pid && p[1] !== pid); },
  view(R, me, pid, r, inR, end){
    R.heat = r.heat; R.throws = r.path.length; R.open = r.step === 'play' ? r.start + this.OPEN : 0; if (end) return;
    if (inR && r.p[pid]) {
      const p = r.p[pid]; me.hot = r.holder === pid; me.from = me.hot ? r.from : null; me.acc = r.acc[pid] || null; me.pts = r.pts[pid];
      if (r.step === 'play') me.p = { n: p.n, m: p.m, q: p.q.q, c: p.q.c, opts: p.q.opts, bad: p.bad, until: p.until };
    }
  }
};
/* =====================================================================
   DODGY DEALER — one person sells the room a "fact". Is it true, or are you being robbed?
   ===================================================================== */
PY.dealer = {
  min: 3,
  start(r){
    const yes = Math.random() < .5, p = pyCut(pyDraw('claims', PQ.claims, l => (l[0] === 'T') === yes)); r.c = { t: yes, s: p[1], why: p[2] };
    r.dealer = pyTurn('pdeal', r.players, 1)[0]; r.buy = {}; pyStep('pitch', pyT(50), [r.dealer]);
  },
  next(r){
    const rest = r.players.filter(id => id !== r.dealer); if (r.step === 'pitch') return pyStep('deal', pyT(20), rest);
    const yes = rest.filter(id => r.buy[id] === 1), no = rest.filter(id => r.buy[id] === 0), deltas = { [r.dealer]: Math.min(300, yes.length * (r.c.t ? 20 : 40)) };
    for (const id of yes) deltas[id] = r.c.t ? 100 : -50; for (const id of no) if (!r.c.t) deltas[id] = 50;
    const flop = yes.length * 3 < rest.length;
    pyEnd({ deltas, yes, no, earn: deltas[r.dealer], dareTo: r.c.t ? (yes.length ? [] : [r.dealer]) : flop ? [r.dealer] : yes, why: r.c.t ? 'Could not even sell the truth' : flop ? 'A dodgy dealer that hardly anyone believed' : 'Bought a big fat lie' });
  },
  recv(r, pid, d){
    if (r.step === 'pitch' && d.a === 'done' && pid === r.dealer) return pyDid(r, pid);
    if (r.step === 'deal' && d.a === 'buy' && pid !== r.dealer && !(pid in r.buy) && (d.v === 1 || d.v === 0)) { r.buy[pid] = d.v; return pyDid(r, pid); }
    return false;
  },
  gone(r, pid){ if (pid === r.dealer) { fxAll({ kind: 'toast', msg: 'The dealer ran away, so here is a new one 🏃' }); pyStart(); } else delete r.buy[pid]; },
  view(R, me, pid, r, inR, end){
    R.claim = r.c.s; R.dealer = r.dealer; me.dealer = pid === r.dealer; if (inR && pid in r.buy) me.buy = r.buy[pid];
    if (me.dealer || end) { R.t = r.c.t; R.why = r.c.why; }
  }
};
/* =====================================================================
   CUSTOMS CHECK — honest travellers know their country, smugglers only know its name. Search them or wave them through?
   ===================================================================== */
const pyOfficers = n => n < 8 ? 1 : n < 12 ? 2 : n < 17 ? 3 : n < 21 ? 4 : 5;
PY.customs = {
  min: 4,
  start(r){
    const off = pyTurn('poff', r.players, pyOfficers(r.players.length)), T = shuffle(r.players.filter(id => !off.includes(id))), lands = shuffle(PQ.lands), loot = shuffle(PQ.loot);
    const bad = Math.max(1, Math.min(T.length - 1, Math.round(T.length * .4) + ri(3) - 1)); r.bag = {}; r.call = {};
    T.forEach((id, i) => { const L = pyCut(lands[i % lands.length]), smug = i < bad; r.bag[id] = { L, smug, item: smug ? loot[i % loot.length] : ['🎒', L[6]] }; });
    const line = shuffle(T); r.desks = off.map((o, k) => ({ off: o, q: line.filter((_, i) => i % off.length === k), i: 0, ends: 0, at: 0 })); pyStep('pack', pyT(18));
  },
  secs: () => pyT(40),
  next(r, skip){
    if (r.step === 'pack') { pyStep('desk', 0); const now = Date.now(); for (const k of r.desks) { k.at = now; k.ends = now + (this.secs() + 5) * 1000; } return; }
    if (skip) for (const k of r.desks) while (k.i < k.q.length) this.stamp(r, k, 'wave');
    this.finish(r);
  },
  stamp(r, k, how){ r.call[k.q[k.i]] = how; k.i++; k.at = Date.now(); k.ends = k.at + (this.secs() + 3) * 1000; },
  tick(r, now){
    if (r.step !== 'desk') return false; let ch = false;
    for (const k of r.desks) if (k.i < k.q.length && (now > k.ends || (now - k.at > 5000 && (!pyOn(k.q[k.i]) || !pyOn(k.off))))) { this.stamp(r, k, 'wave'); ch = true; }
    if (r.desks.every(k => k.i >= k.q.length)) { this.finish(r); return true; }
    return ch;
  },
  recv(r, pid, d){
    if (r.step !== 'desk' || d.a !== 'stamp' || !['search', 'wave'].includes(d.v)) return false;
    const k = r.desks.find(x => x.off === pid); if (!k || d.k !== k.i || k.i >= k.q.length || Date.now() - k.at < 1500) return false;
    const who = k.q[k.i]; this.stamp(r, k, d.v); fxTo(who, { kind: 'sfx', s: d.v === 'search' ? 'buzz' : 'phew' }); if (r.desks.every(x => x.i >= x.q.length)) this.finish(r);
    return true;
  },
  finish(r){
    const deltas = {}, add = (id, n) => { deltas[id] = (deltas[id] || 0) + n; }, list = [], fooled = {};
    for (const k of r.desks) for (const id of k.q) {
      if (!r.players.includes(id) || !r.call[id]) continue; const b = r.bag[id], s = r.call[id] === 'search'; list.push({ pid: id, off: k.off, land: b.L[0], smug: b.smug, item: b.item, search: s });
      if (b.smug) { if (s) add(k.off, 60); else { add(id, 100); fooled[k.off] = (fooled[k.off] || 0) + 1; } } else if (s) { add(id, 60); add(k.off, -20); } else { add(id, 30); add(k.off, 20); }
    }
    const caught = list.filter(x => x.smug && x.search).map(x => x.pid), most = Math.max(0, ...Object.values(fooled));
    pyEnd({ deltas, list, dareTo: caught.length ? caught : Object.keys(fooled).filter(id => fooled[id] === most), why: caught.length ? 'Caught smuggling' : 'The officer who let the most smugglers through' });
  },
  gone(r, pid){
    const now = Date.now(), mine = r.desks.find(k => k.off === pid);
    if (mine) { const rest = mine.q.slice(mine.i), others = r.desks.filter(k => k !== mine); r.desks = others.concat({ ...mine, q: mine.q.slice(0, mine.i) }); if (others.length) rest.forEach((id, i) => { const k = others[i % others.length]; if (k.i >= k.q.length) { k.at = now; k.ends = now + (this.secs() + 3) * 1000; } k.q.push(id); }); else for (const id of rest) r.call[id] = 'wave'; return; }
    for (const k of r.desks) { const i = k.q.indexOf(pid); if (i < 0) continue; if (i === k.i) { k.at = now; k.ends = now + (this.secs() + 3) * 1000; } k.q.splice(i, 1); if (i < k.i) k.i--; }
  },
  view(R, me, pid, r, inR, end){
    R.desks = r.desks.map(k => ({ off: k.off, q: k.q, i: k.i })); R.call = r.call; if (end || !inR) return;
    const b = r.bag[pid], k = r.desks.find(x => x.off === pid || x.q.includes(pid));
    if (b) me.pack = b.smug ? { land: b.L[0], smug: true, item: b.item } : { land: b.L[0], facts: b.L.slice(1, 6), item: b.item };
    if (k && r.step === 'desk') {
      const cur = k.q[k.i]; if (cur && (k.off === pid || cur === pid)) { R.ends = k.ends; R.start = k.at; }
      if (k.off === pid) { me.off = true; me.k = k.i; if (cur) me.cur = { pid: cur, land: r.bag[cur].L[0], facts: r.bag[cur].L.slice(1, 6) }; }
    } else if (k && k.off === pid) me.off = true;
  }
};
/* =====================================================================
   POISONED TEA — right answers let you peek into a cup or swap two. Then drink yours, or refuse it
   ===================================================================== */
PY.tea = {
  min: 4,
  start(r){
    const n = r.players.length, bad = Math.max(1, Math.round(n * .3)), L = shuffle(r.players); r.cup = {}; L.forEach((id, i) => { r.cup[id] = i < bad; });
    r.bad = bad; r.k = 0; r.saw = {}; r.sip = {}; r.good = {}; this.ask(r);
  },
  ask(r){ r.q = pyQuiz(pyDraw('quiz', PQ.quiz, l => pyLv(l) === (r.k ? 2 : 1))); r.pick = {}; r.right = []; pyStep('ask', pyT(20), r.players); },
  next(r){
    if (r.step === 'ask') {
      r.right = r.players.filter(id => r.pick[id] === r.q.ans); for (const id of r.right) r.good[id] = (r.good[id] || 0) + 1;
      if (r.right.length) return pyStep('act', pyT(25), r.right); pyStep('act', 5); return;
    }
    if (r.step === 'act') { if (r.k === 0) { r.k = 1; return this.ask(r); } return pyStep('talk', pyT(45), r.players); }
    if (r.step === 'talk') return pyStep('drink', pyT(20), r.players);
    const drank = r.players.filter(id => r.sip[id] === 'drink'), ill = drank.filter(id => r.cup[id]), waste = r.players.filter(id => r.sip[id] !== 'drink' && !r.cup[id]);
    const sly = id => (r.saw[id] || []).filter(x => x.bad && ill.includes(x.to)).length;
    pyEnd({ cup: r.cup, drank, sly: pySum(r.players, sly), deltas: pySum(r.players, id => (r.good[id] || 0) * 10 + 30 * sly(id) + (drank.includes(id) ? (r.cup[id] ? 0 : 60) : r.cup[id] ? 60 : 10)),
      dareTo: ill.length ? ill : waste, why: ill.length ? 'Drank the poisoned tea' : 'Refused a perfectly good cup of tea' });
  },
  recv(r, pid, d){
    if (r.step === 'ask' && d.a === 'pick' && !(pid in r.pick) && Number.isInteger(d.i) && d.i >= 0 && d.i < 4) { r.pick[pid] = d.i; return pyDid(r, pid); }
    if (r.step === 'act' && r.right.includes(pid) && !r.acted[pid]) {
      if (d.a === 'peek' && d.to !== pid && r.players.includes(d.to)) { (r.saw[pid] = r.saw[pid] || []).push({ to: d.to, bad: r.cup[d.to], at: r.log.length }); pyLog({ e: 'peek', by: pid, to: d.to, k: r.k }); r.hold = Date.now() + 3500; return pyDid(r, pid); }
      if (d.a === 'swap' && d.x !== d.y && r.players.includes(d.x) && r.players.includes(d.y)) { const t = r.cup[d.x]; r.cup[d.x] = r.cup[d.y]; r.cup[d.y] = t; pyLog({ e: 'swap', by: pid, x: d.x, y: d.y, k: r.k }); return pyDid(r, pid); }
      if (d.a === 'pass') return pyDid(r, pid);
      return false;
    }
    if (r.step === 'talk' && d.a === 'ready') return pyDid(r, pid);
    if (r.step === 'drink' && (d.a === 'drink' || d.a === 'refuse') && !r.sip[pid]) { r.sip[pid] = d.a; return pyDid(r, pid); }
    return false;
  },
  gone(r, pid){ delete r.cup[pid]; r.right = r.right.filter(x => x !== pid); r.log = r.log.filter(l => ![l.by, l.to, l.x, l.y].includes(pid)); },
  view(R, me, pid, r, inR, end){
    R.k = r.k; R.bad = r.bad; if (r.step === 'ask' || r.step === 'act') R.q = { c: r.q.c, q: r.q.q, opts: r.q.opts };
    if (inR && pid in r.pick) me.pick = r.pick[pid];
    if (r.step === 'act') { R.ans = r.q.ans; R.right = r.right; }
    if (inR) { me.saw = r.saw[pid] || []; me.sip = r.sip[pid] || null; me.right = r.step === 'act' && r.right.includes(pid); }
  }
};
