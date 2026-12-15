'use strict';
/* =====================================================================
   WORD SANDWICH — the letters game (unlocked by its own admin password).
   Each round two players pick the letters: one says the FIRST letter and
   the other the LAST (they can't hear each other's pick). Then everyone
   races to say a real word that starts with the first and ends with the
   last: B…T -> "basket". The first real word wins, and every letter past
   the level's shortest length is worth bonus points.
   Players speak into their phone (the browser's speech recognition) or
   tap letters and type. Only the host loads the word list
   (words/enable1.txt, the public-domain ENABLE list) and checks words.
   The same lobby also plays WORD CHAIN (the host switches game in the
   settings; see the end of this file). Both share the voice input, the
   word list and the wpick/wplay/wres screens.
   Runs on the same host/relay engine as game.js (loaded after it).
   ===================================================================== */

const WS_MIN = [3, 4, 5, 6, 7];              // shortest word allowed, per level
const WS_TIMES = [20, 30, 45, 60, 90];       // seconds to find a word (host setting)
const WS_PICK_MS = 20000, WS_CD_MS = 3000;   // time to pick the letters; the 3-2-1 before they show
const WS_FEW = 5;                            // a letter pair needs at least this many words in the list
const WS_ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/* ---------------- the word list (host only) ---------------- */
const WS_DICT = { set: null, by: null, cnt: null, n: 0, p: null, err: false };
function wsDictUse(text){
  const set = new Set(), by = {};
  for (const line of String(text).split('\n')) {
    const w = line.trim().toLowerCase();
    if (w.length < 3 || w.length > 30 || !/^[a-z]+$/.test(w) || set.has(w)) continue;
    set.add(w);
    const k = w[0] + w[w.length - 1]; (by[k] || (by[k] = [])).push(w);
  }
  // how many words each letter pair has at each level's shortest length
  const cnt = {};
  for (const m of WS_MIN) { const c = cnt[m] = {}; for (const k in by) c[k] = by[k].reduce((n, w) => n + (w.length >= m), 0); }
  Object.assign(WS_DICT, { set, by, cnt, n: set.size, err: false });
}
function wsDictLoad(){
  if (WS_DICT.set) return Promise.resolve();
  return WS_DICT.p || (WS_DICT.p = fetch('words/enable1.txt')
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(t => { wsDictUse(t); if (!WS_DICT.n) throw new Error('empty word list'); wsDictNote(); })
    .catch(e => { WS_DICT.p = null; WS_DICT.err = true; wsDictNote(); throw e; }));
}
const wsCount = (f, l, min) => (WS_DICT.cnt && WS_DICT.cnt[min] && WS_DICT.cnt[min][(f + l).toLowerCase()]) || 0;
const wsPairOk = (f, l, min) => wsCount(f, l, min) >= WS_FEW;
const wsFits = (f, l, min) => ((WS_DICT.by && WS_DICT.by[(f + l).toLowerCase()]) || []).filter(w => w.length >= min);
/* letters a picker may choose: ones that make enough words with the other picker's letter,
   or (if that isn't picked yet) ones that make enough words with at least one letter */
function wsOkLetters(other, which, min){
  const ok = (f, l) => wsPairOk(f, l, min);
  return WS_ABC.filter(x => other ? (which === 'first' ? ok(x, other) : ok(other, x)) : WS_ABC.some(y => which === 'first' ? ok(x, y) : ok(y, x)));
}

/* ---------------- words: checking what someone said or typed ---------------- */
const wsNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
/* what to check: the whole thing run together ("base ball" -> baseball) and its last word ("um basket" -> basket) */
function wsCands(list){
  const out = [];
  for (const s of (Array.isArray(list) ? list : [list]).slice(0, 5)) {
    const t = wsNorm(String(s ?? '').slice(0, 60)); if (!t) continue;
    const ws = t.split(' ');
    for (const w of [ws.join(''), ws[ws.length - 1]]) if (w && w.length <= 30 && !out.includes(w)) out.push(w);
  }
  return out.slice(0, 8);
}
/* why a word doesn't count, or '' when it does */
function wsWhy(w, r){
  const F = r.L.first, L = r.L.last;
  if (w[0] !== F.toLowerCase()) return `doesn’t start with ${F}`;
  if (w[w.length - 1] !== L.toLowerCase()) return `doesn’t end with ${L}`;
  if (w.length < r.min) return `is too short (${r.min}+ letters)`;
  if (!WS_DICT.set || !WS_DICT.set.has(w)) return 'isn’t in the dictionary';
  return '';
}

/* ---------------- letters: what someone said -> a letter ---------------- */
const WS_SAY = {};   // spoken names of the letters ("bee", "double u", "zed")
('a:a ay eh hey|b:b be bee bea|c:c see sea cee si|d:d dee de|e:e ee|f:f ef eff if|g:g gee jee ji|h:h aitch haitch age each|' +
 'i:i eye aye|j:j jay jae|k:k kay cay okay|l:l el ell elle|m:m em|n:n en|o:o oh owe|p:p pee pea|q:q queue cue kew|r:r are ar our|' +
 's:s es ess|t:t tee tea ti|u:u you yu ewe|v:v vee|w:w doubleu doubleyou|x:x ex|y:y why wye|z:z zed zee')
  .split('|').forEach(s => { const [l, names] = s.split(':'); names.split(' ').forEach(n => { WS_SAY[n] = l.toUpperCase(); }); });
const WS_NATO = 'alpha bravo charlie delta echo foxtrot golf hotel india juliet juliett kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey whisky xray yankee zulu'.split(' ');
function wsLetterFrom(alts){
  const list = (Array.isArray(alts) ? alts : [alts]).map(wsNorm)
    .map(t => t.replace(/^(the )?letters? /, '').replace(/^(i pick|i choose|i say|i ll say|i ll go with|i ll take|let s go with|it s|its|um|uh) /, '').trim())
    .filter(Boolean);
  for (const t of list) {
    const joined = t.replace(/ /g, '');
    if (WS_SAY[joined]) return WS_SAY[joined];                       // "b", "bee", "double u"
    const m = t.match(/^(\S+) (for|as in|like) (\S+)/);              // "b for ball"
    if (m) return WS_SAY[m[1]] || m[3][0].toUpperCase();
    if (WS_NATO.includes(joined)) return joined[0].toUpperCase();     // "tango"
  }
  const t = list[0] ? list[0].replace(/ /g, '') : '';                // any other word: its first letter ("banana" -> B)
  return t ? t[0].toUpperCase() : null;
}

/* =====================================================================
   HOST
   ===================================================================== */
