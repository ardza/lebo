// Plays many descents with a simple bot to check balance.  node tools/sim.js [runs] [tinker] [mode] [rank]
const G = require('../engine.js');
const [N = 60, who = 'wren', mode = 'full', rank = 0] = process.argv.slice(2);
const sum = a => a.reduce((x, y) => x + y, 0);
const worth = S => { const f = S.f, t = sum(f.thr); return (f.hp <= 0 ? 1e4 : 0) - Math.max(0, f.hp) - t * (t >= S.hp ? 6 : 1.25) + f.burn * 3 + S.hp * 1.2 + S.coins * .5 + Object.values(f.mem).reduce((a, m) => a + (m && m.v ? m.v * .9 : 0), 0); };
function playTurn(S) {
  for (;;) {
    let best = null;
    S.f.hand.forEach((h, i) => { if (!h.used) for (let c = 0; c < 5; c++) { const w = worth(G.preview(S, i, c).S); if (!best || w > best.w) best = { w, i, c }; } });
    if (!best) break;
    if (S.f.shakes && S.f.drops === 0) { const u = S.f.hand; if (sum(u.map(h => h.v)) < sum(u.map(h => h.s / 2)) - .5) { G.shake(S); continue; } }
    G.drop(S, best.i, best.c);
    if (S.f.over) return;
  }
  G.endTurn(S);
}
// how good is this board? average of a few fixed rolls against a dummy
function power(S, n = 5) {
  let t = 0;
  for (let k = 0; k < n; k++) {
    const C = JSON.parse(JSON.stringify(S)); C.rng = 1000 + k * 77; C.charms = S.charms;
    G.startFight(C, 'mudpup', 'beast'); C.f.hp = C.f.max = 1e6; C.f.turn = 2;
    const th = sum(C.f.thr); const h0 = C.hp;
    C.f.shakes = 0;
    for (let r = 0; r < C.f.hand.length; r++) { let b = null; for (let c = 0; c < 5; c++) { const w = worth(G.preview(C, r, c).S); if (!b || w > b.w) b = { w, c }; } G.drop(C, r, b.c); }
    t += 1e6 - C.f.hp + th - sum(C.f.thr) + C.f.burn * 3 + (C.hp - h0) * 2;
  }
  return t / n;
}
function build(S) {
  let guard = 0;
  while (S.bench.length && guard++ < 20) {
    let best = { w: -1 };
    for (let b = 0; b < 20; b++) { const C = JSON.parse(JSON.stringify(S)); G.move(C, { n: 0 }, { b }); const w = power(C, 3); if (w > best.w) best = { w, b }; }
    const w0 = power(S, 3);
    if (best.w > w0) { const had = S.board[best.b]; const r = G.move(S, { n: 0 }, { b: best.b }); if (had && r !== 'fuse') G.scrap(S, { n: 0 }); } else G.scrap(S, { n: 0 });
  }
}
const log = { win: 0, death: {}, turns: [], pw: {}, hp: {}, best: [] };
for (let k = 0; k < N; k++) {
  const S = G.newRun({ tinker: who, seed: 'sim' + k, mode, rank: +rank });
  let g = 0;
  while (S.at.k !== 'over' && g++ < 3000) {
    const a = S.at;
    if (a.k === 'path') {
      build(S); const key = S.biome + '.' + S.step; (log.pw[key] ||= []).push(power(S, 3)); (log.hp[key] ||= []).push(S.hp / S.max);
      const pref = S.hp / S.max < .55 ? ['rest', 'mystery', 'shop', 'beast', 'nasty'] : ['rest', 'shop', 'nasty', 'beast', 'mystery'];
      let i = 0; a.opts.forEach((o, j) => { if (pref.indexOf(o.k) < pref.indexOf(a.opts[i].k)) i = j; }); G.choosePath(S, i);
    } else if (a.k === 'fight') { playTurn(S); if (S.f && S.f.over === 'won') { log.turns.push(S.f.turn); G.winFight(S); } }
    else if (a.k === 'reward') {
      let b = { w: -1 }; a.parts.forEach((p, i) => { const C = JSON.parse(JSON.stringify(S)); C.bench = [p]; for (let q = 0; q < 20; q += 1) { const D = JSON.parse(JSON.stringify(C)); G.move(D, { n: 0 }, { b: q }); const w = power(D, 1); if (w > b.w) b = { w, i }; } });
      G.take(S, 'parts', b.i); if (a.charms && a.charms.length) G.take(S, 'charms', 0); if (a.dice) G.take(S, 'dice', 0); G.leaveReward(S);
    } else if (a.k === 'shop') { a.items.forEach((o, i) => { if (o.t !== 'tea' || S.hp < S.max * .7) G.buy(S, i); }); G.advance(S); }
    else if (a.k === 'rest') { if (S.hp < S.max * .6) G.rest(S, 'nap'); else { const l = S.board.concat(S.bench).filter(Boolean); const i = l.findIndex(p => p.l < 3); G.rest(S, 'part', Math.max(0, i)); } G.advance(S); }
    else if (a.k === 'event') { G.choose(S, G.EVENTS.find(e => e.id === a.id).o[0].can && !G.EVENTS.find(e => e.id === a.id).o[0].can(S) ? 1 : 0); G.advance(S); }
  }
  if (S.at.won) log.win++; else { const d = S.biome + '.' + S.step; log.death[d] = (log.death[d] || 0) + 1; }
  log.best.push(S.stats.best);
}
const avg = a => (sum(a) / a.length).toFixed(1);
console.log(who, mode, 'rank', rank, 'wins', log.win + '/' + N, 'avg turns/fight', avg(log.turns), 'max', Math.max(...log.turns), 'best hit', avg(log.best));
console.log('deaths', JSON.stringify(log.death));
console.log(Object.entries(log.pw).map(([k, v]) => k + ' pw' + avg(v) + ' hp' + avg(log.hp[k].map(x => x * 100)) + '% n' + v.length).join('\n'));
