'use strict';
/* =====================================================================
   CHARADES — one bean acts out words without talking, everyone else guesses.
   Loaded after game.js, heads.js and words.js; game.js calls the cg* functions.
   A turn is one actor against the clock: as many words as they can get through.
   Same room: people shout, and the actor taps whoever got it first.
   Online (on a video call): players type or say their guess and the host's
   device checks it; the actor can still tap a name if someone said it out loud.
   The level goes up only after everyone has acted, so turns stay fair.
   ===================================================================== */

const CG_TIMES = [45, 60, 90, 120];                 // seconds per turn (host setting)
const CG_CD_MS = 3000, CG_READY_MS = 45000;         // countdown; how long an actor has to press "I'm ready"
const CG_SKIPS = 3, CG_GUESS_MS = 700;              // skips per turn; gap between one player's guesses
const CG_CATS = { a: ['🏃', 'Action'], n: ['🐾', 'Animal'], j: ['👷', 'Job'], o: ['📦', 'Thing'], s: ['⚽', 'Sport or game'], p: ['🗺️', 'Place'],
                  c: ['🦸', 'Character'], f: ['😄', 'Feeling'], m: ['🎬', 'Movie'], e: ['🎉', 'Situation'], x: ['💬', 'Saying'] };

/* ---------------- the words: category|what to act|other answers that count (comma separated) ---------------- */
const CG_WORDS = [
[ // 1: quick and obvious
'a|Brushing your teeth|brush teeth','a|Sleeping|asleep,sleep','a|Swimming','a|Dancing','a|Driving a car|driving','a|Taking a selfie|selfie','a|Eating spaghetti|eating noodles,eating pasta',
'a|Washing your hands|hand washing','a|Crying','a|Singing','a|Sneezing','a|Climbing a ladder|climbing','a|Drinking water|drinking','a|Combing your hair|brushing your hair','a|Riding a bicycle|riding a bike,cycling,biking',
'a|Reading a book|reading','a|Baking a cake|baking','a|Knocking on a door|knocking','n|Monkey','n|Elephant','n|Chicken|hen','n|Snake','n|Dog|puppy','n|Cat|kitten','n|Frog','n|Rabbit|bunny','n|Lion','n|Fish','n|Penguin','n|Kangaroo',
'o|Phone|telephone,cellphone','o|Umbrella','o|Guitar','o|Ball','o|Hat|cap','o|Scissors','o|Toothbrush','o|Drum|drums','s|Football|soccer','s|Basketball','s|Boxing','s|Jump rope|skipping rope,skipping',
'j|Doctor','j|Teacher','j|Chef|cook','j|Police officer|policeman,policewoman,cop','f|Happy','f|Angry|mad','f|Tired|sleepy','f|Scared|afraid,frightened'
],
[ // 2: needs a little more acting
'a|Walking a dog|walking the dog','a|Blowing out candles|birthday candles','a|Putting on make-up|makeup,doing makeup','a|Changing a light bulb','a|Ironing clothes|ironing','a|Painting a wall|painting','a|Mopping the floor|mopping','a|Wrapping a present|wrapping a gift',
'a|Feeding a baby','a|Tying your shoelaces|tying your shoes','a|Taking a shower|showering','a|Sweeping','a|Hanging up laundry|doing laundry,hanging clothes','a|Opening a jar','a|Flying a kite','a|Building a snowman',
'n|Crocodile|alligator','n|Giraffe','n|Butterfly','n|Crab','n|Gorilla|ape','n|Octopus','n|Turtle|tortoise','n|Peacock','n|Shark','n|Spider',
'j|Waiter|waitress,server','j|Firefighter|fireman','j|Barber|hairdresser','j|Dentist','j|Pilot','j|Farmer','j|Painter|artist','j|Photographer',
'o|Washing machine','o|Alarm clock','o|Vacuum cleaner|vacuum,hoover','o|Microwave','o|Toaster','o|Camera','o|Ice cream','o|Popcorn','o|Roller coaster',
's|Bowling','s|Tennis','s|Golf','s|Karate|martial arts','s|Weightlifting|lifting weights','s|Fishing','s|Surfing','f|Bored','f|Embarrassed|shy','f|Surprised|shocked','f|Jealous'
],
[ // 3: people, places and little scenes
'e|Being stuck in an elevator|stuck in a lift','e|Walking into a spider web','e|Stepping on a Lego|stepping on lego','e|Missing the bus','e|Losing your keys','e|Running out of toilet paper|no toilet paper','e|Burning your tongue|burned tongue','e|Phone battery dying|dead phone,phone dying',
'e|Getting caught in the rain','e|Waiting for a message|waiting for a text','e|Parallel parking','e|Sitting on a bee','e|Trying to open a packet of chips|opening a bag of chips','e|A wardrobe that won’t close|overfull closet',
'c|Zombie','c|Vampire|dracula','c|Santa Claus|santa,father christmas','c|Pirate','c|Robot','c|Ninja','c|Mermaid','c|Superhero','c|Witch','c|Ghost','c|King Kong','c|Spider-Man','c|Mummy','c|Cupid',
'p|Beach','p|Gym','p|Airport','p|Hospital','p|Cinema|movie theater,movies','p|Library','p|Zoo','p|Haunted house','p|Supermarket|grocery store',
'j|Lifeguard','j|Magician','j|Orchestra conductor|conductor','j|Astronaut','j|Security guard|bouncer','j|DJ|deejay','j|Surgeon','j|News reader|newscaster,news anchor,news reporter','j|Mime',
's|Tug of war','s|Arm wrestling','s|Gymnastics','s|Archery','s|Musical chairs','s|Hide and seek','s|Synchronised swimming|synchronized swimming','s|Skiing'
],
[ // 4: movies and trickier scenes
'm|Titanic','m|Jaws','m|The Lion King|lion king','m|Frozen','m|Finding Nemo','m|Home Alone','m|Jurassic Park','m|Star Wars','m|The Karate Kid','m|Ghostbusters','m|Toy Story','m|Cinderella','m|Mission Impossible','m|Night at the Museum','m|Pirates of the Caribbean','m|Beauty and the Beast',
'e|Pretending to understand','e|Waving at someone who wasn’t waving at you|waving at the wrong person','e|Trying not to laugh','e|Falling asleep in class|falling asleep at school','e|Forgetting someone’s name|forgot name','e|Trying to kill a mosquito|mosquito','e|Squeezing into tight jeans|tight jeans',
'e|A first date|first date','e|Being late for work|late for work','e|Singing in the shower','e|A bad haircut|bad haircut','e|Losing at a video game','e|Assembling furniture|building furniture','e|Walking on ice|slipping on ice','e|Turbulence|bumpy flight',
'a|Parachuting|skydiving','a|Milking a cow','a|Directing traffic','a|Defusing a bomb|bomb disposal','a|Walking a tightrope|tightrope walking,tightrope','a|Taming a lion|lion tamer','a|Hitchhiking','a|Sleepwalking','a|Proposing|marriage proposal',
'o|Escalator','o|Vending machine','o|Self-checkout','o|Remote control','o|Trampoline','o|Parking ticket','o|Revolving door','o|Chopsticks','f|Homesick','f|Seasick','f|Starstruck','f|Nervous|anxious','f|Proud'
],
[ // 5: sayings and big ideas
'x|Break a leg','x|Piece of cake','x|Raining cats and dogs','x|Cat got your tongue','x|Spill the beans','x|Cold feet','x|Couch potato','x|Butterflies in your stomach','x|Hold your horses','x|Let the cat out of the bag|cat out of the bag','x|When pigs fly|pigs might fly','x|Bite the bullet',
'x|Hit the road','x|Under the weather','x|Elephant in the room','x|Time flies','x|Kick the bucket','x|Cry over spilled milk|crying over spilt milk','x|The early bird catches the worm|early bird gets the worm,early bird','x|Two birds with one stone|kill two birds with one stone','x|Put a sock in it','x|Money doesn’t grow on trees',
'x|Head in the clouds','x|Walking on eggshells','x|Cost an arm and a leg|an arm and a leg','x|Actions speak louder than words','x|Like a fish out of water|fish out of water','x|Pull yourself together','x|Beat around the bush','x|Skeleton in the closet|skeletons in the closet','x|Bull in a china shop',
'e|Déjà vu','e|Group photo where nobody is ready|group photo','e|Awkward silence','e|Identity crisis','e|Bad wifi|slow internet,slow wifi,bad internet','e|Midnight snack','e|Stage fright','e|Writer’s block','e|Peer pressure','e|Road rage','e|Monday morning','e|Brain freeze','e|Beginner’s luck','e|Food coma',
'o|Gravity','o|Time machine','o|Black hole','o|Invisible wall','o|Earthquake','o|Electricity','o|Echo','o|Shadow','o|Karma','o|Evolution','o|Global warming|climate change'
]
].map((list, li) => list.map((s, i) => { const [c, w, al] = s.split('|'); return { id: `c${li + 1}-${i}`, c, w, al: (al || '').split(',').filter(Boolean) }; }));

