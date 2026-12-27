// Screens and flow. Rules live in job.js, pictures in stage.js.
import * as T from 'three';
import * as J from './job.js';
import { Stage, Camp, Portraits } from './stage.js';
import { sfx, wake, mute, bed, sleep } from './sound.js';

const $ = q => document.querySelector(q), ui = $('#ui'), body = document.body, KEY = 'badcompany1';
const usd = n => '$' + Math.round(n).toLocaleString('en-US');
const had = load(), baseT = had ? had.t || 0 : 0; let touched = false;
let S = had || J.newGang((Date.now() ^ (Math.random() * 1e9)) | 0), quiet = pref(), scene = null, fast = 1, tick = 0, turbo = 1;
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch (e) { return null; } }
function pref() { try { return localStorage.getItem(KEY + 'q') === '1'; } catch (e) { return false; } }
function save() { touched = true; S.t = Date.now(); keep(); backup(2500); }
function keep() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode: the backup still works */ } }

/* A second, private copy kept with the page, in case the browser clears its storage. */
let store = null, busy = false, sent = 0, timer = 0, found = null;
function backup(ms) { clearTimeout(timer); timer = setTimeout(async () => { if (!store || busy || !S.t || sent === S.t) return; busy = true; const t = S.t; try { await store.set({ t, done: S.done, s: JSON.stringify(S) }); sent = t; } catch (e) { /* tried again on the next save */ } busy = false; if (sent === t && S.t !== t) backup(2500); }, ms); }
async function connect() {
  try {
    if (!window.claude || !claude.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
    const doc = db.doc(`data/users/${id}/main`), snap = await doc.get(); if (snap.metadata && snap.metadata.fromCache) return;
    if (snap.exists) { const d = snap.data(), s = JSON.parse(d.s); if (s.v === 1 && d.t > baseT) found = s; }
    store = doc; if (found) { if (view === showCamp) showCamp(); } else backup(0);
  } catch (e) { /* no backup in this view: the phone's own copy carries on */ }
}
// Take the backup when it is ahead of what this phone had, unless a longer game is already under way here.
function adopt() { if (!found) return; const s = found; found = null; if (!touched || s.done > S.done) { S = s; keep(); sent = S.t; } else backup(0); }

/* ---------- 3D ---------- */
const ren = new T.WebGLRenderer({ canvas: $('#view'), antialias: true, preserveDrawingBuffer: /tools/.test(location.hash), powerPreference: 'high-performance' });
ren.toneMapping = T.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
let dpr = Math.min(2, window.devicePixelRatio || 1); const camp = new Camp(ren), stage = new Stage(ren), port = new Portraits(ren);
function size() { ren.setPixelRatio(dpr); ren.setSize(innerWidth, innerHeight, false); camp.size(innerWidth, innerHeight); stage.size(innerWidth, innerHeight); }
addEventListener('resize', size); size();
$('#view').addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 300); });
let last = 0, slow = 0, seen = 0;
function frame(t) {
  requestAnimationFrame(frame); const real = Math.min(.1, (t - last) / 1000 || 0); last = t; if (!scene) return;
  // Drop the resolution a step if this phone can't keep up.
  if (++seen > 40) { slow = slow * .96 + real * .04; if (slow > .027 && dpr > 1 && seen > 110) { dpr = Math.max(1, dpr - .35); size(); seen = 41; slow = .016; } }
  if (scene === stage) { for (let i = 0; i < fast * turbo; i++) stage.update(real); bed('train', stage.scale < .5 ? .5 : stage.v / 18); } else { camp.update(real); bed('camp'); }
  scene.render();
}
requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => { if (document.hidden) { sleep(); backup(0); } else { wake(); if (view === showCamp) showCamp(); } });
addEventListener('pointerdown', wake); addEventListener('pointerup', wake); addEventListener('dblclick', e => e.preventDefault());