function wsStart(){
  const S = H.S;
  for (const id of S.order) S.players[id].waiting = false;
  const parts = S.order.filter(id => { const q = S.players[id]; return q.online && !q.spec && !(id === S.hostPid && !S.settings.hostPlays); });
  if (parts.length < 2) { fxTo(S.hostPid, { kind: 'toast', msg: 'You need at least 2 beans online to play 🥪' }); queueBroadcast(); return false; }
  if (!WS_DICT.set) {
    fxTo(S.hostPid, { kind: 'toast', msg: WS_DICT.err ? '📚 The word list didn’t load. Trying again…' : '📚 Still loading the word list. Try again in a few seconds.' });
    wsDictLoad().catch(() => {}); queueBroadcast(); return false;
  }
  if (S.settings.wgame === 'chain') return wcStart(parts);
  // the two letter pickers take turns down the player list, so everyone gets to pick
  const level = nextLevel(S), k = S.wTurn || 0;
  S.wTurn = k + 1;
  const pickers = { first: parts[k % parts.length], last: parts[(k + 1) % parts.length] };
  S.r = { kind: 'words', n: ++S.round, level, min: WS_MIN[level - 1] || 3, players: parts, pickers, L: { first: null, last: null }, auto: {},
          pickEnds: Date.now() + WS_PICK_MS, playStart: 0, playEnds: 0, shown: false, limit: (S.settings.wtime || 45) * 1000,
          count: 0, lastTry: {}, miss: {}, win: null, rv: null };
  S.phase = 'wpick'; queueBroadcast(); return true;
}
function wsSetLetter(which, l, auto){
  const r = H.S.r; r.L[which] = l; if (auto) r.auto[which] = 1;
  if (r.L.first && r.L.last) wsToPlay();
}
// time's up (or a picker left): the game picks the missing letters, always a pair with enough words
function wsAutoPick(only){
  const r = H.S.r;
  for (const which of ['first', 'last']) {
    if (r.L[which] || (only && only !== which)) continue;
    const ok = wsOkLetters(which === 'first' ? r.L.last : r.L.first, which, r.min);
    r.L[which] = ok.length ? pick(ok) : 'S'; r.auto[which] = 1;
  }
  if (r.L.first && r.L.last) wsToPlay();
}
function wsToPlay(){
  const S = H.S, r = S.r; if (!r || S.phase !== 'wpick') return;
  r.playStart = Date.now() + WS_CD_MS; r.playEnds = r.playStart + r.limit; r.shown = false;
  r.count = wsCount(r.L.first, r.L.last, r.min);
  S.phase = 'wplay'; queueBroadcast();
}
function wsToRes(){
  const S = H.S, r = S.r; if (!r || S.phase !== 'wplay') return;
  const win = r.win, deltas = {};
  if (win) {
    const mult = 1 + (r.level - 1) * .25;
    win.extra = Math.max(0, win.w.length - r.min);
    win.pts = Math.round((100 + 20 * win.extra) * mult / 5) * 5;     // longer words score more
    deltas[win.pid] = win.pts;
    if (S.players[win.pid]) S.players[win.pid].score += win.pts;
  }
  const all = wsFits(r.L.first, r.L.last, r.min).filter(w => !win || w !== win.w);
  const ex = shuffle(all.filter(w => w.length <= r.min + 3)).slice(0, 6).sort((a, b) => a.length - b.length || a.localeCompare(b));
  const longest = all.reduce((a, w) => w.length > a.length ? w : a, '');
  let dare = null;
  if (S.settings.dares) {
    const D = window.DARES || {}, pool = (D.words && D.words.length) ? D.words : [];
    const who = r.players.filter(id => S.players[id] && (!win || id !== win.pid));
    if (pool.length && who.length) dare = { pid: pick(who), text: pick(pool) };
  }
  r.rv = { win, deltas, ex, longest: ex.includes(longest) ? '' : longest, count: r.count, miss: r.miss, dare, at: Date.now() + 300 };
  S.done++; S.phase = 'wres'; queueBroadcast();
}
function wsTick(now){
  const S = H.S, r = S.r; if (!r || r.kind !== 'words') return;
  if (r.game === 'chain') return wcTick(now);
  if (S.phase === 'wpick' && now > r.pickEnds) wsAutoPick();
  else if (S.phase === 'wplay') {
    if (!r.shown && now >= r.playStart) { r.shown = true; queueBroadcast(); }   // the letters appear for everyone at once
    else if (now > r.playEnds) wsToRes();
  }
}
function wsSkip(){
  const S = H.S;
  if (S.r && S.r.game === 'chain') return wcSkip();
  if (S.phase === 'wpick') wsAutoPick();
  else if (S.phase === 'wplay') wsToRes();
}
function wsRemove(pid){
  const S = H.S, r = S.r;
  if (r.game === 'chain') return wcRemove(pid);
  r.players = r.players.filter(x => x !== pid);
  if (S.phase !== 'wres' && r.players.length < 2) {
    S.phase = 'lobby'; S.r = null;
    fxAll({ kind: 'toast', msg: 'Round cancelled — not enough beans left 😅', big: true });
    return;
  }
  if (S.phase === 'wpick') for (const which of ['first', 'last']) if (r.pickers[which] === pid && !r.L[which]) wsAutoPick(which);
}
/* messages from players; returns true when the view changed */
function wsRecv(pid, d){
  const S = H.S, r = S.r; if (!r || r.kind !== 'words' || !r.players.includes(pid)) return false;
  if (r.game === 'chain') return wcRecv(pid, d);
  const now = Date.now(), name = S.players[pid].name;
  switch (d.t) {
    case 'wletter': {
      if (S.phase !== 'wpick') return false;
      const which = r.pickers.first === pid ? 'first' : r.pickers.last === pid ? 'last' : null;
      if (!which || r.L[which]) return false;
      const l = String(d.l || '').toUpperCase(); if (!WS_ABC.includes(l)) return false;
      const other = which === 'first' ? r.L.last : r.L.first;
      if (!wsOkLetters(other, which, r.min).includes(l)) {
        const pair = which === 'first' ? `${l}…${other}` : `${other}…${l}`;
        fxTo(pid, { kind: 'toast', msg: other ? `😬 Hardly any words go ${pair}. Pick another letter!` : `😬 ${l} is too hard at this level. Pick another letter!`, sound: 'buzz' });
        return true;
      }
      wsSetLetter(which, l); return true;
    }
    case 'wword': {
      if (S.phase !== 'wplay' || !r.shown || r.win || now < r.playStart) return false;
      if (now - (r.lastTry[pid] || 0) < 1000) return false;
      if (!WS_DICT.set) { fxTo(pid, { kind: 'toast', msg: '📚 One sec, the host is still loading the word list…' }); return false; }
      const cands = wsCands(d.w); if (!cands.length) return false;
      r.lastTry[pid] = now;
      const hit = cands.find(w => !wsWhy(w, r));
      if (hit) { r.win = { pid, w: hit, ms: now - r.playStart }; wsToRes(); return true; }
      r.miss[pid] = (r.miss[pid] || 0) + 1;
      const shown = cands.find(w => w[0] === r.L.first.toLowerCase()) || cands[0];
      fxAll({ kind: 'toast', msg: `❌ ${name}: “${shown.toUpperCase()}” ${wsWhy(shown, r)}`, sound: 'buzz' });
      return true;
    }
  }
  return false;
}
/* what each player may see: the pickers see their own letter; nobody sees the letters until they appear for everyone */
function wsView(v, pid){
  const S = H.S, r = S.r, ph = S.phase, inR = r.players.includes(pid);
  if (r.game === 'chain') return wcView(v, pid);
  const R = v.r = { kind: 'words', n: r.n, level: r.level, min: r.min, pickers: r.pickers, locked: { first: !!r.L.first, last: !!r.L.last }, auto: r.auto, limit: r.limit };
  if (ph === 'wpick') {
    R.ends = r.pickEnds;
    const which = !inR ? null : r.pickers.first === pid ? 'first' : r.pickers.last === pid ? 'last' : null;
    if (which) {
      v.me.pick = which; v.me.letter = r.L[which];
      if (!r.L[which]) v.me.ok = wsOkLetters(which === 'first' ? r.L.last : r.L.first, which, r.min);
    }
  }
  if (ph === 'wplay') {
    R.start = r.playStart; R.ends = r.playEnds;
    if (r.shown) { R.L = r.L; R.count = r.count; }
    if (inR) v.me.miss = r.miss[pid] || 0;
  }
  if (ph === 'wres') { R.L = r.L; R.rv = r.rv; }
}

