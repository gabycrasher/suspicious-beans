// Checks the party question bank (facts.js) against Wikipedia. Needs the internet, so it is not part of "node --test".
//   node tests/check-facts.mjs [cache folder] [quiz|nums|explain|claims|pairs|lands] [--all]
// It lists every fact whose answer it can't find in its own source page, and with --all the best supporting sentence for each.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createHash } from 'node:crypto';
const [cache = '.facts-cache', only] = process.argv.slice(2).filter(a => !a.startsWith('--')), all = process.argv.includes('--all');
const w = { DARES: {} }; runInNewContext(readFileSync(new URL('../facts.js', import.meta.url), 'utf8'), { window: w });
const Q = w.PQ, items = [];
const add = (kind, line, q, ans) => { const i = line.lastIndexOf('@'); items.push({ kind, page: line.slice(i + 1), q, ans }); };
for (const l of Q.quiz) { const p = l.slice(0, l.lastIndexOf('@')).split('|'); add('quiz', l, p[1], p[2]); }
for (const l of Q.nums) { const p = l.slice(0, l.lastIndexOf('@')).split('|'); add('nums', l, p[0] + ' [' + p[3] + ']', p[1]); }
for (const l of Q.explain) { const p = l.slice(0, l.lastIndexOf('@')).split('|'); add('explain', l, p[0], p[1]); }
for (const l of Q.claims) { const p = l.slice(0, l.lastIndexOf('@')).split('|'); add('claims', l, p[0] + ': ' + p[1], p[2]); }
for (const l of Q.lands) { const p = l.slice(0, l.lastIndexOf('@')).split('|'); for (const k of [1, 2, 3, 4]) add('lands', l, p[0] + [' capital', ' money', ' language', ' neighbour'][k - 1 + 0], p[k]); }
const capSkip = new Set(Q.lands.map(l => l.split('|')[0]));
for (const l of Q.pairs.capitals.list) { const [a, b] = l.split('|'); if (!capSkip.has(a)) items.push({ kind: 'pairs', page: b, q: a + ' capital', ans: a }); }
mkdirSync(cache, { recursive: true });
const file = t => cache + '/' + createHash('md5').update(t).digest('hex').slice(0, 12) + '.txt';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function load(host, titles){
  for (let i = 0; i < titles.length; i += 40) {
    const part = titles.slice(i, i + 40);
    let j = null;
    for (let k = 0; k < 5 && !j; k++) {
      const r = await fetch(`https://${host}/w/api.php?action=query&format=json&prop=revisions&rvprop=content&rvslots=main&redirects=1&titles=` + encodeURIComponent(part.join('|')), { headers: { 'User-Agent': 'quiz-fact-check/1.0 (generic script)' } }).catch(() => null);
      if (r && r.ok) j = await r.json(); else await sleep(2000 * (k + 1));
    }
    if (!j) { console.log('could not load', part.length, 'pages'); continue; }
    const to = {}; for (const x of [...(j.query.normalized || []), ...(j.query.redirects || [])]) to[x.from] = x.to;
    const by = {}; for (const p of Object.values(j.query.pages)) by[p.title] = p.revisions ? p.revisions[0].slots.main['*'] : null;
    for (const t of part) { let x = t; for (let k = 0; k < 4 && to[x]; k++) x = to[x]; if (by[x]) writeFileSync(file((host.includes('wiktionary') ? 'wikt:' : '') + t), by[x]); }
  }
}
const pages = [...new Set(items.map(x => x.page).filter(Boolean))], need = pages.filter(p => !existsSync(file(p)));
await load('en.wikipedia.org', need.filter(p => !p.startsWith('wikt:')));
await load('en.wiktionary.org', need.filter(p => p.startsWith('wikt:')).map(p => p.slice(5)));
const clean = s => s.replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\{\{(?:convert|cvt)\|([\d.,]+)\|([^|}]+)[^}]*\}\}/gi, '$1 $2').replace(/\{\{(?:lang|langx|transliteration|gloss|nowrap)\|(?:[^|}]*\|)*([^|}]*)\}\}/gi, '$1').replace(/\[\[(?:File|Image|Category):[^\]]*\]\]/gi, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, '').replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ');
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘]/g, "'").replace(/(\d),(?=\d{3})/g, '$1').replace(/[^a-z0-9'. ]+/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set('the a an of in on at to is was are were be been has have had it its that this which who what where when how why and or for from with by as do does did you your they their he she his her not no one two only most more many people first name called used first mean means come comes say says get got could would about than them there because into after before year country world famous'.split(' '));
const keys = s => [...new Set(norm(s).replace(/[.']/g, ' ').split(' ').filter(x => x.length > 2 && !STOP.has(x)).map(x => x.slice(0, 6)))];
// read by a person on 23 December 2026: the page says it in other words (crested crane, eighty-four, 8,848.86 m, 400 m hurdles) or it is simple counting
const HAND = ['Who came up with E = mc²', 'About how far away is the Moon', 'What do you call a group of owls', 'Who was the first president of Uganda', 'Which bird is on the Ugandan flag', 'What is a “mamba”', 'What does “twiga”', 'What does “kiboko”', 'What is matooke', 'John Akii-Bua won', 'Which country has the most people', 'What does “nyama choma”', 'What does UN stand', 'How high is Mount Everest', 'How many eyes does a honey bee', 'How many legs does a crab', 'How many dots are there', 'Christmas Day is which day', 'How many islands are in the Ssese', 'How many letters are in the word', 'F: If you shave', 'How many countries share the River Nile'];
let bad = 0, hand = 0;
for (const it of items) {
  if (only && it.kind !== only) continue;
  if (!it.page) { if (all) console.log(`-- ${it.q} = ${it.ans} (sum)`); continue; }
  if (!existsSync(file(it.page))) { bad++; console.log(`?? NO PAGE "${it.page}" for ${it.q}`); continue; }
  const text = clean(readFileSync(file(it.page), 'utf8')), sent = text.split(/(?<=[.!?])\s+|\n+/).filter(x => x.length > 8);
  const ak = keys(it.ans), qk = keys(it.q), short = ['quiz', 'nums', 'lands', 'pairs'].includes(it.kind), an = norm(it.ans);
  let best = null;
  for (const s of sent) {
    const n = ' ' + norm(s) + ' ', hasA = short ? (it.kind === 'nums' ? new RegExp(`[^0-9.]${an}(?![0-9])`).test(n) : n.includes(an) || (ak.length && ak.every(k => n.includes(k)))) : ak.some(k => n.includes(k));
    if (!hasA) continue;
    const score = qk.filter(k => n.includes(k)).length * 2 + ak.filter(k => n.includes(k)).length - n.length / 700;
    if (!best || score > best.score) best = { score, s: s.replace(/\s+/g, ' ').trim(), hit: qk.filter(k => n.includes(k)).length + '/' + qk.length };
  }
  const weak = !best || +best.hit[0] === 0;
  if (weak && (HAND.some(h => it.q.startsWith(h)) || (it.kind === 'lands' && / money$/.test(it.q)))) { hand++; continue; }
  if (weak) bad++;
  if (weak || all) console.log(`${weak ? '!!' : 'ok'} ${it.q} => ${it.ans}\n     ${best ? best.hit + ' ' + best.s.slice(0, 210) : 'NOT FOUND in ' + it.page}`);
}
console.log(`\nchecked ${items.filter(x => !only || x.kind === only).length} facts, ${hand} of them read by hand, ${bad} to look at`);