/* ---------- bits of interface ---------- */
let view = null;
const face = id => { const p = J.person(S, id); return `<img alt="" src="${port.get(id, p.look)}">`; };
const star = o => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l3.2 7.2 7.8.8-5.8 5.3 1.6 7.7L12 18l-6.8 4 1.6-7.7L1 9l7.8-.8z" fill="${o ? '#ffc845' : 'none'}" stroke="${o ? '#ffc845' : '#fff0d899'}" stroke-width="2"/></svg>`;
const stars = n => `<div class="stars" role="img" aria-label="Wanted level ${n} of 5">${[1, 2, 3, 4, 5].map(i => star(i <= n)).join('')}</div>`;
function put(cls, html, acts = {}) {
  body.className = cls; ui.innerHTML = html;
  ui.onclick = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [k, ...v] = b.dataset.a.split(':'); if (acts[k]) { sfx.tap(); acts[k](...v); } };
}
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
async function veil(t, f) { const v = $('#veil'); v.textContent = t; v.hidden = false; await nextFrame(); await nextFrame(); try { await f(); } finally { v.hidden = true; } }
const away = () => S.out.flatMap(o => o.R.crew);
const free = () => S.crew.filter(c => c.st === 'ok' && !away().includes(c.id));
const status = c => away().includes(c.id) ? 'Out on a job' : c.st === 'hurt' ? 'Wounded' : c.st === 'jail' ? 'In jail' : '';
const guards = d => ['A few guards', 'Some guards', 'Well guarded', 'Heavily guarded', 'A small army', 'A large army'][d];
const TODN = { dusk: 'At sundown', dawn: 'At first light', night: 'After dark' };