/* ---------------- checking a guess ---------------- */
// little words and endings don't matter: "brush teeth" = "Brushing your teeth"
const CG_DROP = new Set('the a an your my his her their our some is it its are you i m im am s re um uh and or in on at of to with for maybe think like'.split(' '));
function cgStem(w){
  if (w.length > 5 && w.endsWith('ing')) { w = w.slice(0, -3); if (/([bdgmnprt])\1$/.test(w)) w = w.slice(0, -1); }
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  return w.length > 3 && w.endsWith('e') ? w.slice(0, -1) : w;
}
function cgToks(s){
  const all = wsNorm(String(s ?? '').slice(0, 80).replace(/[’']/g, '')).split(' ').filter(Boolean), t = all.filter(w => !CG_DROP.has(w));
  return (t.length ? t : all).map(cgStem);
}
const cgAccepts = x => x.acc || (x.acc = [x.w, ...x.al].map(cgToks));
const CG_EXACT = new Set(CG_WORDS.flat().flatMap(x => cgAccepts(x).map(t => t.join(''))));   // so one answer is never taken as a typo of another
function cgMatch(guess, x){
  const g = cgToks(guess); if (!g.length) return false;
  const gj = g.join(''), acc = cgAccepts(x);
  if (acc.some(a => a.join('') === gj)) return true;
  // said inside a sentence ("I think it's a monkey"), but not in a long list of random words
  if (acc.some(a => g.length <= a.length + 3 && g.some((_, i) => a.every((w, k) => g[i + k] === w)))) return true;
  if (CG_EXACT.has(gj)) return false;
  return acc.some(a => {                                    // small typos in longer answers
    const aj = a.join(''), d = aj.length >= 7 ? 2 : aj.length >= 6 ? 1 : 0;
    return d > 0 && gj.length >= 6 && gj[0] === aj[0] && Math.abs(gj.length - aj.length) <= d && hdLev(gj, aj) <= d;
  });
}
const cgClean = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);

/* =====================================================================
   HOST
   ===================================================================== */
const cgElig = S => S.order.filter(id => { const q = S.players[id]; return q.online && !q.spec && !(id === S.hostPid && !S.settings.hostPlays); });
// who acts next: down the player list, skipping anyone who already had a turn this time around
function cgNextActor(S, parts){
  const acted = S.cActed || {}, left = parts.filter(id => !acted[id]), pool = left.length ? left : parts;
  return pool.find(id => id !== S.cLast) || pool[0] || null;
}
// someone had their turn; once everyone has, that's one time around (and counts towards the next level)
function cgActed(pid){
  const S = H.S; S.cActed = S.cActed || {}; S.cActed[pid] = 1; S.cLast = pid;
  if (cgElig(S).every(id => S.cActed[id])) { S.cActed = {}; S.done++; }
}
function cgDraw(level){
  const bank = CG_WORDS[level - 1]; let used = LS.get('used_charades', []);
  let pool = bank.filter(x => !used.includes(x.id));
  if (!pool.length) { used = used.filter(id => !id.startsWith(`c${level}-`)); pool = bank; }
  const x = pick(pool); used.push(x.id); LS.set('used_charades', used.slice(-400));
  return x.id;
}
const cgWord = id => { const m = /^c(\d)-(\d+)$/.exec(id || ''); return (m && CG_WORDS[m[1] - 1] && CG_WORDS[m[1] - 1][m[2]]) || { id: '', c: 'o', w: '???', al: [] }; };

function cgStart(){
  const S = H.S;
  for (const id of S.order) S.players[id].waiting = false;
  const parts = cgElig(S);
  if (parts.length < 2) { fxTo(S.hostPid, { kind: 'toast', msg: 'You need at least 2 beans online to play 🎭' }); queueBroadcast(); return false; }
  S.r = { kind: 'charades', n: ++S.round, level: nextLevel(S), room: !!S.settings.room, players: parts, actor: cgNextActor(S, parts), passed: 0,
          limit: (S.settings.cgtime || 60) * 1000, readyEnds: Date.now() + CG_READY_MS, start: 0, ends: 0, w: null, i: 0, wordAt: 0,
          got: [], missed: [], skips: 0, feed: [], lastTry: {}, rv: null };
  S.phase = 'cready'; queueBroadcast(); return true;
}
function cgGo(){
  const S = H.S, r = S.r; if (S.phase !== 'cready') return;
  r.start = Date.now() + CG_CD_MS; r.ends = r.start + r.limit; r.wordAt = r.start; r.w = cgDraw(r.level);
  S.phase = 'cplay'; queueBroadcast();
}
// the actor isn't ready, or doesn't want to: hand the stage to the next bean
function cgPass(counts){
  const S = H.S, r = S.r; if (S.phase !== 'cready') return;
  if (counts) { cgActed(r.actor); r.passed++; }
  const next = r.passed >= r.players.length ? null : cgNextActor(S, r.players.filter(id => S.players[id] && S.players[id].online && id !== r.actor));
  if (!next) { S.phase = 'lobby'; S.r = null; fxAll({ kind: 'toast', msg: '🎭 Nobody was ready to act. Back to the lobby!', big: true }); }
  else { r.actor = next; r.readyEnds = Date.now() + CG_READY_MS; }
  queueBroadcast();
}
// pop-ups would cover the actor's next word, so the actor only hears the sound (their screen shows the last word instead)
function cgTell(msg, sound){
  const S = H.S;
  for (const id of S.order) if (id !== S.r.actor) fxTo(id, { kind: 'toast', msg, sound }); else if (sound) fxTo(id, { kind: 'sfx', s: sound });
}
function cgNewWord(){ const r = H.S.r; r.i++; r.w = cgDraw(r.level); r.wordAt = Date.now(); r.feed = []; }
function cgGot(pid){
  const S = H.S, r = S.r, x = cgWord(r.w);
  r.got.push({ id: x.id, pid, ms: Date.now() - r.wordAt });
  cgTell(`✅ ${S.players[pid].name} got it: ${x.w}!`, 'ding');
  cgNewWord();
}
function cgToRes(){
  const S = H.S, r = S.r; if (!r || S.phase !== 'cplay') return;
  if (Date.now() >= r.start && r.w) r.missed.push({ id: r.w, why: 'time' });
  const mult = 1 + (r.level - 1) * .25, pt = n => Math.round(n * mult / 5) * 5, deltas = {}, count = {};
  for (const g of r.got) {
    if (S.players[g.pid]) { deltas[g.pid] = (deltas[g.pid] || 0) + pt(100); count[g.pid] = (count[g.pid] || 0) + 1; }
    if (S.players[r.actor]) deltas[r.actor] = (deltas[r.actor] || 0) + pt(50);      // a good actor scores for every word
  }
  for (const pid in deltas) S.players[pid].score += deltas[pid];
  const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || null;
  let dare = null;
  if (S.settings.dares) {
    const D = window.DARES || {}, pool = D.charades || [];
    const who = r.got.length ? r.players.filter(id => id !== r.actor && !count[id] && S.players[id]) : [r.actor].filter(id => S.players[id]);
    if (pool.length && who.length) dare = { pid: pick(who), text: pick(pool) };
  }
  const show = x => { const w = cgWord(x.id); return Object.assign({ w: w.w, c: w.c }, x); };
  r.rv = { got: r.got.map(show), missed: r.missed.map(show), deltas, top: top ? { pid: top, n: count[top] } : null, dare, at: Date.now() + 300 };
  S.phase = 'cres'; cgActed(r.actor); queueBroadcast();
}
function cgTick(now){
  const S = H.S, r = S.r;
  if (S.phase === 'cready' && now > r.readyEnds) {
    const q = S.players[r.actor]; fxAll({ kind: 'toast', msg: `⌛ ${q ? q.name : 'The actor'} wasn’t ready. Next bean, please!` });
    cgPass(true);
  } else if (S.phase === 'cplay' && now > r.ends) cgToRes();
}
function cgSkip(){ const S = H.S; if (S.phase === 'cready') cgPass(true); else if (S.phase === 'cplay') cgToRes(); }
function cgRemove(pid){
  const S = H.S, r = S.r;
  r.players = r.players.filter(x => x !== pid);
  if (S.phase === 'cres') return;
  if (r.players.length < 2) { S.phase = 'lobby'; S.r = null; fxAll({ kind: 'toast', msg: 'Round cancelled — not enough beans left 😅', big: true }); return; }
  if (pid === r.actor) { if (S.phase === 'cready') cgPass(false); else cgToRes(); }
}
/* messages from players; returns true when the view changed */
function cgRecv(pid, d){
  const S = H.S, r = S.r; if (!r || r.kind !== 'charades' || !r.players.includes(pid)) return false;
  const now = Date.now(), act = pid === r.actor, live = S.phase === 'cplay' && now >= r.start && now <= r.ends + 600;
  switch (d.t) {
    case 'cgo': if (!act || S.phase !== 'cready') return false; cgGo(); return true;
    case 'cpass': if (!act || S.phase !== 'cready') return false; cgPass(true); return true;
    // d.i is the word the actor was looking at, so a double tap can't give away the next one too
    case 'cgot': {
      const who = String(d.pid);
      if (!act || !live || d.i !== r.i || who === r.actor || !r.players.includes(who)) return false;
      cgGot(who); return true;
    }
    case 'cskip':
      if (!act || !live || d.i !== r.i || r.skips >= CG_SKIPS) return false;
      r.skips++; r.missed.push({ id: r.w, why: 'skip' }); cgNewWord(); return true;
    case 'cundo': {
      if (!act || S.phase !== 'cplay' || !r.got.length || d.n !== r.got.length) return false;
      const g = r.got.pop(); r.missed.push({ id: g.id, why: 'undo' });
      cgTell(`↩️ ${cgWord(g.id).w}: that point was taken back`); return true;
    }
    case 'cguess': {
      if (act || !live || r.room || now - (r.lastTry[pid] || 0) < CG_GUESS_MS) return false;
      const list = (Array.isArray(d.w) ? d.w : [d.w]).slice(0, 5).map(cgClean).filter(Boolean); if (!list.length) return false;
      r.lastTry[pid] = now;
      if (list.some(g => cgMatch(g, cgWord(r.w)))) { cgGot(pid); return true; }
      r.feed.push({ pid, g: list[0] }); r.feed = r.feed.slice(-8); return true;
    }
  }
  return false;
}
/* what each player may see: only the actor ever gets the word itself */
function cgView(v, pid){
  const S = H.S, r = S.r, ph = S.phase, act = pid === r.actor;
  const R = v.r = { kind: 'charades', n: r.n, level: r.level, room: r.room, actor: r.actor, limit: r.limit };
  v.me.act = act;
  if (ph === 'cready') R.ends = r.readyEnds;
  if (ph === 'cplay') {
    const x = cgWord(r.w);
    Object.assign(R, { start: r.start, ends: r.ends, i: r.i, cat: x.c, len: x.w.split(/\s+/).length, skips: CG_SKIPS - r.skips, feed: r.feed,
                       got: r.got.map(g => ({ pid: g.pid, w: cgWord(g.id).w })) });
    if (act) v.me.word = x.w;
  }
  if (ph === 'cres') { R.rv = r.rv; R.next = cgNextActor(S, cgElig(S)); }
}

/* =====================================================================
   CLIENT
   ===================================================================== */
UI.cTick = '';
const cgCat = c => { const k = CG_CATS[c] || CG_CATS.o; return `${k[0]} ${k[1]}`; };
const cgLen = n => `${n} word${n > 1 ? 's' : ''}`;
const cgLogoHTML = () => '<div class="clogo"><span>CHARADES</span><small>act it out · no talking</small></div>';
const cgStageHTML = (pid, cap) => `<div class="cstage">${beanSVG(P(pid).av, { cls: 'bob' })}</div><h2>${cap}</h2>`;
const cgRoomHint = room => room ? 'Everyone can see the actor. Shout out your guesses, and the actor taps whoever got it first.' : 'For video calls: watch the actor on the call, then type or say your guess. The game checks it for you.';

function drawCgReady(){
  const r = V.r, me = V.me, nm = esc(P(r.actor).name), sec = Math.round(r.limit / 1000);
  let h = roundBanner();
  if (me.act) h += `<div class="card center">${cgStageHTML(r.actor, 'You’re on stage!')}
      <p>You get <b>${fmtTime(sec)}</b> to act out as many words as you can. Keep your screen to yourself!</p>
      <button class="btn big pink" id="cGo">🎬 I’m ready</button>
      <button class="btn sm white" id="cPass" style="margin-top:14px">🙈 Pass my turn</button>
      <div class="timer" data-ends="${r.ends}"></div></div>
    <div class="card small"><h3>🤫 Actor rules</h3>No talking or sounds · no mouthing the word · no spelling letters in the air · no pointing at the thing itself.<br>
      Handy signs: hold up fingers for <b>how many words</b>, tug your ear for <b>sounds like</b>, tap your nose when someone is <b>right</b>.</div>`;
  else h += `<div class="card center">${cgStageHTML(r.actor, `${nm} is up next`)}<p class="muted">${wsNote() || (r.room ? 'Find a spot where you can see them. Shout when you know it!' : 'Watch them on the call, then type or say your guess.')}</p>
      <div class="timer" data-ends="${r.ends}"></div></div>`;
  $('#app').innerHTML = h;
  if ($('#cGo')) $('#cGo').onclick = () => { if (send({ t: 'cgo' })) sfx('pop'); };
  if ($('#cPass')) $('#cPass').onclick = async () => { if (await ask('Pass your turn?', 'The next bean acts instead.', '🙈 Pass', 'I’ll do it')) send({ t: 'cpass' }); };
}

function drawCgPlay(){
  const r = V.r, me = V.me, nm = esc(P(r.actor).name);
  let h = roundBanner();
  if (hostNow() < r.start) {
    $('#app').innerHTML = h + `<div class="card center">${cgStageHTML(r.actor, me.act ? 'Get ready to act…' : `Watch ${nm}!`)}<div class="cdn" data-cdto="${r.start}">3</div></div>`;
    return;
  }
  if (me.act) {
    const ps = V.players.filter(p => p.inR && p.pid !== r.actor);
    h += `<div class="card center"><span class="chip">${cgCat(r.cat)}</span> <span class="chip">${cgLen(r.len)}</span>
        <div class="cword" style="--fs:${me.word.length > 22 ? 30 : me.word.length > 12 ? 38 : 50}px">${esc(me.word)}</div>
        <div class="timer big" data-ends="${r.ends}"></div><p class="small muted" style="margin:4px 0 0" id="cLast"></p></div>
      <div class="card"><h3>${r.room ? '🙋 Who got it?' : '🙋 Someone said it out loud? Tap them'}</h3>
        <div class="tgt">${ps.map(p => `<button class="vopt" data-got="${esc(p.pid)}" style="${pcol(p.av)}">${beanSVG(p.av)}<div class="nm">${esc(p.name)}</div></button>`).join('')}</div>
        <div class="row" style="margin-top:14px"><button class="btn grow blue" id="cSkip"></button><button class="btn grow white" id="cUndo">↩️ Undo</button></div></div>`;
  } else {
    h += `<div class="card center">${cgStageHTML(r.actor, `What is ${nm} acting?`)}
        <p style="margin:6px 0"><span class="chip" id="cCat"></span> <span class="chip" id="cLen"></span></p><div class="timer big" data-ends="${r.ends}"></div>`;
    if (!me.inR) h += `<p class="muted">${wsNote() || 'Enjoy the show!'}</p>`;
    else if (r.room) h += `<p><b>Shout it out!</b> ${nm} taps whoever gets it first.</p>`;
    else h += `${wsMicHTML('🎤 Tap and say your guess')}<p class="small" id="wHeard">${wsHeardHTML()}</p>
        <div class="row" style="margin-top:6px"><input id="cIn" class="grow" maxlength="40" placeholder="${WS_SR ? '…or type a guess' : 'Type a guess'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button class="btn pink" id="cSend">Guess</button></div>`;
    h += '</div>';
  }
  if (!r.room) h += '<div class="card"><h3>💭 Guesses</h3><div id="cFeed"></div></div>';
  h += '<div class="card"><h3>✅ Got so far <span class="muted small" id="cGotN"></span></h3><div class="wwords" id="cGot"></div></div>';
  $('#app').innerHTML = h;
  $$('[data-got]').forEach(b => b.onclick = () => { if (send({ t: 'cgot', pid: b.dataset.got, i: r.i })) vib(40); });
  if ($('#cSkip')) $('#cSkip').onclick = () => { if (send({ t: 'cskip', i: r.i })) sfx('whoosh'); };
  if ($('#cUndo')) $('#cUndo').onclick = () => send({ t: 'cundo', n: V.r.got.length });
  const inp = $('#cIn');
  if (inp) {
    const go = () => { const t = inp.value.trim(); if (t && send({ t: 'cguess', w: [t] })) { inp.value = ''; sfx('click'); } inp.focus(); };
    $('#cSend').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  if ($('#wMic')) $('#wMic').onclick = () => wsListen(alts => {
    UI.wHeard = alts[0]; if ($('#wHeard')) $('#wHeard').innerHTML = wsHeardHTML();
    if (send({ t: 'cguess', w: alts })) sfx('click');
  });
}
function patchCgPlay(){
  const r = V.r;
  if ($('#cCat')) { $('#cCat').textContent = cgCat(r.cat); $('#cLen').textContent = cgLen(r.len); }
  if ($('#cLast')) { const g = r.got[r.got.length - 1]; $('#cLast').textContent = g ? `✅ ${P(g.pid).name} got “${g.w}”` : '🤫 No talking, no sounds!'; }
  if ($('#cSkip')) { $('#cSkip').disabled = r.skips < 1; $('#cSkip').textContent = r.skips ? `⏭ Skip (${r.skips})` : 'No skips'; $('#cUndo').disabled = !r.got.length; }
  if ($('#cFeed')) $('#cFeed').innerHTML = r.feed.length ? r.feed.slice().reverse().map(f => `<div class="cfeed"><b>${esc(P(f.pid).name)}</b> ${esc(f.g)}</div>`).join('') : '<p class="small muted" style="margin:0">No wrong guesses yet for this word.</p>';
  if ($('#cGot')) {
    $('#cGotN').textContent = r.got.length ? `(${r.got.length})` : '';
    $('#cGot').innerHTML = r.got.length ? r.got.slice().reverse().map(g => `<span class="chip cgot">${esc(g.w)} · ${esc(P(g.pid).name)}</span>`).join('') : '<p class="small muted">Nothing yet.</p>';
  }
}

function drawCgRes(){
  const r = V.r, rv = r.rv, n = rv.got.length, nm = esc(P(r.actor).name), mine = r.actor === ME.pid;
  let h = `<div class="card center"><div class="lbl">Round ${r.n} · ${mine ? 'your' : nm + '’s'} show</div><div class="big-emoji">${n >= 5 ? '🏆' : n ? '👏' : '🍅'}</div>
    <h2>${n ? `${n} word${n > 1 ? 's' : ''} guessed!` : 'Tough crowd! Nobody got one.'}</h2>
    ${rv.top ? `<p>🔎 Best guesser: <b>${esc(P(rv.top.pid).name)}${rv.top.pid === ME.pid ? ' (YOU!)' : ''}</b> with ${rv.top.n}</p>` : ''}
    ${rv.deltas[ME.pid] ? `<div class="pts">+${rv.deltas[ME.pid]}</div>` : ''}</div>`;
  const cat = c => (CG_CATS[c] || CG_CATS.o)[0], why = { time: '⌛ time ran out', skip: '⏭ skipped', undo: '↩️ taken back' };
  h += `<div class="card"><h3>🎬 The words</h3>${rv.got.map(g => `<div class="cres"><span>${cat(g.c)} <b>${esc(g.w)}</b></span><span class="ok">✅ ${esc(P(g.pid).name)} · ${(g.ms / 1000).toFixed(0)}s</span></div>`).join('')}
    ${rv.missed.map(g => `<div class="cres"><span>${cat(g.c)} <b>${esc(g.w)}</b></span><span class="muted">${why[g.why] || ''}</span></div>`).join('')}</div>`;
  if (rv.dare) h += `<div class="card dare center"><div class="lbl">🎲 Dare time for</div><h2>${esc(P(rv.dare.pid).name)}${rv.dare.pid === ME.pid ? ' (YOU 😬)' : ''}</h2><p class="dtext">${esc(rv.dare.text)}</p></div>`;
  h += `<div class="card"><h3>🏆 Scores</h3>${scoreHTML(rv.deltas)}</div><p class="center cnext" id="cNext"></p>`;
  if (V.isHost) h += `<button class="btn big pink" id="nextBtn">▶ Next turn — Level ${V.nextLevel} ${lvlEmoji(V.nextLevel)}</button>
    <div class="row" style="margin-top:12px"><button class="btn grow white" id="lobbyBtn">🏠 Back to lobby</button><button class="btn grow red" id="endBtn2">🛑 End lobby</button></div>`;
  else h += '<p class="center muted">⏳ Waiting for the host to start the next turn…</p>';
  $('#app').innerHTML = h;
  bindAfter();
  if (hostNow() - rv.at < 6000) { if (n && (mine || (rv.top && rv.top.pid === ME.pid))) { sfx('fanfare'); confetti(180); } else if (n) { sfx('ding'); confetti(50); } else sfx('sad'); }
  const k = V.code + ':' + V.round;
  if (!UI.claimed.includes(k)) {
    UI.claimed.push(k); LS.set('claimed', UI.claimed.slice(-200));
    if (V.me.inR) { const st = LS.get('stats', { g: 0, w: 0, i: 0 }); st.g++; if (rv.top && rv.top.pid === ME.pid) st.w++; LS.set('stats', st); }
  }
}
function patchCgRes(){ const el = $('#cNext'), id = V.r.next; if (el) el.innerHTML = id ? `🎭 Next on stage: <b>${esc(P(id).name)}${id === ME.pid ? ' (you!)' : ''}</b>` : ''; }

/* ---------- lobby ---------- */
function cgSettingsHTML(){
  const s = V.set, t = s.cgtime || 60;
  return `<div class="card" id="settings"><h3>⚙️ Game settings</h3>
  <div class="lbl">Where are you playing?</div>
  <div class="seg" id="sRoom"><button data-v="1">🛋️ Same room</button><button data-v="0">🌍 Online</button></div>
  <p class="small muted" id="roomHint" style="margin:4px 0 12px"></p>
  <div class="sgrid">
    <label>⏱ Time on stage<select id="sCgTime">${CG_TIMES.map(x => `<option value="${x}" ${t == x ? 'selected' : ''}>${x} seconds</option>`).join('')}</select></label>
    <label>📈 Difficulty now<select id="sLvl">${[1,2,3,4,5].map(l => `<option value="${l}" ${V.level == l ? 'selected' : ''}>Level ${l} — ${lvlName(l)} ${lvlEmoji(l)}</option>`).join('')}</select></label>
    <label>⬆️ Level up after<select id="sEvery">${[1,2,3].map(n => `<option value="${n}" ${s.every == n ? 'selected' : ''}>${n === 1 ? 'everyone acts once' : `everyone acts ${n} times`}</option>`).join('')}</select></label>
  </div>
  <label class="tog"><input type="checkbox" id="sDares" ${s.dares ? 'checked' : ''}> 🎲 A bean with no points gets a dare</label>
  <label class="tog"><input type="checkbox" id="sPlay" ${s.hostPlays ? 'checked' : ''}> 🎮 I'm playing too (I get zero secret info — same screen as everyone)</label>
  </div>`;
}
const cgStartHint = n => `${n} players · ${V.set.cgtime || 60} s on stage each`;
function cgRulesHTML(){
  const s = V.set;
  return `🎭 <b>Charades:</b> take turns acting out words without talking. Everyone else guesses.<br>${s.room ? '🛋️ <b>Same room</b>: shout it out' : '🌍 <b>Online</b>: type or say your guess'} · ⏱ <b>${s.cgtime || 60} s</b> on stage · dares <b>${s.dares ? 'on' : 'off'}</b> · level up after everyone acts <b>${s.every === 1 ? 'once' : s.every + ' times'}</b>`;
}

/* ---------- events, timers ---------- */
function cgScreenKey(base){
  const r = V.r;
  if (V.phase === 'cready') return `${base}|${r.actor}`;
  if (V.phase === 'cplay') return `${base}|${r.start}|${hostNow() >= r.start}|${V.me.act ? r.i : ''}`;   // guessers keep their typing when the word changes
  return `${base}|${r.rv ? r.rv.at : ''}`;
}
function cgOnView(prev, v){
  const r = v.r, newPhase = !prev || prev.phase !== v.phase || prev.round !== v.round;
  if (newPhase) { wsStop(); UI.wHeard = ''; }
  if (!r || r.kind !== 'charades') return;
  if (v.phase === 'cready' && (newPhase || !prev.r || prev.r.actor !== r.actor)) {
    if (v.me.act) { sfx('boing'); vib([120, 60, 120]); } else { sfx('whoosh'); vib(60); }
    if (r.level > UI.lastLevel) setTimeout(() => { toast(`⬆️ LEVEL ${r.level}! ${lvlName(r.level)} ${lvlEmoji(r.level)}`, true); sfx('fanfare'); }, 300);
    UI.lastLevel = r.level;
  }
  if (v.phase === 'cplay' && !newPhase && prev.r && prev.r.i !== r.i) UI.wHeard = '';
}
function cgTicker(now){
  if (!inRoom() || !V || V.mode !== 'charades' || !V.r || V.phase !== 'cplay') return;
  if (screenKey() !== lastKey) render();                    // the 3-2-1 just ended
  const r = V.r, pre = Math.ceil((r.start - now) / 1000), left = Math.ceil((r.ends - now) / 1000);
  const beat = pre > 0 ? 'p' + pre : left <= 5 && left > 0 ? 'l' + left : '', key = `${V.round}:${r.start}:${beat}`;
  if (!beat || key === UI.cTick) return;
  UI.cTick = key; sfx('tick'); if (beat[0] === 'l' && V.me.act) vib(80);
}