/* =====================================================================
   CLIENT
   ===================================================================== */
UI.wSel = null;    // the letter a picker has chosen but not locked in yet
UI.wHeard = '';    // what the microphone heard last
UI.wTick = '';
const WS_SR = (typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)) || null;
const WS_MIC = { rec: null };
const WS_MIC_ERR = {
  'not-allowed': '🎤 The microphone is blocked. Allow it for this site in your browser settings, or tap and type instead.',
  'service-not-allowed': '🎤 Voice isn’t allowed in this browser. Tap and type instead.',
  'no-speech': '🤫 Didn’t hear anything. Tap the mic and try again.',
  'audio-capture': '🎤 No microphone found. Tap and type instead.',
  'network': '📡 Voice needs a good internet connection. Tap and type instead.',
  'language-not-supported': '🎤 Voice doesn’t work in this language here. Tap and type instead.'
};
/* tap to talk: listens for one thing said, then hands over what it heard (up to 5 guesses at it) */
function wsListen(onAlts){
  if (!WS_SR) { toast('🎤 Voice doesn’t work in this browser. Tap and type instead.'); return; }
  if (WS_MIC.rec) { wsStop(); return; }                // tapping again stops listening
  const rec = new WS_SR();
  rec.lang = /^en/i.test(navigator.language || '') ? navigator.language : 'en-US';
  rec.interimResults = false; rec.maxAlternatives = 5; rec.continuous = false;
  rec.onresult = e => {
    const res = e.results && e.results[0]; if (!res) return;
    const alts = []; for (let i = 0; i < res.length; i++) if (res[i] && res[i].transcript) alts.push(res[i].transcript);
    if (alts.length) onAlts(alts);
  };
  rec.onerror = e => { const m = WS_MIC_ERR[e.error]; if (m) toast(m); };
  rec.onend = () => { if (WS_MIC.rec === rec) { WS_MIC.rec = null; wsMicUI(); } };
  WS_MIC.rec = rec;
  try { rec.start(); vib(30); } catch (e) { WS_MIC.rec = null; toast('🎤 Couldn’t start the microphone. Tap and type instead.'); }
  wsMicUI();
}
function wsStop(){ const rec = WS_MIC.rec; WS_MIC.rec = null; if (rec) { try { rec.abort(); } catch (e) {} } wsMicUI(); }
function wsMicUI(){
  const b = $('#wMic'); if (!b) return;
  const on = !!WS_MIC.rec; b.classList.toggle('on', on); b.textContent = on ? '🎙️ Listening… (tap to stop)' : b.dataset.label;
}
const wsMicHTML = label => WS_SR ? `<button class="btn big blue wmic" id="wMic" data-label="${label}">${label}</button>` : '';
const wsHeardHTML = () => UI.wHeard ? `🎤 Heard “${esc(UI.wHeard)}”` : '';
const wsName = id => esc(P(id).name) + (id === ME.pid ? ' (you)' : '');
const wsNote = () => { const me = V.me; return me.wait ? 'You joined mid-round — you’re in the next one!' : me.spec ? '' : V.isHost && !V.set.hostPlays ? 'You’re just hosting this round.' : ''; };
/* [B] [ ] [ ] [ ] [T]: the two letters with a gap for the shortest word allowed */
function wsTilesHTML(f, l, min){
  return `<div class="wtiles"><span class="wtile">${esc(f || '?')}</span>${'<span class="wtile blank"></span>'.repeat(Math.max(1, min - 2))}<span class="wtile dots">…</span><span class="wtile">${esc(l || '?')}</span></div>`;
}
const wsWordHTML = w => `<div class="wtiles word" style="--n:${w.length}">${[...w.toUpperCase()].map((c, i, a) => `<span class="wtile${i && i < a.length - 1 ? ' mid' : ''}">${esc(c)}</span>`).join('')}</div>`;

