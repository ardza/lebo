// Balance check: node tools/sim.mjs
import * as J from '../js/job.js';
for (const how of ['send', 'plan-quiet', 'plan-bold', 'plan-safe', 'live']) {
  let jobs = 0, dead = 0, hurt = 0, haul = 0, pay = 0, ok = 0, n = 0, jail = 0, wiped = 0, end = 0, left = 0;
  for (let g = 0; g < 400; g++) {
    const S = J.newGang(g * 7919 + 13);
    for (let k = 0; k < 12; k++) {
      const job = S.jobs[0], can = S.crew.filter(c => c.st === 'ok').sort((a, b) => Object.values(J.person(S, b.id).sk).reduce((x, y) => x + y) - Object.values(J.person(S, a.id).sk).reduce((x, y) => x + y)).slice(0, 3).map(c => c.id);
      const plan = how.startsWith('plan') ? { route: 'cut', gear: ['steth', 'kit'], order: how.slice(5) } : null;
      const R = J.startRun(S, job, can, how, plan);
      while (R.ev) { let i = J.autoPick(S, R); if (how === 'live') { let b = -1e9; R.ev.opts.forEach((o, j) => { const f = J.event(R).o[j]; const w = o.pct - o.dead * 60 + (f.ok[1].loot || 0) * 45 - (f.tag === 'cold' ? 99 : 0) - (f.ok[1].lose || 0) * 80; if (w > b) { b = w; i = j; } }); } const r = J.resolve(S, R, i); n++; if (r.ok) ok++; if (/[{}]/.test(r.text)) throw r.text; if (r.wiped) wiped++; }
      jobs++; dead += R.dead.length; hurt += R.hurt.length; jail += R.jail.length; haul += R.haul; pay += job.pay; const c0 = S.crew.length; J.finish(S, R, 'fair'); left += Math.max(0, c0 - S.crew.length - R.dead.length);
      if (S.hire && S.cash > S.hire.price && S.crew.length < 5) { S.cash -= S.hire.price; S.crew.push({ id: S.hire.id, st: 'ok', wait: 0, loy: 55, jobs: 0 }); S.hire = null; }
    }
    end += S.cash;
  }
  console.log(how.padEnd(11), 'success', (ok / n * 100).toFixed(0) + '%', 'haul', (haul / pay * 100).toFixed(0) + '% of pay', 'per job: dead', (dead / jobs).toFixed(3), 'hurt', (hurt / jobs).toFixed(2), 'wiped', wiped, 'cash after 12', Math.round(end / 400));
}
