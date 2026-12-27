// Clatterdeep rules. No drawing here, so tools/sim.js can run it in Node.
// The only randomness in a fight is the dice roll and the beast's plan; a drop is fully predictable.
(function (root) {
'use strict';
const COLS = 5, ROWS = 4, SIZES = [4, 6, 8, 10, 12, 20];

/* ---------- random ---------- */
function rnd(S) {
  S.rng = (S.rng + 0x6D2B79F5) | 0;
  let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (S, n) => Math.floor(rnd(S) * n);
const pick = (S, a) => a[int(S, a.length)];
function sample(S, a, n) {
  const b = a.slice(), out = [];
  while (b.length && out.length < n) out.push(b.splice(int(S, b.length), 1)[0]);
  return out;
}
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };

/* ---------- parts ----------
   act(x, t, l): x = context, t = the falling die, l = level 1-3.
   Return {dc:-1|1} to slide, {top:1} to go back up, {stop:1} to leave play. */
const L = (l, a, b, c) => [a, b, c][l - 1];
const PARTS = {
  rampL: { n: 'Left ramp', r: 1, val: 1, d: l => `Slides the die one column left. +${L(l, 1, 3, 6)}.`, act: (x, t, l) => (x.add(t, L(l, 1, 3, 6) + x.has('oil') * 2), { dc: -1 }) },
  rampR: { n: 'Right ramp', r: 1, val: 1, d: l => `Slides the die one column right. +${L(l, 1, 3, 6)}.`, act: (x, t, l) => (x.add(t, L(l, 1, 3, 6) + x.has('oil') * 2), { dc: 1 }) },
  bell: { n: 'Bumper bell', r: 1, val: 1, d: l => `+${L(l, 2, 4, 8)}.`, act: (x, t, l) => x.add(t, L(l, 2, 4, 8)) },
  wedge: { n: 'Splitter', r: 1, d: l => `Splits the die in half, one piece to each side${l > 1 ? `. Each piece gets +${L(l, 0, 2, 5)}` : ''}.`, act: (x, t, l) => {
    const b = Math.floor(t.v / 2), extra = L(l, 0, 2, 5);
    if (b > 0) { x.spawn(t, b + extra, 1); }
    x.set(t, Math.ceil(t.v / 2) + extra); return { dc: -1 };
  } },
  flip: { n: 'Flipper', r: 1, val: 1, d: l => `${L(l, '3 or less', '4 or less', '5 or less')} gets flipped: the die becomes ${L(l, 7, 10, 14)} minus its value.`, act: (x, t, l) => { if (t.v <= l + 2) x.set(t, L(l, 7, 10, 14) - t.v); } },
  even: { n: 'Even Steven', r: 1, val: 1, d: l => `Even dice get +${L(l, 4, 7, 12)}.`, act: (x, t, l) => { if (t.v % 2 === 0) x.add(t, L(l, 4, 7, 12)); } },
  odd: { n: 'Odd duck', r: 1, val: 1, d: l => `Odd dice get +${L(l, 4, 7, 12)}.`, act: (x, t, l) => { if (t.v % 2) x.add(t, L(l, 4, 7, 12)); } },
  brolly: { n: 'Brolly', r: 1, d: l => `Each die that passes blocks ${L(l, 1, 2, 4)} in this column and the ones beside it.`, act: (x, t, l) => x.brolly(L(l, 1, 2, 4)) },
  early: { n: 'Early bird', r: 1, val: 1, d: l => `The first die you drop each turn gets +${L(l, 5, 9, 15)}.`, act: (x, t, l) => { if (x.f.drops === 0) x.add(t, L(l, 5, 9, 15)); } },
  lantern: { n: 'Last lantern', r: 1, val: 1, d: l => `The last die in your hand gets +${L(l, 6, 11, 18)}.`, act: (x, t, l) => { if (!x.f.hand.some(h => !h.used)) x.add(t, L(l, 6, 11, 18)); } },
  stilts: { n: 'Stilts', r: 1, val: 1, d: l => `Lifts low dice up to ${L(l, 5, 8, 12)}.`, act: (x, t, l) => { if (t.v < L(l, 5, 8, 12)) x.set(t, L(l, 5, 8, 12)); } },
  hen: { n: 'Hen', r: 2, d: l => `Lays an egg worth ${L(l, 2, 4, 7)} that rolls down to the left. Eggs don't bother hens.`, act: (x, t, l) => { if (!t.egg) x.spawn(t, L(l, 2, 4, 7) + x.has('basket') * 2, -1, true); } },
  magnet: { n: 'Magnet', r: 2, val: 1, d: l => `Pulls in dice falling through the cells beside it. +${L(l, 2, 4, 7)}.`, act: (x, t, l) => x.add(t, L(l, 2, 4, 7)) },
  match: { n: 'Match', r: 2, d: l => `Lights the die. When it lands, the beast burns for ${L(l, 2, 4, 7)} more each turn. Burn fades by 1 a turn.`, act: (x, t, l) => { t.fire += L(l, 2, 4, 7) + x.has('matchbox') * 1; x.ev.push({ k: 'fire', t: t.id }); } },
  drill: { n: 'Drill tip', r: 2, val: 1, d: l => `The die ignores attacks and armour and hits the beast in full.${l > 1 ? ` +${L(l, 0, 3, 7)}.` : ''}`, act: (x, t, l) => { t.pierce = true; if (l > 1) x.add(t, L(l, 0, 3, 7)); } },
  bomb: { n: 'Firecracker', r: 2, d: l => `When the die lands it also splashes ${L(l, 'half', 'three quarters', 'all')} of its value into both columns beside it.`, act: (x, t, l) => { t.bomb = Math.max(t.bomb, L(l, .5, .75, 1)); } },
  cog: { n: 'Cog', r: 2, val: 1, d: l => `+${L(l, 1, 2, 4)} for every part touching it.`, act: (x, t, l) => x.add(t, L(l, 1, 2, 4) * x.touching()) },
  snow: { n: 'Snowball', r: 2, val: 1, d: l => `+1, and ${L(l, 1, 2, 4)} more each time it's used this fight.`, act: (x, t, l) => { const m = x.mem() || 0; x.add(t, 1 + m); x.mem(m + L(l, 1, 2, 4)); } },
  drum: { n: 'Drum', r: 2, val: 1, d: l => `Every third die to land on it gets +${L(l, 9, 15, 24)}.`, act: (x, t, l) => { const m = ((x.mem() || 0) + 1) % 3; x.mem(m); if (m === 0) x.add(t, L(l, 9, 15, 24)); } },
  anvil: { n: 'Anvil', r: 2, val: 1, d: l => `+${L(l, 2, 4, 6)} for every empty cell in its column.`, act: (x, t, l) => x.add(t, L(l, 2, 4, 6) * x.emptyInCol()) },
  kettle: { n: 'Kettle', r: 2, d: l => `Holds a die until a second one arrives, then pours out both as one. +${L(l, 4, 8, 14)}.`, act: (x, t, l) => {
    const m = x.mem();
    if (!m) { x.mem({ v: t.v, fire: t.fire }); x.ev.push({ k: 'held', t: t.id, cell: x.cell, v: t.v }); return { stop: 1 }; }
    x.mem(0); t.fire += m.fire; x.add(t, m.v + L(l, 4, 8, 14));
  } },
  pump: { n: 'Tea urn', r: 2, d: l => `The first die of 6 or more each turn heals you ${L(l, 1, 2, 3)}. Up to ${5 * l} a fight.`, act: (x, t, l) => { const m = x.mem() || 0; if (t.v >= 6 && m < 5 * l && x.use(1)) { const h = Math.min(L(l, 1, 2, 3), 5 * l - m); x.mem(m + h); x.heal(h); } } },
  piggy: { n: 'Piggy bank', r: 2, d: l => `The first die each turn earns ${l} coin${l > 1 ? 's' : ''}. Up to ${4 * l} a fight.`, act: (x, t, l) => { const m = x.mem() || 0; if (m < 4 * l && x.use(1)) { x.mem(m + l); x.coin(l); } } },
  press: { n: 'Doubler', r: 3, val: 1, d: l => `Doubles the first ${l > 1 ? l + ' dice' : 'die'} each turn.`, act: (x, t, l) => { if (x.use(l)) x.set(t, t.v * 2); } },
  spring: { n: 'Springboard', r: 3, d: l => `Bounces each die back to the top of this column, once.${l > 1 ? ` +${L(l, 0, 3, 7)}.` : ''}`, act: (x, t, l) => { if (t.sprung.includes(x.cell)) return; t.sprung = t.sprung.concat(x.cell); if (l > 1) x.add(t, L(l, 0, 3, 7)); return { top: 1 }; } },
  cuckoo: { n: 'Cuckoo', r: 3, d: l => `Sets off the part above it again${l > 1 ? `, ${l} times` : ''}. Only works on parts that change the number.`, act: (x, t, l) => x.again(t, l) },
  yoyo: { n: 'Yo-yo', r: 3, d: l => `The first ${l > 1 ? l + ' dice' : 'die'} each turn come${l > 1 ? '' : 's'} back to your hand after landing.`, act: (x, t, l) => { if (t.main && !t.ret && x.use(l)) t.ret = true; } },
  cat: { n: 'Lucky cat', r: 3, val: 1, d: l => `A die showing exactly 7 is multiplied by ${L(l, 3, 4, 6)}.`, act: (x, t, l) => { if (t.v === 7) x.set(t, 7 * L(l, 3, 4, 6)); } },
  mirror: { n: 'Mirror', r: 3, d: l => `The first die each turn gets a twin worth ${L(l, 'half', 'three quarters', 'all')} as much, falling to its right.`, act: (x, t, l) => { if (x.use(1)) x.spawn(t, Math.max(1, Math.ceil(t.v * L(l, .5, .75, 1))), 1); } },
};
for (const k in PARTS) PARTS[k].id = k;
const BASE_POOL = ['rampL', 'rampR', 'bell', 'wedge', 'flip', 'even', 'odd', 'brolly', 'early', 'stilts', 'hen', 'magnet', 'match', 'drill', 'cog', 'snow', 'press', 'spring'];
const UNLOCKS = ['kettle', 'bomb', 'lantern', 'drum', 'cat', 'pump', 'anvil', 'mirror', 'piggy', 'yoyo', 'cuckoo']; // one per 3 beasts beaten

/* ---------- charms ---------- */
const CHARMS = {
  rattle: { n: 'Baby rattle', d: 'One extra shake every turn.' },
  boots: { n: 'Big boots', d: 'Max health +12, and heal 12.' },
  tinhat: { n: 'Tin hat', d: 'Take 2 less damage each turn.' },
  oil: { n: 'Oil can', d: 'Ramps add 2 more.' },
  basket: { n: 'Egg basket', d: 'Eggs are worth 2 more.' },
  matchbox: { n: 'Matchbox', d: 'Every match burns for 1 more.' },
  coal: { n: 'Slow coal', d: 'Burn no longer fades.' },
  crowbar: { n: 'Crowbar', d: 'Armour counts for 3 less.' },
  purse: { n: 'Fat purse', d: '6 extra coins after every fight.' },
  sandwich: { n: 'Packed lunch', d: 'Heal 4 after every fight.' },
  one: { n: 'Lonely one', d: 'Ones roll as the highest face instead.' },
  timer: { n: 'Egg timer', d: 'Get one extra six-sided die on the first turn of a fight.' },
  whet: { n: 'Whetstone', d: 'Every die that hurts the beast hurts it 2 more.' },
  edges: { n: 'Elbow pads', d: 'Dice landing in the two outside columns get +3.' },
  middle: { n: 'Plumb line', d: 'Dice landing in the middle column get +3.' },
  duster: { n: 'Feather duster', d: 'Beasts can’t gum up your parts.' },
  prints: { n: 'Blueprints', d: 'Choose from one more part after each fight.' },
  wind: { n: 'Second wind', d: 'The first time you would lose, stay up with 12 health.' },
  showoff: { n: 'Show-off medal', d: 'Take no damage in a turn and the beast loses 6.' },
  coupon: { n: 'Coupon book', d: 'Everything in the shop costs a quarter less.' },
};
for (const k in CHARMS) CHARMS[k].id = k;

const KINDS = {
  plain: { n: '', d: 'An ordinary die.' },
  ember: { n: 'Ember', d: 'Already lit: makes the beast burn for 2 when it lands.' },
  lead: { n: 'Lead', d: 'Ignores attacks and armour.' },
  rubber: { n: 'Rubber', d: 'Bounces back to the top once instead of landing.' },
  lucky: { n: 'Lucky', d: 'Rolls twice and keeps the higher.' },
  gold: { n: 'Gold', d: 'Earns 1 coin when it lands. Up to 4 a fight.' },
};

/* ---------- beasts ---------- */
const TRAITS = {
  soft: 'Soft spot: double damage in the marked column. It moves every turn.',
  shell: 'Armoured: plated columns shrug off some of each hit.',
  gum: 'Gummy: jams one of your parts each turn.',
  gum2: 'Webs: jams two of your parts each turn.',
  slip: 'Slippery: dice slide one column right as they land.',
  spiky: 'Spiky: dice landing for 3 or less do nothing.',
  regrow: 'Regrows: heals a little every turn.',
  angry: 'Short fuse: attacks grow every turn.',
  thief: 'Light-fingered: steals coins when it hurts you.',
  open: 'All shell: only one column is unarmoured, and it moves.',
  furnace: 'Hot: attacks grow, and it jams a part each turn. Soft spot moves.',
};
const B = (id, n, biome, hp, p, pats, tr) => ({ id, n, biome, hp, p, pats, tr });
const BEASTS = [
  B('mudpup', 'Mudpup', 0, .8, .9, ['claws', 'slam', 'claws'], ''),
  B('mosshog', 'Moss hog', 0, 1, 1, ['bite', 'claws', 'rest', 'slam'], 'soft'),
  B('snail', 'Lodger snail', 0, .95, .8, ['slam', 'bite'], 'shell'),
  B('newt', 'Damp newt', 0, .9, 1, ['ends', 'sweep', 'claws'], 'slip'),
  B('cap', 'Capper', 1, 1, 1, ['sweep', 'bite', 'claws'], 'regrow'),
  B('puff', 'Puffball', 1, .85, .9, ['sweep', 'sweep', 'slam'], 'angry'),
  B('moth', 'Larder moth', 1, .9, 1, ['ends', 'claws', 'bite'], 'gum'),
  B('truffle', 'Truffler', 1, 1.1, 1, ['slam', 'claws', 'rest', 'bite'], 'thief'),
  B('shard', 'Shardback', 2, .95, 1, ['claws', 'bite', 'slam'], 'shell'),
  B('urchin', 'Glass urchin', 2, .9, 1, ['sweep', 'ends', 'sweep'], 'spiky'),
  B('eel', 'Mirror eel', 2, 1, 1.05, ['bite', 'claws', 'slam'], 'slip'),
  B('bat', 'Tinkle bat', 2, .95, 1.1, ['claws', 'ends', 'rest', 'sweep'], 'soft'),
  B('clinker', 'Clinker', 3, 1.05, 1, ['slam', 'bite', 'claws'], 'shell'),
  B('salam', 'Salamander', 3, 1, 1.1, ['sweep', 'claws', 'slam'], 'angry'),
  B('soot', 'Soot goblin', 3, .95, 1, ['claws', 'ends', 'bite'], 'gum'),
  B('bellows', 'Bellows beast', 3, 1.15, 1, ['rest', 'sweep', 'slam'], 'regrow'),
];
const GUARDS = [
  B('grumbler', 'Old Grumbler', 0, 2, 1.05, ['bite', 'sweep', 'slam', 'claws'], 'soft'),
  B('weaver', 'The Weaver', 1, 2.1, 1.05, ['claws', 'sweep', 'ends', 'bite'], 'gum2'),
  B('jack', 'Glass Jack', 2, 1.75, 1.1, ['bite', 'claws', 'slam', 'sweep'], 'open'),
  B('cinder', 'Mother Cinder', 3, 2.4, 1.05, ['sweep', 'claws', 'bite', 'slam'], 'furnace'),
];
const BIOMES = ['Mossy Well', 'Mushroom Cellar', 'Glass Cave', 'Furnace Floor'];
const TUNE = { hp: [23, 52, 98, 165], p: [4.2, 7, 11, 16.5], step: .07, pstep: .035, endless: 1.75 };

/* ---------- tinkers ---------- */
const at = (r, c, id, l) => [r * COLS + c, id, l || 1];
const TINKERS = [
  { id: 'wren', n: 'Wren', d: 'A bit of everything. A good place to start.', hp: 45, dice: ['6', '6', '6', '6'], board: [at(1, 1, 'rampR'), at(1, 3, 'rampL'), at(2, 2, 'bell'), at(3, 2, 'bell'), at(2, 0, 'brolly')], need: 0, how: '' },
  { id: 'mabel', n: 'Mabel', d: 'Small dice, busy hens. Fills every column with eggs.', hp: 42, dice: ['4', '4', '4', '4', '4'], board: [at(0, 2, 'hen'), at(1, 4, 'hen'), at(2, 1, 'bell'), at(3, 3, 'cog'), at(2, 3, 'stilts')], need: 1, stat: 'guards', how: 'Beat 1 guardian' },
  { id: 'soot', n: 'Soot', d: 'Light it, block, and let it burn.', hp: 40, dice: ['6e', '6', '6', '6'], board: [at(1, 2, 'match'), at(2, 0, 'brolly'), at(2, 4, 'brolly'), at(1, 1, 'rampR'), at(3, 2, 'bell')], need: 4, stat: 'guards', how: 'Beat 4 guardians in total' },
  { id: 'otto', n: 'Otto', d: 'Three enormous dice, two splitters, no subtlety.', hp: 48, dice: ['12', '10', '8'], board: [at(0, 2, 'wedge'), at(1, 1, 'wedge'), at(2, 3, 'bell'), at(3, 2, 'magnet')], need: 1, stat: 'wins', how: 'Finish any descent' },
];
const RANKS = ['The normal way down.', 'Beasts have 10% more health.', 'Resting heals less.', 'Beasts hit 10% harder.', 'Start with 6 less health.', 'Shops cost 25% more.', 'Guardians have 20% more health.', 'Nasty beasts give no healing room: heal less after guardians.', 'Beasts hit another 12% harder.'];
const parseDie = s => { const k = { e: 'ember', l: 'lead', r: 'rubber', u: 'lucky', g: 'gold' }[s.slice(-1)]; return { s: parseInt(s), k: k || 'plain' }; };

/* ---------- run ---------- */
function newRun(o) {
  const T = TINKERS.find(t => t.id === o.tinker) || TINKERS[0], rank = o.rank || 0;
  const S = { v: 1, tinker: T.id, rank, mode: o.mode || 'full', seed: String(o.seed), rng: hash(o.seed), biome: 0, step: 0,
    hp: T.hp - (rank >= 4 ? 6 : 0), coins: 12, board: Array(COLS * ROWS).fill(null), bench: [], charms: [], dice: T.dice.map(parseDie),
    pool: o.pool || BASE_POOL.concat(UNLOCKS), stats: { beasts: 0, guards: 0, best: 0, turns: 0 }, seen: [], at: null, f: null, windUsed: false };
  S.max = S.hp;
  for (const [i, id, l] of T.board) S.board[i] = { id, l };
  toPath(S);
  return S;
}
const biomes = S => S.mode === 'full' ? 4 : 2;
const steps = S => S.mode === 'full' ? 7 : 5;
const has = (S, id) => S.charms.includes(id) ? 1 : 0;

function toPath(S) {
  const n = steps(S), last = S.step === n - 1;
  let kinds;
  if (last) kinds = ['guardian'];
  else if (S.step === 0) kinds = ['beast', 'beast'];
  else if (S.step === n - 2) kinds = ['rest', 'shop'];
  else if (S.step === 2) kinds = ['beast', 'nasty', 'shop'];
  else kinds = sample(S, ['beast', 'nasty', 'mystery', 'beast', S.step > 2 ? 'nasty' : 'mystery'], 3);
  const b = S.biome % 4, pool = sample(S, BEASTS.filter(x => x.biome === b && x.id !== S.last), 3);
  S.f = null;
  S.at = { k: 'path', opts: kinds.map((k, i) => ({ k, beast: k === 'guardian' ? GUARDS[b].id : (k === 'beast' || k === 'nasty') ? pool[i % pool.length].id : null })) };
}
function advance(S) {
  S.step++;
  if (S.step >= steps(S)) { S.step = 0; S.biome++; }
  toPath(S);
}
function choosePath(S, i) {
  const o = S.at.opts[i];
  if (o.k === 'shop') return openShop(S);
  if (o.k === 'rest') return S.at = { k: 'rest' };
  if (o.k === 'mystery') { let e = pick(S, EVENTS.filter(x => !S.seen.includes(x.id))) || pick(S, EVENTS); S.seen.push(e.id); return S.at = { k: 'event', id: e.id }; }
  startFight(S, o.beast, o.k);
}
const beastSpec = id => BEASTS.concat(GUARDS).find(b => b.id === id);

function scale(S) {
  const b = Math.min(S.biome, 3), over = Math.max(0, S.biome - 3), st = S.step * (S.mode === 'full' ? 1 : 1.4), m = Math.pow(TUNE.endless, over);
  return { hp: TUNE.hp[b] * (1 + TUNE.step * st) * m * (S.rank >= 1 ? 1.1 : 1), p: TUNE.p[b] * (1 + TUNE.pstep * st) * Math.pow(1.5, over) * (S.rank >= 3 ? 1.1 : 1) * (S.rank >= 8 ? 1.12 : 1) };
}
function startFight(S, id, kind) {
  const b = beastSpec(id), sc = scale(S), nasty = kind === 'nasty';
  let hp = sc.hp * b.hp * (nasty ? 1.4 : 1) * (kind === 'guardian' && S.rank >= 6 ? 1.2 : 1);
  hp = Math.round(hp);
  S.last = id;
  S.f = { id, kind, hp, max: hp, p: sc.p * b.p * (nasty ? 1.2 : 1), turn: 0, burn: 0, hand: [], thr: [0, 0, 0, 0, 0], full: [0, 0, 0, 0, 0], shell: [0, 0, 0, 0, 0], soft: -1, jam: [], uses: {}, mem: {}, drops: 0, shakes: 0, first: 0, coins: 0, over: null };
  S.at = { k: 'fight' };
  nextTurn(S);
}
function threats(S, pat, p) {
  const t = [0, 0, 0, 0, 0], r = x => Math.max(1, Math.round(x));
  if (pat === 'claws') sample(S, [0, 1, 2, 3, 4], 2).forEach(c => t[c] = r(p));
  if (pat === 'slam') t[int(S, 5)] = r(p * 2);
  if (pat === 'sweep') t.fill(r(p * .5));
  if (pat === 'bite') { const s = int(S, 3); t[s] = r(p * .6); t[s + 1] = r(p * 1); t[s + 2] = r(p * .6); }
  if (pat === 'ends') { t[0] = t[4] = r(p * 1.05); }
  return t;
}
function roll(S, d) {
  let v = 1 + int(S, d.s);
  if (d.k === 'lucky') v = Math.max(v, 1 + int(S, d.s));
  if (v === 1 && has(S, 'one')) v = d.s;
  return v;
}
function nextTurn(S) {
  const f = S.f, b = beastSpec(f.id);
  f.turn++; S.stats.turns++;
  const grow = (b.tr === 'angry' ? .14 : b.tr === 'furnace' ? .07 : 0) + (f.turn > 6 ? .1 : 0);
  if (f.turn > 1) f.p *= 1 + grow;
  f.pat = b.pats[(f.turn - 1) % b.pats.length];
  f.thr = threats(S, f.pat, f.p); f.full = f.thr.slice();
  f.uses = {}; f.drops = 0; f.shakes = 1 + has(S, 'rattle');
  const amt = Math.max(1, Math.round(f.p * .4) - has(S, 'crowbar') * 3);
  if (b.tr === 'shell' && f.turn === 1) sample(S, [0, 1, 2, 3, 4], 2).forEach(c => f.shell[c] = amt);
  if (b.tr === 'open') { const o = int(S, 5); f.shell = f.shell.map((_, c) => c === o ? 0 : amt); }
  if (b.tr === 'soft' || b.tr === 'furnace') f.soft = int(S, 5);
  const j = b.tr === 'gum2' ? 2 : (b.tr === 'gum' || b.tr === 'furnace') ? 1 : 0;
  f.jam = has(S, 'duster') ? [] : sample(S, S.board.map((p, i) => p ? i : -1).filter(i => i >= 0), j);
  const dice = S.dice.concat(f.turn === 1 && has(S, 'timer') ? [{ s: 6, k: 'plain' }] : []);
  f.hand = dice.map(d => ({ s: d.s, k: d.k, v: roll(S, d), used: false }));
}
function shake(S) {
  const f = S.f; if (f.shakes < 1 || !f.hand.some(h => !h.used)) return false;
  f.shakes--;
  f.hand.forEach(h => { if (!h.used) h.v = roll(S, h); });
  return true;
}

/* ---------- the drop ---------- */
function drop(S, i, col) {
  const f = S.f, h = f.hand[i], ev = [], q = [];
  if (!h || h.used) return ev;
  h.used = true;
  let nid = 0, budget = 400, cur = null;
  const mk = o => Object.assign({ id: nid++, fire: 0, pierce: false, bomb: 0, sprung: [], egg: false, main: false, ret: false, bounced: true, gold: false, s: h.s, kd: h.k }, o);
  const x = {
    f, ev, cell: 0,
    has: id => has(S, id),
    set(t, v) { t.v = v; ev.push({ k: 'val', t: t.id, v, cell: x.cell }); },
    add(t, n) { if (n) x.set(t, t.v + n); },
    mem(v) { if (v === undefined) return f.mem[x.cell]; f.mem[x.cell] = v; },
    use(n) { const u = f.uses[x.cell] || 0; if (u >= n) return false; f.uses[x.cell] = u + 1; return true; },
    touching() { const r = Math.floor(x.cell / COLS), c = x.cell % COLS; return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && a < ROWS && b >= 0 && b < COLS && S.board[a * COLS + b]).length; },
    emptyInCol() { let n = 0; for (let r = 0; r < ROWS; r++) if (!S.board[r * COLS + x.cell % COLS]) n++; return n; },
    spawn(t, v, dc, egg) {
      const r = Math.floor(x.cell / COLS), c = x.cell % COLS, c2 = c + dc >= 0 && c + dc < COLS ? c + dc : c;
      const n = mk({ v, r, c, next: c2, fire: egg ? 0 : t.fire, pierce: egg ? false : t.pierce, bomb: egg ? 0 : t.bomb, sprung: t.sprung.slice(), egg: !!egg || t.egg });
      q.push(n); ev.push({ k: 'new', t: n.id, r, c, v, egg: n.egg });
    },
    brolly(n) { const c = x.cell % COLS; for (let k = c - 1; k <= c + 1; k++) if (k >= 0 && k < COLS) f.thr[k] = Math.max(0, f.thr[k] - n); ev.push({ k: 'thr', thr: f.thr.slice(), cell: x.cell }); },
    heal(n) { S.hp = Math.min(S.max, S.hp + n); ev.push({ k: 'heal', n, hp: S.hp, cell: x.cell }); },
    coin(n) { S.coins += n; ev.push({ k: 'coin', n, coins: S.coins, cell: x.cell }); },
    again(t, n) {
      const up = x.cell - COLS, p = up >= 0 && !f.jam.includes(up) && S.board[up];
      if (!p || !PARTS[p.id].val) return;
      const me = x.cell; x.cell = up;
      for (let k = 0; k < n; k++) { ev.push({ k: 'trig', cell: up }); PARTS[p.id].act(x, t, p.l); }
      x.cell = me;
    },
  };
  const hit = (t, c, v) => {
    if (v <= 0) return;
    if (c === 2 && has(S, 'middle')) v += 3;
    if ((c === 0 || c === 4) && has(S, 'edges')) v += 3;
    let blk = 0, dmg = 0; const b = beastSpec(f.id);
    if (b.tr === 'spiky' && v <= 3) { ev.push({ k: 'land', t: t.id, c, v, blk: 0, dmg: 0, hp: f.hp, thr: f.thr.slice(), nope: 1 }); return; }
    if (t.pierce) dmg = v;
    else { blk = Math.min(v, f.thr[c]); f.thr[c] -= blk; dmg = Math.max(0, v - blk - (v > blk ? f.shell[c] : 0)); }
    if (dmg && has(S, 'whet')) dmg += 2;
    if (c === f.soft) dmg *= 2;
    f.hp -= dmg; S.stats.best = Math.max(S.stats.best, dmg);
    ev.push({ k: 'land', t: t.id, c, v, blk, dmg, hp: f.hp, thr: f.thr.slice() });
  };
  const first = f.turn === 1 && f.drops === 0;
  q.push(mk({ v: h.v, r: -1, c: col, next: col, main: true, bounced: h.k !== 'rubber', fire: h.k === 'ember' ? 2 + has(S, 'matchbox') : 0, pierce: h.k === 'lead', gold: h.k === 'gold' }));
  ev.push({ k: 'new', t: 0, r: -1, c: col, v: h.v, s: h.s, kd: h.k });
  while (q.length && budget > 0) {
    const t = cur = q.shift(); let alive = true;
    while (alive && budget-- > 0) {
      t.r++; t.c = t.next;
      if (t.r >= ROWS) {
        if (!t.bounced) { t.bounced = true; t.r = -1; ev.push({ k: 'bounce', t: t.id, c: t.c }); continue; }
        const c = beastSpec(f.id).tr === 'slip' ? (t.c + 1) % COLS : t.c;
        if (c !== t.c) ev.push({ k: 'slip', t: t.id, c });
        hit(t, c, t.v);
        if (t.fire) { f.burn += t.fire; ev.push({ k: 'burn', burn: f.burn, c }); }
        if (t.bomb) [c - 1, c + 1].forEach(k => { if (k >= 0 && k < COLS) hit(t, k, Math.floor(t.v * t.bomb)); });
        if (t.gold && f.coins < 4) { f.coins++; x.coin(1); }
        ev.push({ k: 'gone', t: t.id });
        break;
      }
      // magnets reach one cell to each side
      let cell = t.r * COLS + t.c; const mag = k => S.board[k] && S.board[k].id === 'magnet' && !f.jam.includes(k);
      if (!mag(cell)) {
        if (t.c > 0 && mag(cell - 1)) { ev.push({ k: 'mv', t: t.id, r: t.r, c: t.c }); t.c--; }
        else if (t.c < COLS - 1 && mag(cell + 1)) { ev.push({ k: 'mv', t: t.id, r: t.r, c: t.c }); t.c++; }
      }
      cell = t.r * COLS + t.c; t.next = t.c;
      ev.push({ k: 'mv', t: t.id, r: t.r, c: t.c });
      const p = S.board[cell];
      if (!p || f.jam.includes(cell)) continue;
      x.cell = cell; ev.push({ k: 'trig', cell });
      const out = PARTS[p.id].act(x, t, p.l) || {};
      if (out.stop) { alive = false; ev.push({ k: 'gone', t: t.id, held: 1 }); }
      if (out.top) { t.r = -1; ev.push({ k: 'top', t: t.id, c: t.c }); }
      if (out.dc) { const c2 = t.c + out.dc; if (c2 >= 0 && c2 < COLS) t.next = c2; }
    }
    if (t.ret) { h.used = false; ev.push({ k: 'ret', i }); }
  }
  f.drops++;
  if (f.hp <= 0) f.over = 'won';
  return ev;
}
// What would happen? Runs the drop on a copy.
function preview(S, i, col) {
  const C = Object.assign({}, S, { f: JSON.parse(JSON.stringify(S.f)), stats: Object.assign({}, S.stats) });
  const ev = drop(C, i, col);
  return { ev, S: C };
}
function endTurn(S) {
  const f = S.f, b = beastSpec(f.id), out = { dmg: 0, burn: 0, heal: 0, steal: 0, cols: f.thr.slice() };
  let d = f.thr.reduce((a, c) => a + c, 0);
  if (d) d = Math.max(0, d - has(S, 'tinhat') * 2);
  out.dmg = d; S.hp -= d;
  if (d && b.tr === 'thief') { out.steal = Math.min(S.coins, 4); S.coins -= out.steal; }
  if (!d && has(S, 'showoff')) { f.hp -= 6; out.show = 6; }
  if (f.burn) { out.burn = f.burn; f.hp -= f.burn; if (!has(S, 'coal')) f.burn--; }
  if (S.hp <= 0) {
    if (has(S, 'wind') && !S.windUsed) { S.hp = 12; S.windUsed = true; out.wind = 1; }
    else if (f.hp > 0) { S.hp = 0; f.over = 'lost'; S.at = { k: 'over', won: false }; return out; }
    else S.hp = 1;
  }
  if (f.hp <= 0) { f.over = 'won'; return out; }
  if (b.tr === 'regrow') { out.heal = Math.min(f.max - f.hp, Math.round(f.max * .05)); f.hp += out.heal; }
  nextTurn(S);
  return out;
}

/* ---------- rewards, shop, rest ---------- */
function rollParts(S, n) {
  const w = { 1: 60, 2: 32 + S.biome * 4, 3: 8 + S.biome * 4 }, out = [], left = S.pool.slice();
  const own = S.board.concat(S.bench).filter(Boolean).map(p => p.id);
  while (out.length < n && left.length) {
    const ws = left.map(id => w[PARTS[id].r] * (own.includes(id) ? 1.6 : 1) / S.pool.filter(q => PARTS[q].r === PARTS[id].r).length);
    let r = rnd(S) * ws.reduce((a, b) => a + b, 0), k = 0;
    while (k < ws.length - 1 && (r -= ws[k]) > 0) k++;
    out.push({ id: left.splice(k, 1)[0], l: rnd(S) < .06 + S.biome * .14 ? 2 : 1 });
  }
  return out;
}
const rollCharms = (S, n) => sample(S, Object.keys(CHARMS).filter(c => !S.charms.includes(c)), n);
function rollDie(S) {
  const r = rnd(S), k = r < .45 ? 'plain' : pick(S, ['ember', 'lead', 'rubber', 'lucky', 'gold']);
  return { k, s: k === 'plain' ? pick(S, [8, 10, 12, 20]) : pick(S, [6, 6, 8, 10]) };
}
function winFight(S) {
  const f = S.f, g = f.kind === 'guardian', n = f.kind === 'nasty';
  S.stats.beasts++; if (g) S.stats.guards++;
  const coins = (g ? 25 : n ? 18 : 11) + int(S, 5) + has(S, 'purse') * 6;
  S.coins += coins;
  let healed = has(S, 'sandwich') * 4 + (g ? Math.round(S.max * (S.rank >= 7 ? .3 : .5)) : 0);
  healed = Math.min(healed, S.max - S.hp); S.hp += healed;
  S.at = { k: 'reward', guard: g, coins, healed, parts: rollParts(S, 3 + has(S, 'prints')), charms: g ? rollCharms(S, 3) : n ? rollCharms(S, 2) : null, dice: g && S.dice.length < 7 ? [rollDie(S), rollDie(S), rollDie(S)] : null };
  S.f = null;
}
function gainCharm(S, id) { S.charms.push(id); if (id === 'boots') { S.max += 12; S.hp += 12; } }
function take(S, what, i) {
  const a = S.at, v = a[what][i];
  if (what === 'parts') S.bench.push(v);
  if (what === 'charms') gainCharm(S, v);
  if (what === 'dice') S.dice.push(v);
  a[what] = null;
}
function skipPart(S) { S.at.parts = null; S.coins += 6; }
// Leaving a reward: the last guardian ends the descent (or lets you carry on).
function leaveReward(S) {
  if (S.at.guard && S.biome === biomes(S) - 1) return S.at = { k: 'over', won: true };
  advance(S);
}
function keepGoing(S) { S.endless = true; S.step = steps(S) - 1; advance(S); }
const price = (S, n) => Math.max(1, Math.round(n * (has(S, 'coupon') ? .75 : 1) * (S.rank >= 5 ? 1.25 : 1)));
function openShop(S) {
  const it = [];
  rollParts(S, 4).forEach(p => it.push({ t: 'part', x: p, p: [0, 14, 22, 34][PARTS[p.id].r] * (p.l > 1 ? 1.8 : 1) }));
  rollCharms(S, 2).forEach(c => it.push({ t: 'charm', x: c, p: 38 }));
  if (S.dice.length < 7) it.push({ t: 'die', x: rollDie(S), p: 45 });
  it.push({ t: 'tea', x: Math.round(S.max * .25), p: 14 });
  S.at = { k: 'shop', items: it, re: 5 };
}
function buy(S, i) {
  const o = S.at.items[i], p = price(S, o.p);
  if (o.sold || S.coins < p) return false;
  S.coins -= p; o.sold = true;
  if (o.t === 'part') S.bench.push(o.x);
  if (o.t === 'charm') gainCharm(S, o.x);
  if (o.t === 'die') S.dice.push(o.x);
  if (o.t === 'tea') S.hp = Math.min(S.max, S.hp + o.x);
  return true;
}
function restock(S) {
  const p = price(S, S.at.re); if (S.coins < p) return false;
  const re = S.at.re + 4; S.coins -= p; openShop(S); S.at.re = re; return true;
}
const napHeal = S => Math.min(S.max - S.hp, Math.round(S.max * (S.rank >= 2 ? .3 : .4)));
function rest(S, what, i) {
  if (what === 'nap') S.hp += napHeal(S);
  if (what === 'part') { const p = S.board.concat(S.bench).filter(Boolean)[i]; p.l = Math.min(3, p.l + 1); }
  if (what === 'die') { const d = S.dice[i]; d.s = SIZES[Math.min(SIZES.length - 1, SIZES.indexOf(d.s) + 1)]; }
  S.at = { k: 'rest', done: true };
}
const scrapValue = p => 3 * PARTS[p.id].r * p.l;
// from/to: {b:boardIndex} or {n:benchIndex}
const slot = (S, a) => a.b !== undefined ? S.board[a.b] : S.bench[a.n];
function put(S, a, p) { if (a.b !== undefined) S.board[a.b] = p; else if (p) S.bench[a.n] = p; else S.bench.splice(a.n, 1); }
const canFuse = (p, q) => !!p && !!q && p !== q && p.id === q.id && p.l === q.l && p.l < 3;
function move(S, from, to) {
  const p = slot(S, from), q = to.b !== undefined ? S.board[to.b] : (to.n !== undefined ? S.bench[to.n] : null);
  if (!p || p === q) return '';
  if (canFuse(p, q)) { q.l++; put(S, from, null); return 'fuse'; }
  if (to.end) { put(S, from, null); S.bench.push(p); return 'move'; }
  if (to.b !== undefined) S.board[to.b] = p; else S.bench[to.n] = p;
  put(S, from, q);
  return 'move';
}
function scrap(S, a) { const p = slot(S, a); S.coins += scrapValue(p); put(S, a, null); }

/* ---------- things that happen in the dark ---------- */
const upPart = S => { const a = S.board.concat(S.bench).filter(p => p && p.l < 3); if (!a.length) return null; const p = pick(S, a); p.l++; return p; };
const hurt = (S, n) => { S.hp = Math.max(1, S.hp - n); };
const EVENTS = [
  { id: 'vend', n: 'A vending machine', d: 'It is miles underground and still plugged in. Something rattles behind the glass.', o: [
    { l: 'Put in 10 coins', can: S => S.coins >= 10, f: S => { S.coins -= 10; const p = rollParts(S, 1)[0]; p.l = 2; S.bench.push(p); return `Clunk. A level 2 ${PARTS[p.id].n.toLowerCase()} drops out.`; } },
    { l: 'Kick it', f: S => { if (rnd(S) < .5) { S.coins += 18; return 'It coughs up 18 coins. Nobody saw.'; } hurt(S, 6); return 'Your foot was the weaker party. Lose 6 health.'; } }] },
  { id: 'soup', n: 'Unattended soup', d: 'A pot, a low fire, a wooden spoon. No cook.', o: [
    { l: 'Eat the soup', f: S => { const h = Math.min(14, S.max - S.hp); S.hp += h; return `Leek and something. Heal ${h}.`; } },
    { l: 'Take the pot', f: S => { S.bench.push({ id: 'kettle', l: 1 }); return 'It pours nicely. You get a kettle.'; } }] },
  { id: 'mole', n: 'The mole surveyor', d: '“Your contraption is not to code,” says a mole with a clipboard. “I could fix that.”', o: [
    { l: 'Let the mole at it (lose 7 health)', f: S => { hurt(S, 7); const a = upPart(S), b = upPart(S); return 'Lots of hammering, some of it on you. ' + ([a, b].filter(Boolean).map(p => PARTS[p.id].n).join(' and ') || 'Nothing') + ' improved.'; } },
    { l: 'Show a permit', f: S => { const p = upPart(S); return p ? `The mole tightens one screw. ${PARTS[p.id].n} goes up a level.` : 'The mole can find nothing to improve.'; } }] },
  { id: 'dice', n: 'A dice whittler', d: 'An old man sits on a pile of shavings. “Bigger is better,” he says, not looking up.', o: [
    { l: 'Hand over your smallest die', f: S => { const d = S.dice.slice().sort((a, b) => a.s - b.s)[0]; d.s = SIZES[Math.min(5, SIZES.indexOf(d.s) + 2)]; return `He somehow whittles it larger. It now has ${d.s} sides.`; } },
    { l: 'Ask for something special', can: S => S.dice.some(d => d.k === 'plain'), f: S => { const d = pick(S, S.dice.filter(d => d.k === 'plain')); d.k = pick(S, ['ember', 'lead', 'rubber', 'lucky', 'gold']); return `He mutters at your ${d.s}-sided die. It is now ${KINDS[d.k].n.toLowerCase()}.`; } }] },
  { id: 'bucket', n: 'A bucket on a rope', d: 'It goes up into the dark. Someone has written PULL on it.', o: [
    { l: 'Pull', f: S => { const c = rollCharms(S, 1)[0]; if (rnd(S) < .6 && c) { gainCharm(S, c); return `A ${CHARMS[c].n.toLowerCase()} lands in your lap.`; } hurt(S, 9); return 'It was full of rocks. Lose 9 health.'; } },
    { l: 'Take the bucket', f: S => { S.coins += 10; return 'Good bucket. Someone will pay 10 coins for it. Someone does.'; } }] },
  { id: 'hens', n: 'Loose hens', d: 'Three hens stand in the tunnel, looking like they know something.', o: [
    { l: 'Hire a hen', f: S => { S.bench.push({ id: 'hen', l: 1 }); return 'She hops into the contraption and settles in.'; } },
    { l: 'Collect the eggs', f: S => { S.max += 4; S.hp += 4; return 'Hearty. Max health goes up by 4.'; } }] },
  { id: 'swap', n: 'The swap shelf', d: 'TAKE ONE, LEAVE ONE, says the sign. The good shelf is slightly out of reach.', o: [
    { l: 'Swap a random part for two', can: S => S.board.some(Boolean), f: S => { const i = pick(S, S.board.map((p, k) => p ? k : -1).filter(k => k >= 0)), old = S.board[i], n = rollParts(S, 2); S.board[i] = null; S.bench.push(...n); return `You leave the ${PARTS[old.id].n.toLowerCase()} and take the ${n.map(p => PARTS[p.id].n.toLowerCase()).join(' and the ')}.`; } },
    { l: 'Dust the shelf', f: S => { S.coins += 7; return 'Behind it: 7 coins and a sense of a job done.'; } }] },
  { id: 'mirror', n: 'Your reflection', d: 'A still black pool. The you in it is holding a slightly better contraption.', o: [
    { l: 'Reach in', f: S => { hurt(S, 8); const a = S.board.filter(p => p); const p = pick(S, a.length ? a : [{ id: 'bell', l: 1 }]); S.bench.push({ id: p.id, l: p.l }); return `Freezing. Lose 8 health, and come up with a second ${PARTS[p.id].n.toLowerCase()}.`; } },
    { l: 'Wave politely', f: S => { const h = Math.min(8, S.max - S.hp); S.hp += h; return `It waves back. You feel better. Heal ${h}.`; } }] },
];
function choose(S, i) { const e = EVENTS.find(x => x.id === S.at.id); S.at.done = e.o[i].f(S); return S.at.done; }

const API = { COLS, ROWS, SIZES, PARTS, CHARMS, KINDS, TRAITS, BEASTS, GUARDS, BIOMES, TINKERS, RANKS, EVENTS, BASE_POOL, UNLOCKS, TUNE,
  newRun, biomes, steps, has, choosePath, advance, beastSpec, startFight, shake, drop, preview, endTurn, winFight, take, skipPart, leaveReward, keepGoing, openShop, buy, price, restock, rest, napHeal, move, canFuse, slot, scrap, scrapValue, choose, hash };
if (typeof module !== 'undefined') module.exports = API; else root.G = API;
})(this);