/* ---------- letter picking ---------- */
function drawWPick(){
  const r = V.r, me = V.me, mine = me.pick;
  let h = roundBanner();
  if (mine && !me.letter) {
    if (UI.wSel && me.ok && !me.ok.includes(UI.wSel)) UI.wSel = null;
    h += `<div class="card center"><div class="lbl">🎤 You pick the ${mine === 'first' ? 'FIRST' : 'LAST'} letter</div>
      <h2>${mine === 'first' ? 'Your letter starts the word' : 'Your letter ends the word'}</h2>
      ${wsMicHTML('🎤 Tap and say a letter')}${WS_SR ? '<p class="small muted">Say it like “B”, “bee” or “B for ball”. Or tap one below.</p>' : '<p class="small muted">Tap a letter.</p>'}
      <div class="wbig" id="wSel">${esc(UI.wSel || '?')}</div><p class="small" id="wHeard">${wsHeardHTML()}</p>
      <div class="wgrid" id="wGrid"></div>
      <button class="btn big pink" id="wLock" style="margin-top:12px"${UI.wSel ? '' : ' disabled'}>✅ Lock in ${esc(UI.wSel || '')}</button>
      <div class="timer" data-ends="${r.ends}"></div></div>`;
  } else if (mine) {
    const other = r.pickers[mine === 'first' ? 'last' : 'first'];
    h += `<div class="card center"><div class="lbl">✅ Locked in</div><div class="wbig">${esc(me.letter)}</div>
      <p>Your letter ${mine === 'first' ? 'starts' : 'ends'} the word.<br>Waiting for <b>${wsName(other)}</b>…</p><div class="timer" data-ends="${r.ends}"></div></div>`;
  } else {
    h += `<div class="card center"><div class="big-emoji wiggle">🥪</div><h2>Picking the letters…</h2>${wsNote() ? `<p class="muted">${wsNote()}</p>` : ''}<div class="timer big" data-ends="${r.ends}"></div></div>`;
  }
  h += `<div class="card"><h3>🔤 Who’s picking</h3><div id="wPickers"></div>
    <p class="small" style="margin-top:10px">When the letters appear, say a word that <b>starts</b> with the first letter and <b>ends</b> with the last one, at least <b>${r.min} letters</b> long. First real word wins. Longer words score more.</p></div>`;
  $('#app').innerHTML = h;
  const lock = () => { if (UI.wSel && send({ t: 'wletter', l: UI.wSel })) { sfx('pop'); vib(40); wsStop(); } };
  if ($('#wLock')) $('#wLock').onclick = lock;
  if ($('#wMic')) $('#wMic').onclick = () => wsListen(alts => {
    UI.wHeard = alts[0];
    const l = wsLetterFrom(alts);
    if ($('#wHeard')) $('#wHeard').innerHTML = wsHeardHTML() + (l ? ` → <b>${esc(l)}</b>` : '');
    if (l) wsSelect(l);
  });
  patchWPick();
}
function wsSelect(l){
  const ok = V.me.ok || WS_ABC;
  if (!ok.includes(l)) { toast(`😬 ${l} won’t work this round. Pick another letter!`); sfx('buzz'); return; }
  UI.wSel = l; sfx('click');
  if ($('#wSel')) $('#wSel').textContent = l;
  if ($('#wLock')) { $('#wLock').disabled = false; $('#wLock').textContent = '✅ Lock in ' + l; }
  $$('#wGrid button').forEach(b => b.classList.toggle('on', b.dataset.l === l));
}
function patchWPick(){
  const r = V.r, me = V.me, g = $('#wGrid');
  if (g && me.ok) {
    if (UI.wSel && !me.ok.includes(UI.wSel)) {   // the other picker's letter just ruled yours out
      UI.wSel = null; $('#wSel').textContent = '?'; $('#wLock').disabled = true; $('#wLock').textContent = '✅ Lock in';
      toast('😬 That letter won’t work with the other pick. Choose again!');
    }
    g.innerHTML = WS_ABC.map(x => `<button data-l="${x}" class="${UI.wSel === x ? 'on' : ''}"${me.ok.includes(x) ? '' : ' disabled'}>${x}</button>`).join('');
    $$('#wGrid button').forEach(b => b.onclick = () => wsSelect(b.dataset.l));
  }
  const pk = $('#wPickers');
  if (pk) pk.innerHTML = ['first', 'last'].map(w => `<div class="wpk"><span class="chip">${w === 'first' ? '1️⃣ First letter' : '🔚 Last letter'}</span> <b>${wsName(r.pickers[w])}</b> <span class="wst">${r.locked[w] ? '✅ locked in' : '⏳ thinking…'}</span></div>`).join('');
}

