// Bad Company: the rules and the writing. No drawing in here, so tools/sim.mjs can test it.
// A job is six decisions. Every percentage shown to the player is the real chance.
// Crew can only be killed by an option marked as dangerous (dead > 0).

export const SKILLS = { guns: 'Shooting', ride: 'Riding', boom: 'Dynamite', safe: 'Safes', talk: 'Talking', sneak: 'Sneaking' };

export const FOLK = [
  { id: 'ada', n: 'Ada', role: 'Gun hand', bio: 'Won her pistols in a card game and the card game with her pistols.', sk: { guns: 5, ride: 4, boom: 1, safe: 1, talk: 2, sneak: 3 },
    look: { skin: '#8a5a3c', hat: ['wide', '#2a1c18', '#c23a22'], scarf: '#c23a22', coat: '#33262a', vest: '#6a2a22', hair: '#17100e', braid: 1, bg: '#a8482a', horse: '#3a2018' } },
  { id: 'boone', n: 'Boone', role: 'Dynamite', bio: 'Has nine fingers and a story about it that keeps changing.', sk: { guns: 3, ride: 2, boom: 5, safe: 2, talk: 3, sneak: 1 },
    look: { skin: '#c98d66', hat: ['bowler', '#3a2f2a', '#17100e'], beard: '#7a3d1e', coat: '#5a4430', vest: '#2f4a48', hair: '#7a3d1e', bg: '#2f5552', horse: '#6b3a20' } },
  { id: 'lucia', n: 'Lucía', role: 'Safes', bio: 'Used to build safes for a bank in Santa Fe. Remembers all of them.', sk: { guns: 2, ride: 3, boom: 2, safe: 5, talk: 3, sneak: 4 },
    look: { skin: '#b07850', hat: ['flat', '#1d1a20', '#d8a23c'], scarf: '#d8a23c', coat: '#1f2a38', vest: '#d8c6a0', hair: '#120d0c', patch: 1, bg: '#8c5a26', horse: '#cdb596' } },
  { id: 'silas', n: 'Silas', role: 'Tracker', bio: 'Old cavalry scout. Hears trouble a mile off and mentions it.', sk: { guns: 3, ride: 4, boom: 1, safe: 2, talk: 2, sneak: 5 },
    look: { skin: '#5a3b2a', hat: ['cav', '#8a7048', '#c23a22'], beard: '#cfc6ba', coat: '#6d5638', vest: '#3a2620', hair: '#cfc6ba', bg: '#50304a', horse: '#241612' } },
  { id: 'wick', n: 'Wick', role: 'Rider', bio: 'Nineteen, says twenty-five. Can ride anything and talk about it for hours.', sk: { guns: 1, ride: 5, boom: 2, safe: 1, talk: 4, sneak: 3 },
    look: { skin: '#dba47c', hat: ['wide', '#a98a5c', '#3a5a6a'], coat: '#3f5a62', vest: '#c9a45a', hair: '#c07a34', bg: '#7a3440', horse: '#8a5230' } },
];