/* ---------- camp ---------- */
function showCamp() {
  adopt(); if (S.run) return go(); view = showCamp; clearInterval(tick); fast = 1; camp.seat(S.crew.filter(c => c.st !== 'jail' && !away().includes(c.id)).map(c => J.person(S, c.id))); scene = camp;
  const now = Date.now(), h = S.hire && J.person(S, S.hire.id);
  put('camp', `<header class="sh"><div><h1>Bad Company</h1></div><div class="r"><div class="cash">${usd(S.cash)}</div>${stars(S.heat)}</div></header><div class="sp"></div>
  <div class="scroll">
  ${S.done === 0 && !S.out.length ? '<p style="font-size:20px">You’re the boss. They do the riding, the shooting and the safes. You make the calls. Pick a train.</p>' : ''}
  ${S.news.map(n => `<div class="card">${n}</div>`).join('')}
  ${S.out.map((o, i) => { const d = o.until <= now; return `<button class="card job ${d ? 'go' : ''}" ${d ? `data-a="news:${i}"` : 'disabled'}><div class="top"><h3>${o.R.job.name}</h3></div><p>${d ? 'A telegram has come. Read it.' : `${o.R.crew.map(c => J.person(S, c).n).join(', ')} are out. News in <span data-t="${o.until}">${left(o.until)}</span>`}</p></button>`; }).join('')}
  ${S.jobs.map((j, i) => `<button class="job" data-a="job:${i}"><div class="top"><h3>${j.name}</h3><b>${usd(j.pay)}</b></div><p class="dim">${j.cargo}. ${TODN[j.tod]}. ${guards(j.diff)}.</p></button>`).join('')}
  <h3 style="margin-top:8px">Your crew</h3>
  <div class="crew">${S.crew.map(c => crewBtn(c, 'who:' + c.id, status(c) ? 'no' : '', status(c) || J.person(S, c.id).role)).join('')}</div>
  ${h ? `<button class="o" data-a="hire" style="margin:0">${face(h.id)}<div><b>${h.n} wants in</b><span>${h.role}. ${h.bio}</span></div><i class="${S.cash >= S.hire.price ? 'w' : 'd'}" style="font-size:21px">${usd(S.hire.price)}</i></button>` : ''}
  ${S.heat >= 2 ? `<button class="job" data-a="bribe" ${S.cash < J.BRIBE(S) ? 'disabled' : ''}><div class="top"><h3>Buy a marshal a drink</h3><b>${usd(J.BRIBE(S))}</b></div><p class="dim">One star less. At five stars they come looking for the camp.</p></button>` : ''}
  ${S.dead.length ? `<div class="card"><h3>Boot Hill</h3>${S.dead.map(d => `<p style="margin-top:5px">${d.n}, ${d.job}</p>`).join('')}</div>` : ''}
  <div class="small"><button data-a="snd">${quiet ? 'Sound is off' : 'Sound is on'}</button><button data-a="reset">Start a new gang</button></div>
  </div>`, {
    job: i => jobSheet(S.jobs[i]), who: whoSheet, news: i => telegram(+i),
    hire: () => hireSheet(), bribe: () => { S.cash -= J.BRIBE(S); S.heat--; sfx.coin(); save(); showCamp(); },
    snd: () => { quiet = !quiet; mute(quiet); try { localStorage.setItem(KEY + 'q', quiet ? '1' : '0'); } catch (e) { /* fine */ } showCamp(); }, reset: () => put('full', `<div class="sp"></div><h2>Start again?</h2><p style="margin:12px 0 18px">This gang, its money and its history will be gone for good.</p><div class="foot"><button class="go mid" data-a="y">Start a new gang</button><button class="mid" data-a="n">Keep this one</button></div><div class="sp"></div>`, { y: () => { S = J.newGang((Date.now() ^ (Math.random() * 1e9)) | 0); save(); showCamp(); }, n: showCamp }),
  });
  if (S.out.length) tick = setInterval(() => { let due = false; ui.querySelectorAll('[data-t]').forEach(e => { if (+e.dataset.t <= Date.now()) due = true; e.textContent = left(+e.dataset.t); }); if (due) showCamp(); }, 1000);
}
const left = t => { const s = Math.max(0, Math.ceil((t - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const crewBtn = (c, a, cls, sub) => `<button class="${cls}" data-a="${a}">${face(c.id)}<b>${J.person(S, c.id).n}</b><span>${sub}</span></button>`;
const skills = p => `<div class="card sk">${Object.entries(J.SKILLS).map(([k, n]) => `<span>${n}</span><i style="--v:${p.sk[k] * 20}%" role="img" aria-label="${p.sk[k]} of 5"></i>`).join('')}</div>`;
function whoSheet(id) {
  view = null; const c = J.member(S, id), p = J.person(S, id), st = status(c), doc = c.st === 'hurt' && !away().includes(id), jail = c.st === 'jail', cost = jail ? J.bail(S) : J.DOCTOR;
  put('full', `<div class="scroll"><div class="big">${face(id)}<div><h2>${p.n}</h2><p style="margin-top:6px">${p.role}. ${J.mood(c.loy)}.</p>${st ? `<p class="d"><b>${st}${c.wait && !away().includes(id) ? `, ${c.wait} more job${c.wait > 1 ? 's' : ''}` : ''}</b></p>` : ''}</div></div><p style="font-size:20px">${p.bio}</p>${skills(p)}
  <p class="dim">${c.jobs ? `${c.jobs} job${c.jobs > 1 ? 's' : ''} with you.` : 'No jobs with you yet.'} ${c.loy < 25 ? 'Pay them better, or they’ll go.' : ''}${jail ? ' If nobody pays, it’s prison, and that’s the last you’ll see of them.' : ''}</p></div>
  <div class="foot">${doc || jail ? `<button class="go mid" data-a="pay" ${S.cash < cost ? 'disabled' : ''}>${jail ? 'Pay the bail' : 'Fetch the doctor'}, ${usd(cost)}</button>` : ''}<button class="mid" data-a="back">Back</button></div>`,
  { back: showCamp, pay: () => { S.cash -= cost; c.st = 'ok'; c.wait = 0; c.loy = Math.min(100, c.loy + (jail ? 15 : 4)); sfx.good(); save(); showCamp(); } });
}
function hireSheet() {
  view = null; const h = J.person(S, S.hire.id), pr = S.hire.price;
  put('full', `<div class="scroll"><div class="big">${face(h.id)}<div><h2>${h.n}</h2><p style="margin-top:6px">${h.role}. Wants to ride with you.</p></div></div><p style="font-size:20px">${h.bio}</p>${skills(h)}</div><div class="foot"><button class="go mid" data-a="y" ${S.cash < pr || S.crew.length >= 7 ? 'disabled' : ''}>${S.crew.length >= 7 ? 'The camp is full' : S.cash < pr ? `You need ${usd(pr)}` : `Take them on, ${usd(pr)}`}</button><button class="mid" data-a="n">Not today</button></div>`,
    { n: showCamp, y: () => { S.cash -= pr; S.crew.push({ id: h.id, st: 'ok', wait: 0, loy: 55, jobs: 0 }); S.hire = null; sfx.good(); save(); showCamp(); } });
}

/* ---------- choosing a job ---------- */
let team = [];
function jobSheet(j) {
  view = null; const f = free(); team = team.filter(id => f.some(c => c.id === id)); if (team.length < 2) team = f.slice(0, 3).map(c => c.id); S.news = [];
  const draw = () => put('full', `<div class="scroll"><h1 style="margin-top:4px">${j.name}</h1><p style="font-size:20px"><b class="w">${usd(j.pay)}</b> in ${j.cargo.toLowerCase()}. ${TODN[j.tod]}. ${guards(j.diff)}.</p>
  <h3 style="margin-top:6px">Who’s going?</h3><p class="dim" style="margin-top:-4px">Two or three. The best person for each moment does the work.</p>
  <div class="crew">${S.crew.map(c => { const s = status(c), on = team.includes(c.id); return crewBtn(c, 't:' + c.id, s ? 'no' : on ? 'on' : '', s || J.person(S, c.id).role); }).join('')}</div>
  <h3 style="margin-top:6px">How do you want to run it?</h3>
  <div class="ways"><button class="go" data-a="ride" ${team.length < 2 ? 'disabled' : ''}><b>Ride along</b><span>Watch it live and make the calls. About 4 minutes.</span></button><button data-a="plan" ${team.length < 2 ? 'disabled' : ''}><b>Plan it</b><span>Set the route, the gear and the orders, then watch them do it.</span></button><button data-a="send" ${team.length < 2 ? 'disabled' : ''}><b>Send them</b><span>They use their own judgment. News in 3 minutes, even if you close the game.</span></button></div></div>
  <div class="foot"><button class="mid" data-a="back">Back to camp</button></div>`, {
    t: id => { const c = J.member(S, id); if (status(c)) return whoSheet(id); const y = ui.querySelector('.scroll').scrollTop; team = team.includes(id) ? team.filter(x => x !== id) : team.concat(id).slice(-3); draw(); ui.querySelector('.scroll').scrollTop = y; },
    back: () => { save(); showCamp(); }, ride: () => startJob(j, 'live', null), plan: () => planSheet(j), send: () => sendJob(j),
  });
  draw();
}
let P = { route: 'gulch', gear: [], order: 'quiet' };
function planSheet(j) {
  const cost = () => P.gear.reduce((a, g) => a + J.GEAR[g].p, 0); while (cost() > S.cash) P.gear.pop();
  const w = (o, k, sel, x) => `<button class="${sel ? 'on' : ''}" data-a="${k}" ${x ? 'disabled' : ''} aria-pressed="${!!sel}"><b>${o.n}</b><span>${o.d}${o.p ? `. ${usd(o.p)}` : ''}</span></button>`;
  const draw = () => { const el = ui.querySelector('.scroll'), y = el ? el.scrollTop : 0; put('full', `<div class="scroll"><h1 style="margin-top:4px">The plan</h1><h3 style="margin-top:6px">Getting aboard</h3><div class="ways">${Object.entries(J.ROUTES).map(([k, o]) => w(o, 'r:' + k, P.route === k)).join('')}</div>
  <h3 style="margin-top:6px">Gear, up to two</h3><div class="ways two">${Object.entries(J.GEAR).map(([k, o]) => w(o, 'g:' + k, P.gear.includes(k), !P.gear.includes(k) && (P.gear.length > 1 || cost() + o.p > S.cash))).join('')}</div>
  <h3 style="margin-top:6px">If it goes wrong</h3><div class="ways">${Object.entries(J.ORDERS).map(([k, o]) => w(o, 'o:' + k, P.order === k)).join('')}</div></div>
  <div class="foot"><button class="go mid" data-a="go">Set it going${cost() ? `, ${usd(cost())}` : ''}</button><button class="mid" data-a="back">Back</button></div>`, {
    r: k => { P.route = k; draw(); }, o: k => { P.order = k; draw(); }, g: k => { P.gear = P.gear.includes(k) ? P.gear.filter(x => x !== k) : P.gear.concat(k); draw(); }, back: () => jobSheet(j), go: () => { S.cash -= cost(); const p = JSON.parse(JSON.stringify(P)); P.gear = []; startJob(j, 'plan', p); },
  }); ui.querySelector('.scroll').scrollTop = P._first ? y : 0; P._first = 1; };
  P._first = 0; draw();
}
function sendJob(j) {
  const R = J.startRun(S, j, team, 'send', null), had = R.log.length; while (R.ev) J.resolve(S, R, J.autoPick(S, R));
  S.out.push({ R, until: Date.now() + 180000 }); S.jobs = S.jobs.filter(x => x !== j); S.jobs.push(J.makeJob(S)); team = []; save(); showCamp();
}
function telegram(i) {
  view = null; const { R } = S.out[i], d = R.dead.length;
  put('full', `<div class="scroll"><h1 style="margin-top:4px">${R.job.name}</h1><ul class="log">${R.log.map(l => `<li class="card"><b class="${l.ok ? 'g' : 'd'}">${l.l}</b><p style="margin-top:3px">${l.t}</p></li>`).join('')}</ul>${tally(R)}</div>${shareBtns(R)}`, shareActs(R, () => { S.out.splice(i, 1); }));
  if (d) sfx.toll();
}

/* ---------- running a job live ---------- */
async function startJob(j, mode, plan) { const R = J.startRun(S, j, team, mode, plan); S.run = R; save(); await play(R, false); }
async function play(R, resume) {
  clearInterval(tick); view = null; const crew = () => J.active(R).map(id => ({ id, look: J.person(S, id).look }));
  await veil(resume ? 'Back in the saddle' : R.job.name, async () => { put('act', ''); stage.begin(R.job, crew(), R.ph > 0, R.loose); scene = stage; stage.update(.016); stage.render(); }); seen = 0; if (!resume) sfx.whistle();
  if (!resume) { put('act', hud(R)); await stage.wait(2.4); }
  while (R.ev) {
    const e = J.event(R); stage.setup(e); const i = R.mode === 'live' ? await ask(R, e) : await watch(R, e);
    const q = J.fill(S, R, e.o[i].l, R.ev.opts[i].who), o = J.resolve(S, R, i); if (o.cue === 'cut' && o.ok) R.loose = true; save();
    put('act', hud(R, 0) + `<div class="sp" data-a="fast"></div><p class="sh" style="font-weight:700;font-size:22px;text-align:center">${q}</p>`, { fast: () => { fast = fast > 1 ? 1 : 3; } });
    stage.liftTo = .1; stage.scale = 1; ui.onclick = () => { fast = 3; }; await stage.play(o); fast = 1; if (o.died) sfx.toll(); else o.ok ? sfx.good() : sfx.bad(); if (o.chips.some(c => c[0][0] === '+')) sfx.coin();
    stage.liftTo = .45; await tell(R, o); if (o.wiped) break;
  }
  S.run = R; save(); results(R);
}
const hud = (R, d = 0) => `<header class="sh"><div><h2>${R.job.name}</h2><b style="display:block;margin-top:5px">Haul so far ${usd(R.haul)}</b><div class="ties">${R.list.map((_, i) => `<i class="${i < R.ph ? 'on' : ''}"></i>`).join('')}</div></div><div class="r">${stars(Math.max(0, Math.min(5, S.heat + R.heat)))}</div></header>`;
const pc = o => o.pct > 72 ? 'g' : o.pct > 52 ? 'w' : 'd';
function ask(R, e) {
  stage.liftTo = .72; stage.scale = .3; const by = J.person(S, R.ev.by), why = [...new Set(R.ev.opts.flatMap(o => o.why))];
  return new Promise(res => { const card = (o, i) => { const q = e.o[i], p = J.person(S, o.who); return `<button class="o" data-a="pick:${i}">${o.sure && e.id !== 'debt' ? '' : face(o.who)}<div ${o.sure && e.id !== 'debt' ? 'style="padding:4px 0 4px 8px"' : ''}><b>${J.fill(S, R, q.l)}</b><span>${o.sure ? '' : p.n + '. '}${J.fill(S, R, q.h)}</span>${o.dead ? `<span class="risk">If it goes wrong, ${p.n} could die</span>` : ''}</div>${o.sure ? '' : `<i class="${pc(o)}">${o.pct}%</i>`}</button>`; };
    put('ask', `${hud(R)}<div class="sp"></div><div><div class="say sh">${face(R.ev.by)}<div><b>${by.n}</b><p>${J.fill(S, R, e.say)}</p></div></div>${why.length ? `<p class="sh dim" style="font-size:16px;margin-top:6px">${why.join('. ')}.</p>` : ''}${R.ev.opts.map(card).join('')}</div>`, { pick: i => res(+i) }); });
}
async function watch(R, e) {
  stage.liftTo = .5; stage.scale = .8; const i = J.autoPick(S, R), o = R.ev.opts[i], by = J.person(S, R.ev.by); let go; const tap = new Promise(r => go = r);
  put('act', `${hud(R)}<div class="sp"></div><button class="cap" data-a="n"><div class="say" style="margin:0">${face(R.ev.by)}<div><b>${by.n}</b><p>${J.fill(S, R, e.say)}</p></div></div></button>`, { n: () => go() }); await Promise.race([tap, stage.wait(3.6)]); return i;
}
function tell(R, o) {
  stage.scale = R.mode === 'live' ? .5 : 1; let go; const p = new Promise(r => go = r), auto = R.mode !== 'live';
  put('act', `${hud(R)}<div class="sp"></div><button class="cap" data-a="n">${o.text}<div class="chips">${o.chips.map(c => `<span class="${c[1] ? 'up' : ''}">${c[0]}</span>`).join('')}</div>${auto ? '' : '<span class="next">Go on</span>'}</button>`, { n: () => go() });
  return auto ? Promise.race([p, stage.wait(2.4 + o.text.length * .035)]) : p;
}
const tally = R => `<div class="card">${R.crew.map(id => { const p = J.person(S, id), d = R.dead.includes(id), j = R.jail.includes(id), h = R.hurt.includes(id); return `<p style="padding:2px 0"><b>${p.n}</b> ${d ? '<span class="d">is dead</span>' : j ? '<span class="d">is in jail</span>' : h ? '<span class="w">is wounded, out for 2 jobs</span>' : '<span class="g">came home fine</span>'}</p>`; }).join('')}</div>`;
const shareBtns = R => R.haul > 0 && J.active(R).length ? `<div class="foot"><p>The take is <b class="w">${usd(R.haul)}</b>. How do you split it?</p><div class="ways three">${Object.entries(J.SHARES).map(([k, s]) => `<button data-a="s:${k}" class="${k === 'fair' ? 'go' : ''}"><b style="font-size:18px">${s.n}</b><span>You keep ${usd(R.haul * (1 - s.cut))}</span></button>`).join('')}</div></div>` : `<div class="foot"><button class="go mid" data-a="s:fair">Back to camp</button></div>`;
const shareActs = (R, pre) => ({ s: k => { pre && pre(); J.finish(S, R, k); team = []; sfx.coin(); save(); showCamp(); } });
function results(R) {
  view = null; const d = R.dead.length, t = !J.active(R).length ? 'Nobody came back' : d ? 'You got away' : R.haul >= R.job.pay ? 'A perfect job' : R.haul > R.job.pay * .4 ? 'Clean getaway' : R.haul > 0 ? 'Better than nothing' : 'Home with nothing';
  put('full', `<div class="scroll"><h1 style="margin-top:4px">${t}</h1><p style="font-size:20px">${R.job.name}. ${usd(R.haul)} of a possible ${usd(R.job.pay)}${R.haul > R.job.pay ? ', and then some' : ''}.</p>${tally(R)}<h3 style="margin-top:6px">How it went</h3><ul class="log">${R.log.map(l => `<li class="card"><b class="${l.ok ? 'g' : 'd'}">${l.l}</b><p style="margin-top:3px">${l.t}</p></li>`).join('')}</ul></div>${shareBtns(R)}`, shareActs(R));
}

/* ---------- go ---------- */
window.__bc = { get S() { return S; }, stage, J, camp, set turbo(n) { turbo = n; }, freeze: () => { scene = null; } }; // for tools/check.cjs
function go() { if (S.run.ev) play(S.run, true); else { scene = camp; camp.seat(S.crew.map(c => J.person(S, c.id))); results(S.run); } }
mute(quiet); const linked = connect(); if (!had) await Promise.race([linked, new Promise(r => setTimeout(r, 6000))]); adopt(); if (S.run) go(); else showCamp();