/* ---------- the race ---------- */
function drawWPlay(){
  if (V.r.game === 'chain') return drawCPlay();
  const r = V.r, me = V.me;
  let h = roundBanner();
  if (!r.L) {
    h += `<div class="card center"><div class="lbl">Letters coming in…</div><div class="cdn wcd" data-cdto="${r.start}">3</div>
      <p class="small muted">Starts with ? · ends with ? · at least ${r.min} letters</p></div>`;
  } else {
    h += `<div class="card center"><div class="lbl">Starts with ${esc(r.L.first)} · ends with ${esc(r.L.last)} · at least ${r.min} letters</div>
      ${wsTilesHTML(r.L.first, r.L.last, r.min)}<div class="timer big" data-ends="${r.ends}"></div>`;
    if (me.inR) h += `${wsMicHTML('🎤 Tap and say your word')}<p class="small" id="wHeard">${wsHeardHTML()}</p>
        <div class="row" style="margin-top:6px"><input id="wIn" class="grow" maxlength="30" placeholder="${WS_SR ? '…or type a word' : 'Type a word'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button class="btn pink" id="wGo">Send</button></div>
        <p class="small muted">First real word wins. Every letter past ${r.min} is worth bonus points.</p>`;
    else h += `<p class="muted">${wsNote() || 'Watch the race!'}</p>`;
    h += '</div>';
  }
  h += `<div class="card small">🔤 Letters picked by <b>${wsName(r.pickers.first)}</b>${r.auto.first ? ' (🎲 the game picked)' : ''} and <b>${wsName(r.pickers.last)}</b>${r.auto.last ? ' (🎲 the game picked)' : ''}</div>`;
  $('#app').innerHTML = h;
  const inp = $('#wIn');
  if (inp) {
    const go = () => { const t = inp.value.trim(); if (!t) { inp.focus(); return; } if (send({ t: 'wword', w: [t] })) { inp.value = ''; sfx('click'); } inp.focus(); };
    $('#wGo').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  if ($('#wMic')) $('#wMic').onclick = () => wsListen(alts => {
    UI.wHeard = alts[0];
    if ($('#wHeard')) $('#wHeard').innerHTML = wsHeardHTML();
    if (send({ t: 'wword', w: alts })) sfx('click');
  });
}

/* ---------- results ---------- */
function patchWPlay(){ if (V.r.game === 'chain') patchCPlay(); }
function drawWRes(){
  if (V.r.game === 'chain') return drawCRes();
  const r = V.r, rv = r.rv, win = rv.win, me = V.me;
  let h = `<div class="card center"><div class="lbl">Round ${r.n} results · ${esc(r.L.first)}…${esc(r.L.last)}</div>${win
    ? `<div class="big-emoji">🏆</div><h2>${esc(P(win.pid).name)}${win.pid === ME.pid ? ' (YOU!)' : ''} wins!</h2>${wsWordHTML(win.w)}
       <p>in <b class="accent" style="font-size:22px">${(win.ms / 1000).toFixed(1)}s</b> · ${win.w.length} letters${win.extra ? ` (${win.extra} bonus)` : ''}</p><div class="pts">+${win.pts}</div>`
    : `<div class="big-emoji">🤯</div><h2>Nobody found one!</h2><p>${esc(r.L.first)}…${esc(r.L.last)} was a tough one.</p>`}</div>`;
  if (rv.ex.length || rv.longest) h += `<div class="card center"><h3>📚 Words that would have worked</h3><div class="wwords">${rv.ex.map(w => `<span class="chip">${esc(w.toUpperCase())}</span>`).join('')}</div>
    ${rv.longest ? `<p class="small">Longest one: <b>${esc(rv.longest.toUpperCase())}</b> (${rv.longest.length} letters)</p>` : ''}<p class="small muted">${rv.count} word${rv.count === 1 ? '' : 's'} in the dictionary fit ${esc(r.L.first)}…${esc(r.L.last)}.</p></div>`;
  if (rv.dare) h += `<div class="card dare center"><div class="lbl">🎲 Dare time for</div><h2>${esc(P(rv.dare.pid).name)}${rv.dare.pid === ME.pid ? ' (YOU 😬)' : ''}</h2><p class="dtext">${esc(rv.dare.text)}</p></div>`;
  const misses = Object.entries(rv.miss || {}).filter(([, n]) => n);
  if (misses.length) h += `<div class="card small center">❌ Wrong tries: ${misses.map(([id, n]) => `<b>${esc(P(id).name)}</b> ${n}`).join(' · ')}</div>`;
  h += `<div class="card"><h3>🏆 Scores</h3>${scoreHTML(rv.deltas)}</div>`;
  if (V.isHost) h += `<button class="btn big pink" id="nextBtn">▶ Next round — Level ${V.nextLevel} ${lvlEmoji(V.nextLevel)}</button>
    <div class="row" style="margin-top:12px"><button class="btn grow white" id="lobbyBtn">🏠 Back to lobby</button><button class="btn grow red" id="endBtn2">🛑 End lobby</button></div>`;
  else h += `<p class="center muted">⏳ Waiting for the host to start the next round…</p>`;
  $('#app').innerHTML = h;
  bindAfter();
  if (hostNow() - rv.at < 6000) { if (win && win.pid === ME.pid) { sfx('fanfare'); confetti(200); } else if (win) { sfx('ding'); confetti(50); } else sfx('sad'); }
  wsClaim();
}
function wsClaim(){
  const k = V.code + ':' + V.round; if (UI.claimed.includes(k)) return;
  UI.claimed.push(k); LS.set('claimed', UI.claimed.slice(-200));
  if (V.me.inR) { const st = LS.get('stats', { g: 0, w: 0, i: 0 }), w = V.r.rv.win; st.g++; if (w && w.pid === ME.pid) st.w++; LS.set('stats', st); }
}

/* ---------- lobby ---------- */
function wsSettingsHTML(){
  const s = V.set, t = s.wtime || 45, ct = s.ctime || 15, chain = s.wgame === 'chain';
  return `<div class="card" id="settings"><h3>⚙️ Game settings</h3>
  <div class="lbl">Which game?</div>
  <div class="seg" id="sWGame"><button data-g="sandwich">🥪 Word Sandwich</button><button data-g="chain">🔗 Word Chain</button></div>
  <p class="small muted" id="wGameHint" style="margin:4px 0 12px"></p>
  <div class="sgrid">
    <label id="lWTime"${chain ? ' class="hidden"' : ''}>⏱ Time to find a word<select id="sWTime">${WS_TIMES.map(x => `<option value="${x}" ${t == x ? 'selected' : ''}>${x} seconds</option>`).join('')}</select></label>
    <label id="lCTime"${chain ? '' : ' class="hidden"'}>⏱ Time per turn<select id="sCTime">${WC_TIMES.map(x => `<option value="${x}" ${ct == x ? 'selected' : ''}>${x} seconds</option>`).join('')}</select></label>
    <label>📈 Difficulty now<select id="sLvl">${[1,2,3,4,5].map(l => `<option value="${l}" ${V.level == l ? 'selected' : ''}>Level ${l} — ${WS_MIN[l - 1]}+ letters ${lvlEmoji(l)}</option>`).join('')}</select></label>
    <label>⬆️ Level up every<select id="sEvery">${[1,2,3].map(n => `<option value="${n}" ${s.every == n ? 'selected' : ''}>${n} round${n > 1 ? 's' : ''}</option>`).join('')}</select></label>
  </div>
  <p class="small muted">🎤 Voice works in Chrome, Edge and Safari, using the browser’s own speech service (Google’s in Chrome, Apple’s in Safari). No mic? Anyone can tap and type instead.</p>
  <p class="small" id="wDictNote"></p>
  <label class="tog"><input type="checkbox" id="sDares" ${s.dares ? 'checked' : ''}> 🎲 A loser gets a dare</label>
  <label class="tog"><input type="checkbox" id="sPlay" ${s.hostPlays ? 'checked' : ''}> 🎮 I'm playing too</label>
  </div>`;
}
function wsDictNote(){
  const el = typeof document !== 'undefined' && document.getElementById && document.getElementById('wDictNote'); if (!el) return;
  el.textContent = WS_DICT.set ? `📚 Word list ready: ${WS_DICT.n.toLocaleString()} words` : WS_DICT.err ? '📚 The word list didn’t load. Check your internet; it tries again when you press Start.' : '📚 Loading the word list…';
}
const WS_GAME_HINT = {
  sandwich: 'Each round, two players pick a first and a last letter. Then everyone races to say a word that starts and ends with them. First real word wins; longer words score more.',
  chain: 'Take turns saying a word that starts with the last letter of the word before (apple → egg → giraffe). No repeats. Run out of time and you’re out; the last bean standing wins.'
};
const wsGame = () => (V && V.set && V.set.wgame === 'chain') ? 'chain' : 'sandwich';
const wsGameName = () => wsGame() === 'chain' ? 'Word Chain' : 'Word Sandwich';
const wsBrand = () => wsGame() === 'chain' ? '🔗 Word Chain' : '🥪 Word Sandwich';
const wsLogoHTML = () => wsGame() === 'chain'
  ? '<div class="wlogo" id="wLogo" data-g="chain"><span class="bread">WORD</span><span class="fill">🔗🔗🔗</span><span class="bread">CHAIN</span><small>apple → egg → giraffe…</small></div>'
  : '<div class="wlogo" id="wLogo" data-g="sandwich"><span class="bread">WORD</span><span class="fill">🥬🍅🧀</span><span class="bread">SANDWICH</span><small>first letter · your word · last letter</small></div>';
function wsStartHint(n){
  const min = WS_MIN[V.level - 1];
  return wsGame() === 'chain' ? `${n} players · ${V.set.ctime || 15} s per turn · ${min}+ letters` : `${n} players · ${V.set.wtime || 45} s to find a word · ${min}+ letters`;
}
function wsRulesHTML(){
  const s = V.set, min = WS_MIN[V.level - 1], tail = `words of <b>${min}+ letters</b> · dares <b>${s.dares ? 'on' : 'off'}</b> · level up every <b>${s.every}</b> round${s.every > 1 ? 's' : ''}`;
  return wsGame() === 'chain'
    ? `🔗 <b>Word Chain:</b> each word starts with the last letter of the one before. Run out of time and you’re out.<br>⏱ <b>${s.ctime || 15} s</b> per turn · ${tail}`
    : `🥪 <b>Word Sandwich:</b> two players pick a first and a last letter, then everyone races to say a word that fits.<br>⏱ <b>${s.wtime || 45} s</b> to find a word · ${tail}`;
}
// lobby: the game switch, which time setting shows, and the logo all follow the host's choice
function wsPatchLobby(){
  const g = wsGame();
  $$('#sWGame button').forEach(b => b.classList.toggle('on', b.dataset.g === g));
  if ($('#wGameHint')) $('#wGameHint').textContent = WS_GAME_HINT[g];
  if ($('#lWTime')) $('#lWTime').classList.toggle('hidden', g === 'chain');
  if ($('#lCTime')) $('#lCTime').classList.toggle('hidden', g !== 'chain');
  const logo = $('#wLogo'); if (logo && logo.dataset.g !== g) { logo.outerHTML = wsLogoHTML(); }
  document.title = g === 'chain' ? 'Word Chain 🔗' : 'Word Sandwich 🥪';
}
// entering a Word Sandwich lobby: the host's device loads the word list
function wsEnter(){
  if (isHostDev()) wsDictLoad().then(() => { if (H.S) queueBroadcast(); }).catch(() => toast('📚 Couldn’t load the word list. Check your internet connection.'));
}

/* ---------- events, timers ---------- */
function wsScreenKey(base){
  const v = V, r = v.r;
  // chain: redraw for every new turn, and when its countdown ends
  if (r.game === 'chain' && v.phase === 'wplay') return `${base}|c|${r.ti}|${r.start}|${hostNow() >= r.start}`;
  if (v.phase === 'wpick') return `${base}|${v.me.pick || ''}|${v.me.letter || ''}`;
  if (v.phase === 'wplay') return `${base}|${r.L ? r.L.first + r.L.last : 'cd'}`;
  if (v.phase === 'wres') return `${base}|${r.rv.at}`;
  return base;
}
function wsOnView(prev, v){
  if (v.mode === 'words' && typeof document !== 'undefined') document.title = v.set && v.set.wgame === 'chain' ? 'Word Chain 🔗' : 'Word Sandwich 🥪';
  const newPhase = !prev || prev.phase !== v.phase || prev.round !== v.round;
  if (newPhase) {
    wsStop(); UI.wHeard = '';
    if (v.phase === 'wpick') {
      UI.wSel = null; sfx('whoosh'); vib(60);
      if (v.r.level > UI.lastLevel) setTimeout(() => { toast(`⬆️ LEVEL ${v.r.level}! Words need ${WS_MIN[v.r.level - 1]}+ letters now`, true); sfx('fanfare'); }, 300);
      UI.lastLevel = v.r.level;
    }
  }
  const r = v.r; if (!r || r.kind !== 'words') return;
  if (r.game === 'chain') {
    const pr = prev && prev.round === v.round && prev.r && prev.r.game === 'chain' ? prev.r : null;
    if (v.phase === 'wplay' && pr && r.len > pr.len) sfx('ding');            // a word joined the chain
    if (v.phase === 'wplay' && (!pr || pr.ti !== r.ti || pr.start !== r.start)) {             // a new turn
      UI.wHeard = '';
      if (r.order[r.ti] === ME.pid && v.me.inR) { sfx('boing'); vib([120, 60, 120]); }
    }
    return;
  }
  if (v.phase === 'wplay' && r.L && !(prev && prev.round === v.round && prev.r && prev.r.L)) { sfx('ding'); vib([80, 40, 80]); }   // the letters just appeared
}
function wsTicker(now){
  if (!inRoom() || !V || V.mode !== 'words' || !V.r || V.r.kind !== 'words' || (V.phase !== 'wpick' && V.phase !== 'wplay')) return;
  const chain = V.r.game === 'chain';
  if (chain && screenKey() !== lastKey) render();           // a chain turn's countdown just ended
  const r = V.r, pre = V.phase === 'wplay' && (chain ? r.start > now : !r.L) ? Math.ceil((r.start - now) / 1000) : 0, left = Math.ceil((r.ends - now) / 1000);
  const beat = pre > 0 ? 'p' + pre : (left <= 5 && left > 0) ? 'l' + left : '';
  const key = `${V.round}:${V.phase}:${chain ? r.ti + ':' + r.start : ''}:${beat}`;
  if (!beat || key === UI.wTick) return;
  UI.wTick = key; sfx('tick');
  if (beat[0] === 'l' && V.phase === 'wplay' && V.me.inR && (!chain || r.order[r.ti] === ME.pid)) vib(80);
}

/* =====================================================================
   WORD CHAIN — same lobby and word list; the host picks it in the settings.
   Players take turns in a random order. Each word must start with the last
   letter of the word before (apple → egg → giraffe), be long enough for the
   level, be in the word list and not already said this round. Run out of
   time (or give up) and you're out; the last bean standing wins. Turns get
   1 s shorter for every 8 words in the chain (never under 5 s), so rounds end.
   ===================================================================== */
const WC_TIMES = [8, 10, 15, 20, 30];          // seconds per turn (host setting)
const WC_CD_MS = 3000, WC_GAP_MS = 1500;       // countdown before the first turn; pause after someone is out
const wcTurnMs = r => Math.max(5000, r.turnMs - Math.floor(r.chain.length / 8) * 1000);
const wcNeed = r => r.chain.length ? r.chain[r.chain.length - 1].w.slice(-1) : '';   // the next word's first letter ('' = any word)

function wcStart(parts){
  const S = H.S, level = nextLevel(S), order = shuffle(parts);
  S.r = { kind: 'words', game: 'chain', n: ++S.round, level, min: WS_MIN[level - 1] || 3, players: parts, order, alive: order.slice(), out: [], why: {},
          ti: 0, turnMs: (S.settings.ctime || 15) * 1000, turnStart: Date.now() + WC_CD_MS, turnEnds: 0, chain: [], lastTry: {}, miss: {}, pts: {}, rv: null };
  S.r.turnEnds = S.r.turnStart + wcTurnMs(S.r);
  S.phase = 'wplay'; queueBroadcast(); return true;
}
// hand the turn to the next player who's still in; delay = pause before their clock starts
function wcNext(delay){
  const r = H.S.r, n = r.order.length;
  for (let k = 1; k <= n; k++) { const i = (r.ti + k) % n; if (r.alive.includes(r.order[i])) { r.ti = i; break; } }
  r.turnStart = Date.now() + delay; r.turnEnds = r.turnStart + wcTurnMs(r);
}
function wcOut(pid, why){
  const S = H.S, r = S.r; if (!r.alive.includes(pid)) return;
  r.alive = r.alive.filter(x => x !== pid); r.out.push(pid); r.why[pid] = why;
  if (why !== 'left') fxAll({ kind: 'toast', msg: `💥 ${S.players[pid].name} is out! ${{ time: '⌛ Time’s up', gave: '🏳️ Gave up', skip: '⏭ Skipped' }[why] || ''}`, big: true, sound: 'sad' });
  if (r.alive.length <= 1) return wcToRes();
  if (r.order[r.ti] === pid) wcNext(WC_GAP_MS);
}
/* why a word doesn't count, or '' when it does */
function wcWhy(w, r){
  const need = wcNeed(r);
  if (need && w[0] !== need) return `doesn’t start with ${need.toUpperCase()}`;
  if (w.length < r.min) return `is too short (${r.min}+ letters)`;
  if (r.chain.some(x => x.w === w)) return 'was already said';
  if (!WS_DICT.set || !WS_DICT.set.has(w)) return 'isn’t in the dictionary';
  return '';
}
function wcRecv(pid, d){
  const S = H.S, r = S.r, now = Date.now(), name = S.players[pid].name;
  const turn = S.phase === 'wplay' && r.order[r.ti] === pid && r.alive.includes(pid), live = turn && now >= r.turnStart;
  switch (d.t) {
    case 'wword': {
      if (!live || now - (r.lastTry[pid] || 0) < 700) return false;
      if (!WS_DICT.set) { fxTo(pid, { kind: 'toast', msg: '📚 One sec, the host is still loading the word list…' }); return false; }
      const cands = wsCands(d.w); if (!cands.length) return false;
      r.lastTry[pid] = now;
      const hit = cands.find(w => !wcWhy(w, r));
      if (hit) {
        const mult = 1 + (r.level - 1) * .25;
        r.pts[pid] = (r.pts[pid] || 0) + Math.round((10 + 5 * Math.max(0, hit.length - r.min)) * mult / 5) * 5;
        r.chain.push({ w: hit, pid });
        wcNext(0); return true;
      }
      r.miss[pid] = (r.miss[pid] || 0) + 1;
      const need = wcNeed(r), shown = cands.find(w => !need || w[0] === need) || cands[0];
      fxAll({ kind: 'toast', msg: `❌ ${name}: “${shown.toUpperCase()}” ${wcWhy(shown, r)}`, sound: 'buzz' });
      return true;
    }
    case 'wgive': if (!turn || now < r.turnStart) return false; wcOut(pid, 'gave'); return true;
  }
  return false;
}
function wcTick(now){
  const S = H.S, r = S.r; if (S.phase !== 'wplay') return;
  const pid = r.order[r.ti];
  if (pid && now > r.turnEnds) wcOut(pid, 'time');
}
function wcSkip(){ const S = H.S, r = S.r; if (S.phase === 'wplay') wcOut(r.order[r.ti], 'skip'); }
function wcRemove(pid){
  const S = H.S, r = S.r;
  r.players = r.players.filter(x => x !== pid);
  if (S.phase !== 'wres' && r.players.length < 2) { S.phase = 'lobby'; S.r = null; fxAll({ kind: 'toast', msg: 'Round cancelled — not enough beans left 😅', big: true }); return; }
  if (S.phase === 'wplay') wcOut(pid, 'left');
}
function wcToRes(){
  const S = H.S, r = S.r; if (!r || S.phase !== 'wplay') return;
  const winPid = r.alive.length === 1 ? r.alive[0] : null, mult = 1 + (r.level - 1) * .25, deltas = {};
  for (const pid of r.players) if (r.pts[pid]) deltas[pid] = r.pts[pid];
  if (winPid) deltas[winPid] = (deltas[winPid] || 0) + Math.round(150 * mult / 5) * 5;     // last bean standing bonus
  for (const pid in deltas) if (S.players[pid]) S.players[pid].score += deltas[pid];
  const longest = r.chain.reduce((a, x) => !a || x.w.length > a.w.length ? x : a, null);
  let dare = null;
  if (S.settings.dares) {
    const D = window.DARES || {}, pool = (D.words && D.words.length) ? D.words : [];
    const first = r.out.find(id => S.players[id]);          // the first bean out gets the dare
    if (pool.length && first) dare = { pid: first, text: pick(pool) };
  }
  r.rv = { win: winPid ? { pid: winPid } : null, chain: r.chain, out: r.out, why: r.why, deltas, longest, dare, miss: r.miss, at: Date.now() + 300 };
  S.done++; S.phase = 'wres'; queueBroadcast();
}
function wcView(v, pid){
  const S = H.S, r = S.r, ph = S.phase, inR = r.players.includes(pid);
  const R = v.r = { kind: 'words', game: 'chain', n: r.n, level: r.level, min: r.min, order: r.order, alive: r.alive, out: r.out, ti: r.ti,
                    start: r.turnStart, ends: r.turnEnds, chain: r.chain.slice(-40), len: r.chain.length, need: wcNeed(r).toUpperCase(), pts: r.pts };
  if (inR) v.me.miss = r.miss[pid] || 0;
  if (ph === 'wres') R.rv = r.rv;
}

/* ---------- Word Chain screens ---------- */
function drawCPlay(){
  const r = V.r, me = V.me, tp = r.order[r.ti], mine = tp === ME.pid && me.inR && r.alive.includes(ME.pid), live = hostNow() >= r.start, nm = tp ? esc(P(tp).name) : '';
  const last = r.chain[r.chain.length - 1];
  let h = roundBanner() + `<div class="card center"><div class="lbl">${mine ? '🎤 Your turn' : `🎤 ${nm}’s turn`}</div>`;
  if (!live) h += `<h2>${mine ? 'Get ready…' : `${nm} is up next`}</h2><div class="cdn" data-cdto="${r.start}">3</div>`;
  else {
    h += last ? `<p class="small muted" style="margin:0">Last word${last.pid ? ` · ${esc(P(last.pid).name)}` : ''}</p>${wsWordHTML(last.w)}
        <p style="margin:10px 0 0">${mine ? 'Your word starts with' : 'Next word starts with'}</p><div class="wtiles"><span class="wtile">${esc(r.need)}</span><span class="wtile dots">…</span></div>`
      : `<h2>${mine ? 'Say ANY word to start the chain!' : `${nm} starts the chain`}</h2>`;
    h += `<p class="small muted">${r.min}+ letters · no repeats</p><div class="timer big" data-ends="${r.ends}"></div>`;
    if (mine) h += `${wsMicHTML('🎤 Tap and say your word')}<p class="small" id="wHeard">${wsHeardHTML()}</p>
      <div class="row" style="margin-top:6px"><input id="wIn" class="grow" maxlength="30" placeholder="${WS_SR ? '…or type a word' : 'Type a word'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button class="btn pink" id="wGo">Send</button></div>
      <button class="btn sm white" id="wGive" style="margin-top:12px">🏳️ Give up</button>`;
    else if (me.inR && !r.alive.includes(ME.pid)) h += '<p class="muted">💥 You’re out this round. Cheer them on!</p>';
  }
  h += `</div><div class="card"><h3>🫘 Still in</h3><div class="wwords" id="cAlive"></div></div>
    <div class="card"><h3>🔗 The chain <span class="muted small" id="cLen"></span></h3><div class="wchain" id="cChain"></div></div>`;
  $('#app').innerHTML = h;
  const inp = $('#wIn');
  if (inp) {
    const go = () => { const t = inp.value.trim(); if (!t) { inp.focus(); return; } if (send({ t: 'wword', w: [t] })) { inp.value = ''; sfx('click'); } inp.focus(); };
    $('#wGo').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  if ($('#wMic')) $('#wMic').onclick = () => wsListen(alts => {
    UI.wHeard = alts[0];
    if ($('#wHeard')) $('#wHeard').innerHTML = wsHeardHTML();
    if (send({ t: 'wword', w: alts })) sfx('click');
  });
  if ($('#wGive')) $('#wGive').onclick = async () => { if (await ask('Give up?', 'You’re out for the rest of this round.', '🏳️ Give up', 'Keep going')) send({ t: 'wgive' }); };
  patchCPlay();
}
function patchCPlay(){
  const r = V.r, tp = r.order[r.ti];
  if ($('#cAlive')) $('#cAlive').innerHTML = r.order.map(id => { const inn = r.alive.includes(id); return `<span class="chip${inn && id === tp ? ' now' : ''}${inn ? '' : ' outc'}">${inn ? (id === tp ? '🎤' : '🫘') : '💥'} ${wsName(id)}${r.pts[id] ? ` · ${r.pts[id]}` : ''}</span>`; }).join('');
  if ($('#cLen')) $('#cLen').textContent = r.len ? `(${r.len} word${r.len > 1 ? 's' : ''}${r.len > 12 ? ', newest first' : ''})` : '';
  if ($('#cChain')) $('#cChain').innerHTML = r.len ? r.chain.slice(-12).reverse().map((x, i) => `<span class="chip${i ? '' : ' now'}">${esc(x.w.toUpperCase())}</span>`).join('<span class="arr">←</span>') : '<p class="small muted">No words yet.</p>';
}
function drawCRes(){
  const r = V.r, rv = r.rv, win = rv.win, n = rv.chain.length;
  let h = `<div class="card center"><div class="lbl">Round ${r.n} results · Word Chain</div>${win
    ? `<div class="big-emoji">🏆</div><h2>${esc(P(win.pid).name)}${win.pid === ME.pid ? ' (YOU!)' : ''} wins!</h2><p>Last bean standing after a chain of <b>${n}</b> word${n === 1 ? '' : 's'}.</p>${rv.deltas[win.pid] ? `<div class="pts">+${rv.deltas[win.pid]}</div>` : ''}`
    : '<div class="big-emoji">🤯</div><h2>Nobody won!</h2>'}</div>`;
  if (rv.longest) h += `<div class="card center"><h3>📏 Longest word</h3>${wsWordHTML(rv.longest.w)}<p class="small">by <b>${esc(P(rv.longest.pid).name)}</b></p></div>`;
  if (n) h += `<div class="card"><h3>🔗 The whole chain</h3><div class="wchain">${rv.chain.map(x => `<span class="chip">${esc(x.w.toUpperCase())}</span>`).join('<span class="arr">→</span>')}</div></div>`;
  if (rv.out.length) h += `<div class="card small center">💥 Out: ${rv.out.map(id => `<b>${esc(P(id).name)}</b> (${{ time: 'time ran out', gave: 'gave up', skip: 'skipped', left: 'left' }[rv.why[id]] || 'out'})`).join(' → ')}</div>`;
  if (rv.dare) h += `<div class="card dare center"><div class="lbl">🎲 Dare time for</div><h2>${esc(P(rv.dare.pid).name)}${rv.dare.pid === ME.pid ? ' (YOU 😬)' : ''}</h2><p class="dtext">${esc(rv.dare.text)}</p></div>`;
  h += `<div class="card"><h3>🏆 Scores</h3>${scoreHTML(rv.deltas)}</div>`;
  if (V.isHost) h += `<button class="btn big pink" id="nextBtn">▶ Next round — Level ${V.nextLevel} ${lvlEmoji(V.nextLevel)}</button>
    <div class="row" style="margin-top:12px"><button class="btn grow white" id="lobbyBtn">🏠 Back to lobby</button><button class="btn grow red" id="endBtn2">🛑 End lobby</button></div>`;
  else h += '<p class="center muted">⏳ Waiting for the host to start the next round…</p>';
  $('#app').innerHTML = h;
  bindAfter();
  if (hostNow() - rv.at < 6000) { if (win && win.pid === ME.pid) { sfx('fanfare'); confetti(200); } else if (win) { sfx('ding'); confetti(50); } else sfx('sad'); }
  wsClaim();
}