/* ---------- random ---------- */
export function rnd(S) { S.rng = (S.rng + 0x6D2B79F5) | 0; let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const int = (S, n) => Math.floor(rnd(S) * n), pick = (S, a) => a[int(S, a.length)];

/* ---------- the story ----------
   sk: skill used. b: base chance. tag: bold | quiet | safe (used by standing orders). dead: chance a FAILURE kills.
   {a} = whoever does it, {o} = another crew member, {b} = the boss's gang name.
   fx: loot (share of the payroll), lose (share of the haul dropped), cash, heat, hurt 'a'|'o', jail 'o', loy (everyone), loyA, set [flags] */
const E = [
  /* 1. getting on */
  { ph: 0, id: 'board', by: 'ride', say: 'There she is, boss. Right on time. How do we get aboard?', shot: 'lead', o: [
    { l: 'Ride up and jump', h: 'Fast and loud', sk: 'ride', b: 72, tag: 'bold', dead: .12, cue: 'jump', ok: ['{a} catches the ladder one-handed and waves the rest of you up like it’s a dance.', {}], no: ['{a} misses the ladder, bounces, and gets hauled aboard by the collar.', { hurt: 'a', set: ['rough'] }] },
    { l: 'Flag it down', h: 'Red lantern, straight face', sk: 'talk', b: 62, tag: 'quiet', cue: 'flag', ok: ['{a} waves a red lantern with real authority. The engineer slows down and apologizes for the smoke.', { set: ['quiet'] }], no: ['“Railroad inspector” {a} can’t name the railroad. You get on, but every guard on the train is awake.', { set: ['alert'] }] },
    { l: 'Drop a tree on the track', h: 'Slow, but nobody jumps', sk: 'sneak', b: 74, tag: 'safe', cue: 'tree', ok: ['The train grinds down to a crawl. You all step aboard like paying customers.', { set: ['quiet'] }], no: ['It was mostly a bush. The train goes straight through it, and now you’re chasing.', { set: ['rough'] }] }] },
  /* 2 and 3. trouble aboard */
  { ph: 1, id: 'pink', by: 'sneak', say: 'Boss, that red car’s got Pinkertons in it. Six, maybe eight. They haven’t seen us yet.', shot: 'red', o: [
    { l: 'Blow the coupling', h: 'Leave the red car behind', sk: 'boom', b: 66, tag: 'bold', dead: .1, cue: 'cut', ok: ['The coupling goes up like the Fourth of July. The red car rolls to a stop with eight very angry men inside.', { set: ['noPink'] }], no: ['Big noise, small hole. The coupling holds, and now the Pinkertons want a word.', { set: ['alert'], heat: 1 }] },
    { l: 'Shoot it out', h: 'Settle it now', sk: 'guns', b: 56, tag: 'bold', dead: .28, cue: 'gun', ok: ['{a} keeps them pinned till they run out of bullets and then out of opinions.', { set: ['noPink'], heat: 1 }], no: ['{a} takes one in the shoulder. The Pinkertons are still in there, and pleased with themselves.', { hurt: 'a', set: ['alert'], heat: 1 }] },
    { l: 'Jam their door', h: 'They’ll notice eventually', sk: 'sneak', b: 70, tag: 'quiet', cue: 'wedge', ok: ['{a} slides a crowbar through both handles. Somebody inside tries the door, politely.', { set: ['noPink'] }], no: ['The crowbar lands on the only tin bucket in Texas. {o} catches a round getting clear.', { hurt: 'o', set: ['alert'] }] }] },
  { ph: 1, id: 'preacher', by: 'talk', say: 'There’s a preacher in the second car with a shotgun in his hymnal. He says we shall not pass.', shot: 'window', o: [
    { l: 'Talk scripture', h: 'Somebody must know some', sk: 'talk', b: 62, tag: 'quiet', cue: 'inside', ok: ['{a} quotes Ezekiel, badly but with feeling. The preacher steps aside and blesses the horses.', { set: ['quiet'] }], no: ['{a} makes up a verse. The preacher knows. Buckshot follows.', { hurt: 'a' }] },
    { l: 'Go over the roof', h: 'Mind the wind', sk: 'ride', b: 74, tag: 'safe', dead: .1, cue: 'roof', ok: ['Up, over, and past. He is still guarding the door when you’re two cars along.', {}], no: ['{a} slips on the frost and hangs off the gutter for a quarter mile.', { hurt: 'a', set: ['rough'] }] },
    { l: 'Shoot the shotgun', h: 'Just the shotgun', sk: 'guns', b: 60, tag: 'bold', cue: 'gun', ok: ['{a} takes it clean out of his hands. Half the car applauds.', { loyA: 6 }], no: ['The hymnal stops the bullet, which he takes as a sign. The whole car is on his side now.', { set: ['alert'], heat: 1 }] }] },
  { ph: 1, id: 'poster', by: 'talk', say: 'A kid in the dining car just matched {o} to a wanted poster. Wants it signed.', shot: 'window', o: [
    { l: 'Sign it', h: 'Costs nothing but trouble', sk: 'talk', by: 'o', b: 84, tag: 'safe', cue: 'inside', ok: ['{o} signs it “Your friend.” The kid tells everyone in the car to keep their heads down, and they do.', { loy: 4, set: ['quiet'] }], no: ['{o} signs their real name. That’s going to be in a newspaper.', { heat: 1, loy: 2 }] },
    { l: 'Pass the hat while they’re looking', h: 'The whole car is watching', sk: 'guns', b: 66, tag: 'bold', cue: 'inside', ok: ['{a} works the aisle. Two watches, a cameo and $180. People are surprisingly good about it.', { cash: 180, heat: 1 }], no: ['A salesman from Dayton hits {a} with a sample case. It’s full of irons.', { hurt: 'a', heat: 1 }] },
    { l: 'Swap the poster', h: 'He won’t notice', sk: 'sneak', b: 68, tag: 'quiet', cue: 'inside', ok: ['The kid is now holding a poster of the Harlan Boys. Let the marshals chase them for a while.', { heat: -1 }], no: ['He notices. He has a very loud voice for his size.', { set: ['alert'] }] }] },
  { ph: 1, id: 'whistle', by: 'sneak', say: 'Hear that whistle? Long, short, long. The engineer’s calling the marshals.', shot: 'front', o: [
    { l: 'Take the engine', h: 'Over the coal and into the cab', sk: 'ride', b: 62, tag: 'bold', dead: .14, cue: 'cab', ok: ['{a} drops into the cab and asks nicely for the throttle. This is your train now.', { set: ['slow'] }], no: ['The fireman has a shovel and knows how to use it. {a} comes back over the coal much faster.', { hurt: 'a', heat: 1 }] },
    { l: 'Shoot the whistle off', h: 'Small target, big train', sk: 'guns', b: 58, tag: 'bold', cue: 'gun', ok: ['One shot. The whistle goes off into the desert, still whistling.', { loyA: 5 }], no: ['Wrong pipe. Steam everywhere, and the whistle carries on.', { heat: 1, set: ['alert'] }] },
    { l: 'Let him whistle', h: 'Certain. More law on you', sure: 1, tag: 'safe', cue: 'roof', ok: ['You work faster. Somewhere out there, a marshal puts down his coffee.', { heat: 1 }] }] },
  { ph: 1, id: 'dog', by: 'ride', say: 'Express car’s got a dog. Not a big dog. But he means it.', shot: 'safe', o: [
    { l: 'Give him your lunch', h: 'It was a good lunch', sk: 'talk', b: 76, tag: 'safe', cue: 'inside', ok: ['The dog takes the sandwich and then a nap on {a}’s boots.', { loy: 3, set: ['quiet'] }], no: ['He takes the sandwich, then the hand that held it.', { hurt: 'a' }] },
    { l: 'Go in through the roof', h: 'He can’t climb', sk: 'sneak', b: 68, tag: 'quiet', cue: 'roof', ok: ['{a} comes down through the hatch behind him and shuts the inner door. He looks betrayed.', {}], no: ['The hatch is directly above the dog.', { hurt: 'a', set: ['alert'] }] },
    { l: 'One loud bang', h: 'A very small stick', sk: 'boom', b: 72, tag: 'bold', cue: 'dud', ok: ['The dog leaves. So does a guard you hadn’t noticed.', { set: ['noPink'] }], no: ['The dog likes it. He wants another one. So does everybody with a gun.', { set: ['alert'] }] }] },
  { ph: 1, id: 'debt', by: 'talk', say: 'Brakeman’s got {o} by the lapel. Says it’s about eighty dollars and a mule, in Abilene.', shot: 'window', o: [
    { l: 'Pay the man', h: 'Certain. $80', sure: 1, tag: 'safe', cue: 'inside', ok: ['He counts it twice and unlocks the next door for you. {o} says it was never his mule.', { cash: -80, loy: 5, set: ['quiet'] }] },
    { l: 'Argue about the mule', h: 'It was not a good mule', sk: 'talk', b: 62, tag: 'quiet', cue: 'inside', ok: ['By the end of it the brakeman owes {o} twelve dollars.', { cash: 12, loy: 3 }], no: ['It was a good mule. He pulls the alarm cord.', { set: ['alert'] }] },
    { l: 'Hang him off the platform', h: 'By the ankles. Briefly', sk: 'guns', b: 72, tag: 'bold', cue: 'inside', ok: ['He forgives the debt, the interest, and the mule.', { set: ['noPink'] }], no: ['He takes {a}’s hat and a tooth with him on the way over.', { hurt: 'a', heat: 1 }] }] },
  /* 4. the money */
  { ph: 2, id: 'safe', by: 'safe', say: 'It’s a Harmon and Vane. Three tumblers, door like a church. I’d like some quiet, please.', shot: 'safe', o: [
    { l: 'Crack it', h: 'All of the money', sk: 'safe', b: 62, tag: 'quiet', cue: 'crack', ok: ['Click. Click. Click. {a} opens it like a cupboard. It’s all there.', { loot: 1 }], no: ['The third tumbler jams. {a} gets the cash drawer open and nothing else.', { loot: .3 }] },
    { l: 'Blow it open', h: 'Most of the money', sk: 'boom', b: 74, tag: 'bold', dead: .1, cue: 'blow', ok: ['When the smoke clears there’s no door, no roof, and a lot of money, some of it on fire.', { loot: .72, heat: 1 }], no: ['The safe is fine. The wall isn’t, and neither is {a}.', { loot: .25, hurt: 'a', heat: 1 }] },
    { l: 'Just take the mail sacks', h: 'Some of the money, no fuss', sk: 'sneak', b: 95, tag: 'safe', cue: 'grab', ok: ['Four sacks. Mostly cash, and one very moving letter to a man named Earl.', { loot: .42 }], no: ['Four sacks. Three of them are seed catalogs.', { loot: .15 }] }] },
  { ph: 2, id: 'guard', by: 'safe', say: 'The guard’s chained himself to the safe and swallowed the key. I want to be mad, but I respect it.', shot: 'safe', o: [
    { l: 'Offer him a cut', h: 'He knows the combination', sk: 'talk', b: 64, tag: 'quiet', cue: 'crack', ok: ['Turns out he hasn’t been paid since March. He opens it himself and asks if you’re hiring.', { loot: .88 }], no: ['He’s a man of principle. You find one loose cash box while he lectures you.', { loot: .25 }] },
    { l: 'Work around him', h: 'All of it, very awkwardly', sk: 'safe', b: 60, tag: 'quiet', cue: 'crack', ok: ['{a} cracks it one-handed while he complains. All of it. Every dollar.', { loot: 1 }], no: ['He keeps humming. {a} loses count, twice, and runs out of time.', { loot: .3 }] },
    { l: 'Cut the wall out behind it', h: 'Dynamite, near a man', sk: 'boom', b: 68, tag: 'bold', dead: .1, cue: 'blow', ok: ['The back comes off neat as a biscuit tin. The guard faints, which helps.', { loot: .8, heat: 1 }], no: ['The guard ducks. {a} doesn’t. Most of the money goes out the hole.', { loot: .28, hurt: 'a', heat: 1 }] }] },
  /* 5. it goes wrong */
  { ph: 3, id: 'posse', by: 'sneak', say: 'Dust behind us. That’s marshals, boss. Good horses, and they’re gaining.', shot: 'rear', enter: 'posse', o: [
    { l: 'Hold them off', h: 'Rifles, from the roof', sk: 'guns', b: 58, tag: 'bold', dead: .25, cue: 'posseGun', ok: ['{a} shoots three hats off three marshals. They drop back to discuss it.', { heat: 1 }], no: ['There are more of them than bullets. {a} goes down hard, and they keep coming.', { hurt: 'a', set: ['posse'] }] },
    { l: 'Roll a stick off the back', h: 'Loud, and hard on the track', sk: 'boom', b: 68, tag: 'bold', cue: 'stick', ok: ['The road behind you is now a hole. The marshals look at it, then at each other.', {}], no: ['Short fuse. It goes off under your own last car. The marshals enjoy that.', { hurt: 'a', set: ['posse'] }] },
    { l: 'Cut some of the money loose', h: 'Certain. Costs a quarter of the haul', sure: 1, tag: 'safe', cue: 'bills', ok: ['It’s snowing twenty-dollar bills. Marshals are only human.', { lose: .25 }] }] },
  { ph: 3, id: 'pinned', by: 'guns', min: 2, say: '{o} is pinned down two cars back, out of bullets. What do we do, boss?', shot: 'red', enter: 'pinned', o: [
    { l: 'Go back for {o}', h: 'Straight through the middle', sk: 'guns', b: 62, tag: 'bold', dead: .25, not: 'o', cue: 'rescue', ok: ['{a} kicks the door in and walks {o} out under one arm. Nobody in this gang forgets that.', { loy: 10 }], no: ['{a} gets {o} out and takes a bullet doing it. They come back leaning on each other.', { hurt: 'a', loy: 8 }] },
    { l: 'Throw down a rope', h: 'From the roof, at speed', sk: 'ride', b: 64, tag: 'quiet', not: 'o', cue: 'rescue', ok: ['Up {o} comes, like a very angry fish.', { loy: 7 }], no: ['The rope holds. {o}’s grip doesn’t, for a second. Bruised, and not grateful.', { hurt: 'o', loy: 3 }] },
    { l: 'Leave {o}', h: 'Certain. {o} goes to jail', sure: 1, tag: 'cold', cue: 'leave', ok: ['You don’t look back. The others do.', { jail: 'o', loy: -18 }] }] },
  { ph: 3, id: 'second', by: 'safe', say: 'There’s a second strongbox under the floor, and it’s heavy. But the tunnel’s close.', shot: 'safe', o: [
    { l: 'Open it', h: 'Half again as much', sk: 'safe', b: 52, tag: 'bold', cue: 'crack', ok: ['Railroad bonds, a gold watch, and somebody’s teeth. {a} takes two of the three.', { loot: .5 }], no: ['It’s a decoy, with a spring gun in it. {a} should have known, and says so.', { hurt: 'a' }] },
    { l: 'Blow the floor out', h: 'Quicker than asking', sk: 'boom', b: 62, tag: 'bold', dead: .16, cue: 'blow', ok: ['The box drops onto the track and bursts. {o} scoops up what the wind doesn’t want.', { loot: .34, heat: 1 }], no: ['The floor goes. So, very nearly, does {a}.', { hurt: 'a', lose: .1 }] },
    { l: 'We have enough', h: 'Certain. Nobody gets hurt', sure: 1, tag: 'safe', cue: 'grab', ok: ['Nobody argues, though {a} looks at the floor for quite a while.', {}] }] },
  /* 6. getting away */
  { ph: 4, id: 'tunnel', by: 'ride', say: 'Tunnel coming up, boss, and it’s a low one. How do we leave?', shot: 'rear', enter: 'tunnel', o: [
    { l: 'Jump to the horses', h: 'Now would be good', sk: 'ride', b: 76, tag: 'bold', dead: .14, cue: 'exitJump', ok: ['Every one of you lands in a saddle, and most of you in your own.', {}], no: ['{a} lands beside the horse instead of on it. Some of the money keeps going to Laredo.', { hurt: 'a', lose: .25 }] },
    { l: 'Uncouple and coast', h: 'Let the engine go on alone', sk: 'boom', b: 70, tag: 'quiet', cue: 'exitCut', ok: ['The engine steams off into the dark without you. You roll to a stop, step down, and ride away.', { heat: -1 }], no: ['It rolls to a stop next to a signal hut with a telegraph and a very alert clerk.', { heat: 1, lose: .15 }] },
    { l: 'Dress as passengers', h: 'Walk off with the crowd', sk: 'talk', b: 68, tag: 'safe', cue: 'exitBrake', ok: ['You are the calmest passengers on the platform. A marshal carries your bag. It’s the money.', { heat: -1 }], no: ['“Aunts, travelling together” raises questions. You leave a bag behind, running.', { lose: .35, heat: 1 }] }] },
];
export const EVENTS = E;

/* What the flags do to later odds. */
const MODS = {
  quiet: [8, 'Nobody’s noticed you'], alert: [-9, 'Guards are awake'], rough: [-5, 'Bad start'], noPink: [6, 'Pinkertons dealt with'], slow: [9, 'You have the engine'], posse: [-10, 'Marshals on your tail'],
};
export const ORDERS = {
  quiet: { n: 'Keep it quiet', d: 'Slip past trouble if there’s a way.' },
  bold: { n: 'Hit them hard', d: 'Guns and dynamite. More risk, more money.' },
  safe: { n: 'Everyone comes home', d: 'Take the sure thing, even for less.' },
};
export const ROUTES = {
  gulch: { n: 'Ride up from the gulch', d: 'Fast. Better odds riding and jumping.', sk: 'ride', add: 8, first: 0 },
  lantern: { n: 'Stop it at the water tower', d: 'Red lantern, borrowed uniform. Better odds talking.', sk: 'talk', add: 8, first: 1 },
  cut: { n: 'Block the cutting at night', d: 'Slow and quiet. Better odds sneaking.', sk: 'sneak', add: 8, first: 2 },
};
export const GEAR = {
  dyna: { n: 'Crate of dynamite', d: 'Dynamite +10', p: 120, sk: 'boom', add: 10 },
  steth: { n: 'Doctor’s stethoscope', d: 'Safes +10', p: 140, sk: 'safe', add: 10 },
  ammo: { n: 'New repeaters', d: 'Shooting +10', p: 160, sk: 'guns', add: 10 },
  suits: { n: 'Sunday suits', d: 'Talking +10', p: 90, sk: 'talk', add: 10 },
  kit: { n: 'Doctor’s bag', d: 'The first wound doesn’t count', p: 110 },
};

/* ---------- the gang between jobs ---------- */
export function newGang(seed) {
  const S = { v: 1, rng: seed | 0, cash: 320, heat: 1, done: 0, crew: FOLK.map(f => ({ id: f.id, st: 'ok', wait: 0, loy: 60, jobs: 0 })), extra: {}, dead: [], news: [], out: [], jobs: [], hire: null, run: null, nid: 1, total: 0 };
  S.jobs = [makeJob(S), makeJob(S)]; S.jobs[0].name = 'The 6:15 to Laredo'; S.jobs[0].tod = 'dusk';
  return S;
}
export const person = (S, id) => FOLK.find(f => f.id === id) || S.extra[id];
export const member = (S, id) => S.crew.find(c => c.id === id);
const TRAINS = ['The Night Mail', 'The Abilene Flyer', 'The Sonora Special', 'Number 9, the Payroll', 'The Copperhead Express', 'The Old Reliable', 'The Governor’s Train', 'The Santa Fe Limited', 'The Widowmaker', 'The Sunday Local'];
const CARGO = ['Railroad payroll', 'Mine wages', 'Bank deposits', 'Army pay', 'Cattle money', 'Land office cash'];
export function makeJob(S) {
  const tier = Math.min(5, Math.floor(S.done / 3) + (rnd(S) < .3 ? 1 : 0)), used = S.jobs.map(j => j.name);
  return { id: S.nid++, name: pick(S, TRAINS.filter(t => !used.includes(t))), cargo: pick(S, CARGO), pay: Math.round([1300, 2100, 3200, 4800, 7000, 10000][tier] * (.85 + rnd(S) * .35) / 50) * 50, diff: tier, tod: pick(S, ['dusk', 'dawn', 'night']) };
}
const FIRST = ['Hattie', 'Moses', 'Cass', 'Dutch', 'Opal', 'Ezra', 'Pearl', 'Rafe', 'Juniper', 'Amos', 'Delia', 'Tomás', 'Birdie', 'Clem', 'Inez', 'Hoyt'];
const BIOS = ['Left the last gang on good terms. Won’t say which gang.', 'Was a dentist until recently.', 'Rode in on a very expensive horse and won’t discuss it.', 'Says very little. Eats a lot.', 'Used to guard trains, and thinks this is more honest.', 'Answers to three other names.'];
export function makeHire(S) {
  const id = 'x' + S.nid++, ks = Object.keys(SKILLS), main = pick(S, ks), two = pick(S, ks.filter(k => k !== main)), sk = {};
  ks.forEach(k => sk[k] = k === main ? 4 + (rnd(S) < .35 ? 1 : 0) : k === two ? 3 + int(S, 2) : 1 + int(S, 3));
  const taken = S.crew.map(c => person(S, c.id).n).concat(S.dead.map(d => d.n)), hat = pick(S, ['wide', 'bowler', 'flat', 'cav']);
  const hair = pick(S, ['#17100e', '#4a2a18', '#8a4a22', '#c9b28a', '#8d867c']);
  S.extra[id] = { id, n: pick(S, FIRST.filter(n => !taken.includes(n))) || 'Stranger', role: { guns: 'Gun hand', ride: 'Rider', boom: 'Dynamite', safe: 'Safes', talk: 'Smooth talker', sneak: 'Tracker' }[main], bio: pick(S, BIOS), sk,
    look: { skin: pick(S, ['#5a3b2a', '#8a5a3c', '#b07850', '#c98d66', '#dba47c']), hat: [hat, pick(S, ['#2a1c18', '#6b5236', '#3a3a40', '#8a7048']), pick(S, ['#c23a22', '#d8a23c', '#3a5a6a', '#17100e'])], scarf: rnd(S) < .5 ? pick(S, ['#3a6a6a', '#8a2f4a', '#c9a45a', '#5a6a3a']) : null, beard: rnd(S) < .35 ? hair : null, braid: rnd(S) < .3 ? 1 : 0, coat: pick(S, ['#3a2f3a', '#4a5238', '#5a3a2a', '#2f3f52']), vest: pick(S, ['#7a4a2a', '#2f4a48', '#a08a5a']), hair, bg: pick(S, ['#6a4a2a', '#3a4a5a', '#7a3a2a', '#4a5a3a']), horse: pick(S, ['#3a2018', '#8a5230', '#cdb596', '#241612']) } };
  return { id, price: 180 + S.done * 15 };
}
export const mood = l => l >= 75 ? 'Loyal' : l >= 45 ? 'Steady' : l >= 25 ? 'Sour' : 'About to walk';

/* ---------- a job ---------- */
export function startRun(S, job, crew, mode, plan) {
  const R = { job, crew: crew.slice(), mode, plan: plan || null, ph: 0, haul: 0, cash: 0, heat: 0, flags: [], log: [], hurt: [], dead: [], jail: [], kit: !!(plan && plan.gear.includes('kit')), ev: null, rng: Math.floor(rnd(S) * 2 ** 31) };
  R.list = [E.find(e => e.id === 'board')];
  const ab = E.filter(e => e.ph === 1), a = pick(R, ab); let b = pick(R, ab.filter(e => e !== a));
  R.list = ['board', a.id, b.id, pick(R, E.filter(e => e.ph === 2)).id, pick(R, E.filter(e => e.ph === 3)).id, 'tunnel'];
  nextEvent(S, R);
  return R;
}
export const active = R => R.crew.filter(id => !R.dead.includes(id) && !R.jail.includes(id));
const best = (S, R, sk, not) => active(R).filter(id => id !== not).sort((x, y) => eff(S, R, y, sk) - eff(S, R, x, sk))[0];
const eff = (S, R, id, sk) => person(S, id).sk[sk] - (R.hurt.includes(id) ? 1.2 : 0);
function nextEvent(S, R) {
  R.ev = null;
  if (R.ph >= R.list.length || !active(R).length) return;
  let e = E.find(x => x.id === R.list[R.ph]);
  if (e.min && active(R).length < e.min) e = E.find(x => x.id === 'second');
  const by = best(S, R, e.by), others = active(R).filter(x => x !== by), o = others.length ? pick(R, others) : by;
  R.ev = { id: e.id, by, o, opts: e.o.map(q => option(S, R, e, q, o)) };
}
function option(S, R, e, q, o) {
  if (q.sure) return { who: q.jailed ? o : best(S, R, 'talk', e.id === 'pinned' ? o : null) || o, pct: 100, sure: 1, dead: 0, why: [] };
  const not = q.not === 'o' ? o : null, who = q.by === 'o' ? o : best(S, R, q.sk, not) || o, why = [];
  let p = q.b - 5 + (person(S, who).sk[q.sk] - 3) * 9 - R.job.diff * 4;
  if (R.hurt.includes(who)) { p -= 12; why.push('Wounded'); }
  if (e.ph > 0) for (const f of R.flags) { p += MODS[f][0]; why.push(MODS[f][1]); }
  if (R.plan) { p += 2; const r = ROUTES[R.plan.route]; if (r.sk === q.sk) p += r.add; for (const g of R.plan.gear) if (GEAR[g].sk === q.sk) p += GEAR[g].add; }
  return { who, pct: Math.max(8, Math.min(97, Math.round(p))), dead: q.dead ? q.dead * (R.hurt.includes(who) ? 1.7 : 1) : 0, why };
}
export const event = R => E.find(e => e.id === R.ev.id);
export const fill = (S, R, t, a) => t.replace(/\{a\}/g, a ? person(S, a).n : '').replace(/\{o\}/g, person(S, R.ev.o).n);
/* Which option the crew takes when you aren't there. */
export function autoPick(S, R) {
  const e = event(R), want = R.plan ? R.plan.order : 'quiet';
  if (R.plan && e.id === 'board') return ROUTES[R.plan.route].first;
  let bi = 0, bw = -1e9;
  R.ev.opts.forEach((o, i) => { const q = e.o[i]; let w = o.pct - o.dead * (want === 'safe' ? 160 : want === 'quiet' ? 90 : 25) + (q.tag === want ? 24 : 0) - (q.tag === 'cold' ? 90 : 0) - (o.sure && want !== 'safe' ? 34 : 0); if (q.ok[1].loot) w += q.ok[1].loot * (want === 'safe' ? 10 : 38); if (w > bw) { bw = w; bi = i; } });
  return bi;
}
export function resolve(S, R, i) {
  const e = event(R), q = e.o[i], op = R.ev.opts[i], ok = op.sure || rnd(R) * 100 < op.pct, a = op.who, o = R.ev.o;
  let text = fill(S, R, (ok ? q.ok : q.no)[0], a); const f = Object.assign({}, (ok ? q.ok : q.no)[1]), out = { ok, cue: q.cue, a, o, ev: e.id, chips: [], died: null, hurt: null, jail: null };
  if (!ok && op.dead && rnd(R) < op.dead) {
    R.dead.push(a); out.died = a; delete f.hurt; f.loy = (f.loy || 0) - 6;
    text = pick(R, DEATHS).replace(/\{a\}/g, person(S, a).n);
  }
  if (f.hurt) {
    let w = f.hurt === 'a' ? a : o;
    if (R.kit) { R.kit = false; text += ` The doctor’s bag earns its keep: ${person(S, w).n} is patched up before it matters.`; }
    else if (!R.hurt.includes(w)) { R.hurt.push(w); out.hurt = w; }
  }
  if (f.jail) { R.jail.push(o); out.jail = o; }
  if (f.loot) { const m = Math.round(R.job.pay * f.loot / 10) * 10; R.haul += m; out.chips.push(['+$' + m.toLocaleString('en-US'), 1]); }
  if (f.lose) { const m = Math.round(R.haul * f.lose / 10) * 10; R.haul -= m; if (m) out.chips.push(['−$' + m.toLocaleString('en-US'), 0]); }
  if (f.cash) { R.haul = Math.max(0, R.haul + f.cash); out.chips.push([(f.cash > 0 ? '+$' : '−$') + Math.abs(f.cash), f.cash > 0 ? 1 : 0]); }
  if (f.heat) { R.heat += f.heat; out.chips.push([f.heat > 0 ? 'More wanted' : 'Less wanted', f.heat > 0 ? 0 : 1]); }
  if (f.loy) R.crew.forEach(id => { const m = member(S, id); if (m && id !== out.died) m.loy = clamp(m.loy + f.loy); });
  if (f.loy >= 4) out.chips.push(['The crew liked that', 1]); if (f.loy <= -4) out.chips.push(['The crew didn’t like that', 0]);
  if (f.loyA) member(S, a).loy = clamp(member(S, a).loy + f.loyA);
  for (const s of f.set || []) { if (s === 'alert') R.flags = R.flags.filter(x => x !== 'quiet'); if (s === 'quiet') R.flags = R.flags.filter(x => x !== 'alert'); if (!R.flags.includes(s)) { R.flags.push(s); out.chips.push([MODS[s][1], MODS[s][0] > 0 ? 1 : 0]); } }
  if (out.hurt) out.chips.push([person(S, out.hurt).n + ' is wounded', 0]);
  if (out.jail) out.chips.push([person(S, out.jail).n + ' is caught', 0]);
  if (out.died) out.chips.push([person(S, out.died).n + ' is dead', 0]);
  out.text = text; R.log.push({ l: fill(S, R, q.l, a), t: text, ok });
  R.ph++; nextEvent(S, R);
  if (!R.ev && !active(R).length) { R.haul = 0; out.wiped = true; }
  return out;
}
const DEATHS = ['{a} goes over the side and under the wheels. There’s nothing to go back for. Nobody says anything for a long time.', 'It’s quick, at least. {a} looks surprised, then doesn’t look like anything. You take the hat home.', '{a} says “I’m all right,” and sits down, and isn’t.'];
const clamp = v => Math.max(0, Math.min(100, v));

/* ---------- afterwards ---------- */
export const SHARES = { big: { n: 'Pay them well', cut: .55, loy: 10 }, fair: { n: 'A fair split', cut: .35, loy: 2 }, small: { n: 'Keep most of it', cut: .12, loy: -12 } };
export function finish(S, R, share) {
  const sh = SHARES[share], keep = Math.round(R.haul * (1 - sh.cut)), news = [];
  S.cash += keep; S.total += R.haul; S.done++;
  S.crew.forEach(c => { if (c.st === 'hurt' && --c.wait <= 0) c.st = 'ok'; if (c.st === 'jail' && --c.wait <= 0) c.st = 'gone'; });
  for (const c of S.crew.filter(c => c.st === 'gone')) news.push(`${person(S, c.id).n} was sent to the federal prison at Leavenworth. That’s the last you’ll see of ${person(S, c.id).n}.`);
  S.crew = S.crew.filter(c => c.st !== 'gone');
  for (const id of R.crew) {
    const c = member(S, id); if (!c) continue;
    c.jobs++; c.loy = clamp(c.loy + (R.haul > 0 ? sh.loy : -3));
    if (R.dead.includes(id)) { S.dead.push({ id, n: person(S, id).n, job: R.job.name }); S.crew = S.crew.filter(x => x !== c); }
    else if (R.jail.includes(id)) { c.st = 'jail'; c.wait = 3; }
    else if (R.hurt.includes(id)) { c.st = 'hurt'; c.wait = 2; }
  }
  if (R.dead.length) S.crew.forEach(c => c.loy = clamp(c.loy - 4));
  S.heat = Math.max(0, Math.min(5, S.heat + R.heat - (S.done % 2 === 0 ? 1 : 0)));
  for (const c of S.crew.filter(c => c.loy < 20 && c.st === 'ok')) if (S.crew.length > 2) { const t = Math.round(S.cash * .15 / 10) * 10; S.cash -= t; news.push(`${person(S, c.id).n} rode off in the night with $${t}. The note just says “You know why.”`); S.crew = S.crew.filter(x => x !== c); break; }
  if (S.heat >= 5) { const f = Math.round(S.cash * .25 / 10) * 10; S.cash -= f; S.heat = 3; news.push(`Marshals raided the camp. You got everyone out, but $${f} stayed behind.`); }
  while (S.crew.filter(c => c.st === 'ok').length < 2) { const h = makeHire(S); S.crew.push({ id: h.id, st: 'ok', wait: 0, loy: 50, jobs: 0 }); news.push(`${person(S, h.id).n} heard you were short-handed and turned up with a horse.`); }
  S.jobs = S.jobs.filter(j => j.id !== R.job.id); while (S.jobs.length < 2) S.jobs.push(makeJob(S));
  if (!S.hire || rnd(S) < .5) S.hire = S.crew.length < 7 ? makeHire(S) : null;
  S.news = news; S.run = null;
  return keep;
}
export const bail = S => 350 + S.done * 40;
export const DOCTOR = 120, BRIBE = S => 200 + S.heat * 80;
export function runAll(S, R) { while (R.ev) resolve(S, R, autoPick(S, R)); return R; }
