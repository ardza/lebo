// The live train scene. The train stays near the origin and the land scrolls past it.
// job.js decides what happens; this file only acts it out.
import * as T from 'three';
import * as M from './models.js';
import { sfx } from './sound.js';
const { R, add, std, glow, col, ROOF, CARZ } = M, V = (x, y, z) => new T.Vector3(x, y, z);
const TOD = {
  dusk: { sky: ['#ffb455', '#ee6a35', '#8e3a4e', '#2c2148'], fog: '#d9713a', fd: .0088, sun: ['#ffa050', 6], fill: ['#ffb890', 1.9], hemi: ['#c77a78', '#6a3a28', 1.35], smoke: ['#5a3a34', '#8a5444', '#c97a4c'], dust: '#f0b080', env: ['#7a3a34', '#ffb060'] },
  dawn: { sky: ['#ffdca6', '#f2a27c', '#8ea9bd', '#456a96'], fog: '#dda988', fd: .0075, sun: ['#ffd3a0', 5.2], fill: ['#c3d2ea', 1.9], hemi: ['#b4c6de', '#8a5a40', 1.35], smoke: ['#6a6468', '#a59a98', '#e8d0c0'], dust: '#f2cfae', env: ['#7d8896', '#ffd8a8'] },
  night: { sky: ['#35487a', '#202e5c', '#121b40', '#080c22'], fog: '#1c294c', fd: .0085, sun: ['#a9c0ff', 3.0], fill: ['#7286c8', 1.2], hemi: ['#5468a8', '#2c2438', 1.25], smoke: ['#2c3352', '#46507a', '#5a6590'], dust: '#6a76a6', env: ['#26305a', '#b8caff'] },
};
const SHOTS = { // camera position, what it looks at, slow drift
  lead: [[-8.2, 3.3, 18.5], [-.7, -.2, -4], [.12, 0, -.1]], side: [[-9.5, 4, -2.5], [-1.3, 2.7, -16], [.05, .03, -.25]], front: [[-5.2, 2.2, 12.5], [-.2, 2.2, -2], [.05, .05, -.05]],
  low: [[-6.2, .75, 9], [-1.2, 2.2, -5], [0, .04, 0]], roof: [[-1.5, 7.4, 5], [-.1, 3.2, -13], [.05, 0, -.2]], red: [[-10.5, 5, -6.5], [-.4, 3.2, -15.5], [.08, 0, -.12]],
  safe: [[-9.5, 3.7, -4.6], [-.1, 2.5, -11.6], [.12, 0, -.1]], window: [[-9, 3.1, -19], [-.2, 2.6, -26.6], [.05, 0, -.16]], rear: [[-6.6, 6.3, 3], [-1.8, 1.2, -34], [-.05, .05, .1]],
  wide: [[-27, 8, 10], [0, 2, -12], [.2, 0, -.3]], ahead: [[-8.5, 5.2, -36], [-1, 2.6, 8], [0, .03, .15]], ride: [[-9, 2.7, 9], [-4.2, 1.7, -3], [-.05, 0, 0]],
};
const LANES = [[-3.7, 1.6], [-5.9, -5.2], [-3.6, -9.5], [-6.2, -13]];
const PERIOD = 160;

export class Stage {
  constructor(ren) { this.ren = ren; this.t = 0; this.scale = 1; this.lift = 0; this.liftTo = 0; this.timers = []; this.cam = new T.PerspectiveCamera(50, 1, .1, 1200); this.pos = V(0, 3, 20); this.look = V(0, 1, 0); this.shake = 0; this.actors = {}; this.v = 18; this.vTo = 18; }
  build() {
    const s = this.sc = new T.Scene(); M.seed(23);
    // land
    const L = 64, W = 96, g = new T.PlaneGeometry(1, 1, W, L), p = g.attributes.position, cc = [];
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2, x = Math.sign(u) * Math.pow(Math.abs(u), 2.1) * 260, z = -p.getY(i) * PERIOD, zz = z + PERIOD / 2;
      const y = (M.fbp(x * .05 + 9, zz * .05, 8) - .47) * 3.4 * M.ss(6.5, 20, Math.abs(x)) + (M.fbp(x * .0125, zz * .0125, 2, 3) - .3) * 17 * M.ss(35, 150, Math.abs(x)) - .02; p.setXYZ(i, x, y, z);
      const k = col('#b5693a').lerp(col('#8a4527'), M.fbp(x * .3, zz * .3, 48, 3)).lerp(col('#d99a5a'), M.ss(.5, .66, M.fbp(x * .1 + 3, zz * .1, 16))); cc.push(k.r, k.g, k.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cc, 3)); g.computeVertexNormals();
    const land = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), props = new T.Group();
    for (const q of [-1, 1]) add(props, M.BX(.12, .16, PERIOD), std('#8d9097', .9, .3), q * .92, .2, 0); add(props, M.BX(3.7, .12, PERIOD), std('#7d4a30'), 0, .0, 0);
    for (let i = 0; i < 145; i++) add(props, M.BX(2.8, .16, .42), std('#3c2517'), 0, .08, -PERIOD / 2 + i * PERIOD / 145, 0, R(-.03, .03)); M.quality(.55);
    for (let i = 0; i < 16; i++) { const q = M.rnd() < .55 ? -1 : 1; M.cactus(props, q * R(10, 60), -.2, R(-78, 78), R(.8, 2)); }
    for (let i = 0; i < 90; i++) { const q = M.rnd() < .5 ? -1 : 1; add(props, new T.IcosahedronGeometry(R(.08, .5), 0), std(['#7c7040', '#6f6a3c', '#8a4a2c', '#7d4028'][i % 4], 0, 1), q * R(7.6, 40), .02, R(-79, 79), R(0, 3), R(0, 3), 0, [1, R(.5, .9), 1]); }
    for (let i = 0; i < 4; i++) { const z = -60 + i * 40; add(props, M.C(.09, .12, 6.4, 6), std('#4a2c1a'), 5.2, 3.1, z); add(props, M.BX(1.7, .13, .13), std('#4a2c1a'), 5.2, 5.8, z); for (const q of [-.7, .7]) add(props, M.BX(.02, .02, 40), std('#2a1c18'), 5.2 + q, 5.75, z + 20); }
    const pb = M.bake(props); this.tiles = []; for (let i = 0; i < 4; i++) { const t = new T.Group(), m = new T.Mesh(g, land); m.receiveShadow = true; m.frustumCulled = false; t.add(m, pb.clone()); t.traverse(o => { o.castShadow = false; }); s.add(t); this.tiles.push(t); }
    this.mesas = [[-46, -150, 17, 40, 1.3, .8], [40, -190, 30, 46, 2.7, .86], [-115, -210, 36, 34, 4.1, .85], [88, -150, 20, 54, 5.2, .75], [-8, -300, 24, 62, 6.6, .7], [52, -95, 8, 30, 7.7, .6], [-74, 60, 12, 30, 8.8, .75], [70, 120, 24, 44, 9.9, .8], [-90, 190, 30, 42, 3.3, .85], [55, 250, 18, 52, 5.7, .7]].map(([x, z, w, h, k, t]) => { const m = M.mesa(w, h, k, t); m.position.set(x, -3, z); s.add(m); return m; });
    // train
    M.quality(.8); this.train = M.train(); s.add(this.train.root); this.train.root.position.y = .28;
    // tunnel in a rock wall
    const tn = this.tunnel = new T.Group(), sh = new T.Shape(); sh.moveTo(-24, -2); sh.lineTo(-22, 13); sh.lineTo(-13, 21); sh.lineTo(-4, 19); sh.lineTo(6, 23); sh.lineTo(17, 18); sh.lineTo(24, -2); const ho = new T.Path(); ho.moveTo(-1.95, 0); ho.lineTo(-1.95, 4.2); ho.absarc(0, 4.2, 1.95, Math.PI, 0, true); ho.lineTo(1.95, 0); ho.lineTo(-1.95, 0); sh.holes.push(ho);
    const wall = new T.ExtrudeGeometry(sh, { depth: 14, bevelEnabled: true, bevelSize: 1.2, bevelThickness: 2.5, bevelSegments: 2 }); add(tn, wall, std('#8f4a2e', 0, 1), 0, 0, 3); const hole = add(tn, new T.PlaneGeometry(6, 9), new T.MeshBasicMaterial({ color: '#080405', fog: false }), 0, 3.6, 2.2, 0, Math.PI, 0); hole.castShadow = false;
    for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; add(tn, M.BX(.7, .95, 1), std(i % 2 ? '#c08a60' : '#a87450', 0, .9), Math.cos(a) * 2.45, 4.2 + Math.sin(a) * 2.45, .3, 0, 0, a + Math.PI / 2); } for (const q of [-1, 1]) for (let i = 0; i < 5; i++) add(tn, M.BX(.95, .82, 1), std(i % 2 ? '#c08a60' : '#a87450', 0, .9), q * 2.45, .4 + i * .84, .3);
    for (const [x, w, h, k] of [[-34, 15, 32, 2.2], [33, 16, 36, 4.4], [2, 17, 34, 7.1]]) { const m = M.mesa(w, h, k, .85); m.position.set(x, -3, x === 2 ? 26 : 14); tn.add(m); } tn.visible = false; s.add(tn);
    // light
    this.sun = new T.DirectionalLight('#fff', 5); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); Object.assign(this.sun.shadow.camera, { left: -30, right: 30, top: 26, bottom: -26, near: 1, far: 150 }); this.sun.shadow.bias = -.0008; this.sun.shadow.normalBias = .05; this.fill = new T.DirectionalLight('#fff', 1); this.hemi = new T.HemisphereLight('#fff', '#000', 1); this.flash = new T.PointLight('#ff9a40', 0, 40, 1.6); s.add(this.sun, this.sun.target, this.fill, this.hemi, this.flash);
    this.smoke = new M.Particles(420, false); this.fire = new M.Particles(260, true); s.add(this.smoke.m, this.fire.m); this.posse = [];
  }
  palette(k) {
    if (this.tod === k) return; this.tod = k; const p = this.pal = TOD[k], dir = V(.1, k === 'night' ? .3 : .13, -1); this.rt && this.rt.dispose(); this.rt = M.sky(this.ren, dir, p.sky, k === 'night'); this.sc.background = this.rt.texture; this.sc.fog = new T.FogExp2(p.fog, p.fd);
    this.envs ||= {}; this.sc.environment = this.envs[k] ||= M.environment(this.ren, p.env[0], p.env[1], dir); this.sc.environmentIntensity = .7;
    this.sun.color.set(p.sun[0]); this.sun.intensity = p.sun[1]; this.sun.position.set(-13, 16, -58); this.sun.target.position.set(0, 0, -9); this.fill.color.set(p.fill[0]); this.fill.intensity = p.fill[1]; this.fill.position.set(-9, 6, 14); this.hemi.color.set(p.hemi[0]); this.hemi.groundColor.set(p.hemi[1]); this.hemi.intensity = p.hemi[2];
  }
  /* people: [{id, look}]. aboard: true when resuming in the middle of a job. */
  begin(job, people, aboard, noRed) {
    if (!this.sc) this.build(); this.palette(job.tod); this.timers = []; this.scale = 1; this.v = this.vTo = 18; this.root = 0; this.engZ = 0; this.engFree = false; this.tunnel.visible = false; this.tz = 400; this.hold = false; this.scroll = 0; this.shake = 0; this.posseOff();
    this.train.cars.forEach((c, i) => { c.visible = true; c.userData = { off: 0, v: 0, loose: false }; });
    for (const k in this.actors) { this.sc.remove(this.actors[k].f, this.actors[k].h); } this.actors = {}; M.quality(.5);
    people.forEach((p, i) => { const f = M.figure(p.look), h = M.horse(p.look.horse), [lx, lz] = LANES[i]; this.sc.add(f, h); this.actors[p.id] = { id: p.id, i, f, h, lane: [lx, lz], hx: lx, hz: aboard ? lz : lz - 42 - i * 4, htx: lx, htz: lz, mode: 'ride', ph: i * .37, pose: 'ride', car: 0, x: 0, z: 0, tx: 0, tz: 0, y: 0 }; if (aboard) this.place(this.actors[p.id]); }); if (aboard) this.park(true);
    if (noRed) this.loose(1, true); this.cut('lead');
  }
  place(a) { a.mode = 'roof'; const car = [0, 2, 2, 3][a.i]; a.car = car; a.x = a.tx = a.i % 2 ? .35 : -.35; a.z = a.tz = [-1.5, 2, -1.6, 0][a.i]; a.pose = 'crouch'; }
  wait(t) { return new Promise(r => this.timers.push([this.t + t, r])); }
  cut(n) { const s = SHOTS[n]; this.shot = n; this.st = 0; this.p0 = V(...s[0]); this.l0 = V(...s[1]); this.pos.copy(this.p0); this.look.copy(this.l0); this.dr = V(...s[2]); }
  // Riderless horses keep to the far side of the train so they never block the view.
  park(far) { this.up.forEach(a => { a.htx = far ? [3.7, 6.9, 3.7, 6.9][a.i] : a.lane[0]; a.htz = far ? -20 - a.i * 3.4 : this.root + CARZ(0) + 3 - a.i * 3; a.hx = a.htx + (far ? 0 : -3); a.hz = a.htz; }); }
  worldOf(a) { const c = this.train.cars[a.car]; return V(a.x, .28 + ROOF + .84, this.root + c.position.z + a.z); }

  /* ---- little things that happen ---- */
  puff(x, y, z, o) { this.smoke.emit({ x, y, z, vy: .6, s0: .8, s1: 2.4, l: 1, a: .4, col: this.pal.dust, sc: .7, ...o }); }
  boom(x, y, z, k = 1) {
    sfx.boom(); this.shake = Math.max(this.shake, .7 * k); this.flash.position.set(x, y + 1, z + 1); this.flash.intensity = 420 * k; const r = () => Math.random() * 2 - 1;
    this.fire.emit({ x, y, z, s0: 5 * k, s1: 9 * k, l: .35, col: '#ffd9a0', i: 1.6, sc: .3 });
    for (let i = 0; i < 26; i++) this.fire.emit({ x: x + r() * .5, y: y + r() * .5, z: z + r() * .5, vx: r() * 5 * k, vy: 1 + Math.random() * 5 * k, vz: r() * 5 * k, s0: 1.6 * k, s1: .4, l: .5 + Math.random() * .5, col: i % 3 ? '#ff7a26' : '#ffd070', i: 1.3, a: .8, drag: 2, sc: .3 });
    for (let i = 0; i < 34; i++) this.fire.emit({ x, y, z, vx: r() * 11, vy: 3 + Math.random() * 10, vz: r() * 11, s0: .2, s1: .08, l: .8 + Math.random(), col: '#ffc060', i: 3, gr: 14, sc: .5 });
    for (let i = 0; i < 26; i++) this.smoke.emit({ x: x + r() * .8, y: y + r() * .5, z: z + r() * .8, vx: r() * 4, vy: 1.5 + Math.random() * 4, vz: r() * 4, s0: 1.4 * k, s1: 5.5 * k, l: 1.6 + Math.random() * 1.4, a: .6, col: this.pal.smoke[i % 2], drag: 1.4, sc: .55 });
    for (let i = 0; i < 16; i++) this.smoke.emit({ x, y, z, vx: r() * 9, vy: 4 + Math.random() * 8, vz: r() * 9, s0: .5, s1: .4, l: 1.8, a: 1, col: '#3a2015', gr: 16, sc: .7 });
  }
  shotAt(from, to) {
    sfx.shot(); const d = to.clone().sub(from), n = d.length(); d.normalize(); this.fire.emit({ x: from.x, y: from.y, z: from.z, s0: 1.5, s1: .5, l: .09, col: '#ffe2a0', i: 2.4, sc: 0 }); this.flash.position.copy(from); this.flash.intensity = Math.max(this.flash.intensity, 60);
    for (let i = 0; i < 5; i++) this.fire.emit({ x: from.x + d.x * i * .35, y: from.y + d.y * i * .35, z: from.z + d.z * i * .35, vx: d.x * 70, vy: d.y * 70, vz: d.z * 70, s0: .2, s1: .14, l: Math.min(.4, n / 70), col: '#ffd890', i: 3, sc: 0 }); this.smoke.emit({ x: from.x, y: from.y, z: from.z, vy: .8, s0: .3, s1: 1.3, l: .8, a: .4, col: '#d8c8b8', sc: .3 });
  }
  bills(x, y, z, n = 40) { for (let i = 0; i < n; i++) this.smoke.emit({ x: x + R(-.5, .5), y: y + R(0, 1), z: z + R(-.8, .8), vx: R(-3, 2), vy: R(1.5, 6), vz: R(-2, 2), s0: .42, s1: .42, l: R(1.6, 3), a: 1, col: i % 3 ? '#cfe0a8' : '#f2ecd0', gr: 2.4, drag: .6, sc: .6 }); }
  sparks() { for (const x of [-1, 1]) for (let i = 0; i < 2; i++) this.fire.emit({ x, y: .4, z: this.root + R(-12, 2), vx: x * R(1, 4), vy: R(1, 4), vz: R(-6, 0), s0: .22, s1: .08, l: .5, col: '#ffcf70', i: 3, gr: 9, sc: .5 }); }
  loose(from, now) { this.train.cars.forEach((c, i) => { if (i >= from && !c.userData.loose) { c.userData.loose = true; c.userData.v = 0; if (now) c.visible = false; } }); for (const k in this.actors) { const a = this.actors[k]; if (a.car >= from) { a.car = 0; a.x = a.tx = a.i % 2 ? .4 : -.4; a.z = a.tz = [0, 2.5, .7, -3][a.i]; } } }
  get up() { return Object.values(this.actors).filter(a => a.mode !== 'dead' && a.mode !== 'gone'); }
  async leap(a, car, x, z, bad) { a.from = V(a.hx, a.y || 2.3, a.hz); a.car = car; a.x = a.tx = x; a.z = a.tz = z; a.mode = 'leap'; a.lt = 0; a.ld = bad ? 1.5 : .95; a.bad = bad; sfx.whoosh(); await this.wait(a.ld); a.mode = 'roof'; a.pose = 'crouch'; }
  async mount(a, bad) { a.from = a.mode === 'in' || a.mode === 'gone' ? this.worldOf(a) : a.f.position.clone(); a.f.visible = true; a.mode = 'mount'; a.lt = 0; a.ld = bad ? 1.4 : 1; a.bad = bad; sfx.whoosh(); await this.wait(a.ld); a.mode = 'ride'; a.pose = 'ride'; }
  async fall(a) { a.f.visible = true; if (a.mode === 'in') a.f.position.copy(this.worldOf(a)); a.mode = 'fall'; a.fv = V(-3.6, 3.2, 1); this.scale = .35; await this.wait(.7); this.scale = 1; await this.wait(1.6); a.mode = 'dead'; }
  async wound(a) { const p = a.pose; a.pose = 'tumble'; sfx.hurt(); this.shake = .25; await this.wait(.7); a.pose = p; }
  async enter(a, car) { a.car = car; a.tx = -.2; a.tz = 0; a.pose = 'run'; await this.wait(.9); a.mode = 'in'; }
  out(a, car = a.car, z = 0) { a.car = car; a.mode = 'roof'; a.x = a.tx = -.3; a.z = a.tz = z; a.pose = 'crouch'; a.f.visible = true; }
  async runTo(a, car, z) { if (a.mode === 'in') this.out(a, a.car, 0); a.pose = 'run'; const w = this.train.cars; a.z += w[a.car].position.z - w[car].position.z; a.car = car; a.tz = z; await this.wait(Math.min(2.2, Math.abs(a.tz - a.z) / 6)); a.pose = 'crouch'; }

  /* ---- set-ups that play while the crew is explaining ---- */
  setup(ev) {
    const e = ev.enter; this.cut(ev.shot === 'red' && this.train.cars[1].userData.loose ? 'window' : ev.shot);
    if (this.train.cars[2].userData.loose && this.shot === 'window') this.cut('safe');
    if (e === 'posse') this.posseOn(); if (e === 'tunnel') { this.tunnel.visible = true; this.tz = 95; this.hold = true; this.cut('ahead'); }
    if (e === 'pinned') this.pin = 1;
  }
  posseOn() { if (this.posse.length) return; M.quality(.45); for (let i = 0; i < 5; i++) { const h = M.horse(['#2a1a14', '#5a3520', '#1c1614', '#7a5030', '#3a261c'][i]), f = M.figure({ skin: '#b07850', coat: '#2c3444', vest: '#8a8a90', hair: '#2a1a14', hat: ['cav', '#c9b48a', '#2c3444'] }); this.sc.add(h, f); this.posse.push({ h, f, x: -7.5 + (i % 3) * 2.6 + (i > 2 ? 9 : 0), z: -78 - i * 4, tz: -39 - i * 2.6, ph: i * .61 }); } }
  posseOff() { (this.posse || []).forEach(p => this.sc.remove(p.h, p.f)); this.posse = []; }

  /* ---- acting out a decision ---- */
  async play(o) {
    const a = this.actors[o.a], b = this.actors[o.o], up = this.up, die = !!o.died, ok = o.ok, red = !this.train.cars[1].userData.loose; this.pin = 0;
    const settle = async () => { if (die) { await this.fall(a); } else if (o.hurt) await this.wound(this.actors[o.hurt]); };
    switch (o.cue) {
      case 'flag': case 'tree': case 'jump': {
        const slow = o.cue !== 'jump' && (ok || o.cue === 'flag'); this.cut(slow ? 'front' : 'ride'); if (slow) { this.vTo = 5; sfx.brake(); for (let i = 0; i < 16; i++) { this.sparks(); await this.wait(.09); } } else await this.wait(1.1);
        this.cut('side'); up.forEach((q, i) => { q.htx = -2.6; q.htz = CARZ([0, 2, 2, 3][q.i]) + [-1.5, 2, -1.6, 0][q.i]; }); await this.wait(1.7); const js = [];
        for (const q of up) { const bad = q === a && !ok && o.cue === 'jump'; js.push(this.leap(q, [0, 2, 2, 3][q.i], q.i % 2 ? .35 : -.35, [-1.5, 2, -1.6, 0][q.i], bad)); await this.wait(.45); } await Promise.all(js);
        this.vTo = 18; if (!ok && o.cue !== 'jump') { this.cut('red'); await this.gunfire(a, 5); } await settle(); this.park(true); this.cut('roof'); await this.wait(1.2); break; }
      case 'cut': case 'dud': {
        this.cut('red'); await this.runTo(a, 0, -3); await this.wait(.3); const z = this.root + CARZ(1) + 3.8; this.fire.emit({ x: -.4, y: 1.3, z, s0: .5, s1: .5, l: .7, col: '#ffcf70', i: 3, sc: 0 }); await this.wait(.7);
        this.boom(-.3, 1.6, z, ok && o.cue === 'cut' ? 1.2 : .8); if (ok && o.cue === 'cut') { this.loose(1); await this.wait(.7); this.cut('rear'); await this.wait(2.3); } else { await this.wait(1); if (!ok) await this.gunfire(a, 5); } await settle(); break; }
      case 'gun': this.cut('red'); if (red) await this.runTo(a, 0, -2.6); await this.gunfire(a, ok ? 9 : 7, true); await settle(); await this.wait(.6); break;
      case 'wedge': this.cut('red'); await this.runTo(a, 0, -3.2); await this.wait(1.1); if (!ok) await this.gunfire(a, 5); await settle(); break;
      case 'inside': this.cut(red ? 'window' : 'safe'); await this.enter(a, red ? 2 : 0); await this.wait(1.4); if (!ok && o.hurt) { sfx.shot(); this.flash.position.set(-2, 2.6, this.root + CARZ(red ? 2 : 0)); this.flash.intensity = 90; await this.wait(.6); } this.out(a, red ? 2 : 0, 1); await settle(); break;
      case 'roof': this.cut('roof'); a.mode === 'in' && this.out(a); a.z = -3; await this.runTo(a, 0, ok ? 2.4 : 0); if (!ok) { this.cut('safe'); } await settle(); await this.wait(.7); break;
      case 'cab': this.cut('lead'); await this.runTo(a, 0, 3); a.pose = 'run'; a.tz = ok ? 7.6 : 5; await this.wait(1.1); if (ok) { a.mode = 'in'; sfx.whistle(); this.cut('front'); await this.wait(1.6); } await settle(); if (!die) this.out(a, 0, 1); break;
      case 'crack': this.cut('safe'); await this.enter(a, 0); await this.wait(.6); for (let i = 0; i < 3; i++) { sfx.click(); await this.wait(.75); } if (ok) this.bills(-1.6, 2.6, this.root + CARZ(0), 22); this.out(a, 0, .5); if (!ok && o.hurt) { sfx.shot(); } await settle(); await this.wait(.6); break;
      case 'blow': this.cut('safe'); await this.enter(a, 0); await this.wait(1); this.out(a, 0, 3); await this.wait(.5); this.boom(-1.3, 2.7, this.root + CARZ(0) - .4, 1.35); if (ok) this.bills(-1.6, 3, this.root + CARZ(0), 60); await this.wait(1.3); await settle(); await this.wait(.6); break;
      case 'grab': this.cut('safe'); await this.enter(a, 0); await this.wait(1.2); this.out(a, 0, 1); await this.wait(.8); break;
      case 'posseGun': this.cut('rear'); up.forEach(q => { if (q !== a && q.mode === 'roof') q.pose = 'aim'; }); await this.gunPosse(a, 10); if (ok) { this.posse.forEach(p => { p.tz = -95; }); await this.wait(1.6); } await settle(); up.forEach(q => { if (q.pose === 'aim') q.pose = 'crouch'; }); break;
      case 'stick': this.cut('rear'); await this.wait(.6); if (ok) { this.boom(-2.5, .8, -36, 1.8); this.posse.forEach(p => { p.tz = -110; }); await this.wait(1.8); } else { this.boom(-1, 1.5, -26, 1.2); await this.wait(.8); await this.gunPosse(a, 4); } await settle(); break;
      case 'bills': this.cut('rear'); for (let i = 0; i < 5; i++) { this.bills(-2, 4, -20 - i * 2, 26); await this.wait(.3); } this.posse.forEach(p => { p.tz = -90; }); await this.wait(1.8); break;
      case 'rescue': this.cut('window'); await this.runTo(a, red ? 2 : 0, -1); await this.gunfire(a, 6); if (b && b !== a) this.out(b, red ? 2 : 0, .4); await this.wait(.7); await settle(); this.cut('roof'); await this.wait(.8); break;
      case 'leave': this.cut('window'); if (b) { b.mode = 'gone'; b.f.visible = false; } await this.wait(1.2); this.cut('rear'); await this.wait(1.6); break;
      case 'exitJump': {
        this.park(false); this.cut('side'); up.forEach((q, i) => { q.htx = -2.8; q.htz = this.root + CARZ(0) + 2 - i * 3; }); await this.wait(1.3); const js = []; for (const q of up) { if (q === a && die) continue; js.push(this.mount(q, q === a && !ok)); await this.wait(.4); } if (die) await this.fall(a); await Promise.all(js);
        this.hold = false; this.tz = 88; this.cut('ahead'); this.engFree = 'all'; this.vTo = 7; this.up.forEach((q, i) => { q.htx = -7 - i * 2.2; q.htz = -10 - i * 3; }); await this.wait(2); this.vTo = 1.5; if (!ok) this.bills(-3, 2, -10, 40); if (o.hurt) await this.wound(this.actors[o.hurt]); await this.wait(2.6); break; }
      case 'exitCut': {
        this.cut('safe'); await this.wait(.6); this.boom(-.3, 1.7, this.root + CARZ(0) + 4.1, .9); await this.wait(.5); this.cut('ahead'); this.hold = false; this.tz = 150; this.engFree = 'eng'; this.vTo = 0; this.park(false); sfx.brake(); for (let i = 0; i < 12; i++) { this.sparks(); await this.wait(.15); } up.forEach((q, i) => { q.htx = -3.4 - i * 1.8; q.htz = CARZ(0) - i * 3; }); await this.wait(1.2); if (!ok) sfx.whistle(); await Promise.all(up.map(q => this.mount(q))); await this.wait(1); break; }
      case 'exitBrake': this.cut('front'); this.hold = false; this.tz = 120; this.vTo = 0; sfx.brake(); for (let i = 0; i < 16; i++) { this.sparks(); await this.wait(.12); } sfx.whistle(); this.park(false); this.cut('wide'); await this.wait(1.2); if (!ok) { this.bills(-3, 1.5, CARZ(0), 40); up.forEach((q, i) => { q.htx = -4 - i * 2; q.htz = CARZ(0); }); await Promise.all(up.map(q => this.mount(q))); } await this.wait(.8); break;
      default: await this.wait(1.5);
    }
  }
  async gunfire(a, n, heavy) {
    const loose = this.train.cars[1].userData.loose, cz = this.root + CARZ(loose ? 0 : 1); if (a.mode === 'in') this.out(a); a.pose = 'aim'; a.face = Math.PI; await this.wait(.35);
    for (let i = 0; i < n; i++) { const w = V(-1.32, 2.64, cz + 2.75 - ((i * 2) % 6) * 1.1), h = a.f.position.clone().add(V(-.1, .55, -.7)); if (i % 2 === 0 || !heavy) this.shotAt(w, h.clone().add(V(-.6, R(-.3, .8), .6))); else this.shotAt(h, w); await this.wait(R(.1, .3)); }
    a.pose = 'crouch'; a.face = 0;
  }
  async gunPosse(a, n) { if (a.mode === 'in') this.out(a); a.pose = 'aim'; a.face = Math.PI; await this.wait(.3); for (let i = 0; i < n; i++) { const p = this.posse[i % this.posse.length], q = V(p.x, 2.9, p.z + .8), h = a.f.position.clone().add(V(-.1, .55, -.7)); if (i % 2) this.shotAt(q, h.add(V(R(-1, 1), R(-.5, 1), 0))); else this.shotAt(h, q); await this.wait(R(.14, .3)); } a.pose = 'crouch'; a.face = 0; }

  update(real) {
    const dt = Math.min(.05, real) * this.scale; this.t += dt; const t = this.t; this.timers = this.timers.filter(q => q[0] <= t ? (q[1](), false) : true);
    this.v += (this.vTo - this.v) * Math.min(1, dt * 1.3); const v = this.v, k = Math.min(1, v / 12), dv = 18 - v;
    this.scroll = (this.scroll + v * dt) % PERIOD; this.tiles.forEach((g, i) => { g.position.z = (1.5 - i) * PERIOD - this.scroll + PERIOD * .5; }); this.mesas.forEach(m => { m.position.z -= v * dt * .12; if (m.position.z < -330) m.position.z += 640; });
    if (this.engFree === 'all') this.root += dv * dt; if (this.engFree === 'eng') this.engZ += dv * dt; const tr = this.train; tr.root.position.z = this.root; tr.eng.position.z = this.engZ; tr.root.position.y = .28 + Math.sin(t * 17) * .008 * k;
    if (this.tunnel.visible) { this.tz -= v * dt * (this.hold ? .5 : 1); if (this.hold && this.tz < 60) this.tz = 60; this.tunnel.position.z = this.tz; }
    tr.cars.forEach((c, i) => { const u = c.userData; if (u.loose && c.visible) { u.v += (15 - u.v) * dt * .55; u.off -= u.v * dt; if (u.off < -190) c.visible = false; } c.position.z = CARZ(i) + (u.off || 0); c.rotation.z = Math.sin(t * 2.3 + i) * .006 * k; });
    const spin = this.engFree ? 18 : v; this.wh = (this.wh || 0) + spin * dt / .86; tr.drive.forEach(w => { w.rotation.x = this.wh; }); tr.rods.forEach((r, i) => { r.position.y = .98 + Math.sin(this.wh) * -.42; r.position.z = -1.35 + Math.cos(this.wh) * .42; });
    // smoke, dust, fire
    this.acc = (this.acc || 0) + dt; while (this.acc > .055) { this.acc -= .055; const ez = this.root + this.engZ + 1.05, p = this.pal; if (ez < this.tz || !this.tunnel.visible) this.smoke.emit({ x: R(-.2, .2), y: 5.3, z: ez, vx: R(.2, 1.4), vy: R(3, 5), vz: R(-1, 1), s0: 1.1, s1: 8.5, l: 3.4, a: .62, col: p.smoke[(Math.random() * 3) | 0], drag: .7, sc: this.engFree ? .3 : 1 }); if (Math.random() < k) this.puff((Math.random() < .5 ? -1 : 1) * 1.7, .4, this.root + R(-34, 1), { s0: 1, s1: 3, l: 1.2, a: .26 }); if (Math.random() < .35) this.fire.emit({ x: 0, y: 5, z: ez, vx: R(-1, 1), vy: R(2, 6), vz: R(-3, 0), s0: .14, s1: .06, l: 1.6, col: '#ff9a40', i: 3 }); }
    this.flash.intensity *= Math.exp(-dt * 9);
    // riders and robbers
    for (const id in this.actors) {
      const a = this.actors[id], h = a.h, gt = t + a.ph; if (h.visible) { const ez = Math.min(1, dt * 1.6); a.hx += (a.htx + Math.sin(t * .7 + a.ph * 9) * .25 - a.hx) * ez; a.hz += (a.htz + Math.sin(t * .5 + a.ph * 5) * .8 - a.hz) * ez; h.position.set(a.hx, .06, a.hz); h.rotation.y = (a.htx - a.hx) * .09; M.gallop(h, gt * (.45 + .55 * k), Math.max(.0, k)); if (Math.random() < dt * 16 * k) this.puff(a.hx + R(-.4, .4), .25, a.hz - .9, { s0: .5, s1: 2, l: .8, a: .42 }); }
      const f = a.f, by = h.userData.P.body.position.y; f.visible = a.mode !== 'in' && a.mode !== 'dead' && a.mode !== 'gone'; const seat = V(a.hx, 2.2 + by + .06, a.hz - .06); let px = a.pose;
      if (a.mode === 'ride') { f.position.copy(seat); f.rotation.set(0, h.rotation.y, 0); a.y = seat.y; px = 'ride'; }
      if (a.mode === 'leap' || a.mode === 'mount') { a.lt += dt; const u = Math.min(1, a.lt / a.ld), A = a.mode === 'leap' ? seat : a.from, B = a.mode === 'leap' ? this.worldOf(a) : seat; f.position.lerpVectors(A, B, M.ss(0, 1, u)); f.position.y += Math.sin(u * Math.PI) * (a.bad ? -.9 : 1.1); f.rotation.set(0, a.mode === 'leap' ? 1.2 * (1 - u) : -1.2 * (1 - u), 0); px = a.bad ? 'tumble' : 'leap'; }
      if (a.mode === 'roof') { const go = V(a.tx - a.x, 0, a.tz - a.z), d = go.length(); if (d > .05) { const st = Math.min(d, dt * 6.2); a.x += go.x / d * st; a.z += go.z / d * st; } f.position.copy(this.worldOf(a)); if (a.pose === 'crouch' || a.pose === 'aim') f.position.y -= .3; const ry = a.pose === 'run' ? (go.z < 0 ? Math.PI : 0) : (a.face || 0); f.rotation.set(0, f.rotation.y + (ry - f.rotation.y) * Math.min(1, dt * 10), 0); }
      if (a.mode === 'fall') { a.fv.y -= 13 * dt; f.position.addScaledVector(a.fv, dt); if (f.position.y < .35) { f.position.y = .35; if (a.fv.y < -3) { for (let i = 0; i < 8; i++) this.puff(f.position.x, .3, f.position.z, { vx: R(-2, 2), s1: 3, l: 1.2 }); sfx.thud(); } a.fv.set(0, 0, -v); } else f.rotation.x += dt * 5; px = 'tumble'; }
      f.userData.P.gun.visible = px === 'aim'; M.pose(f, px, gt, Math.min(1, dt * 14));
    }
    for (const p of this.posse) { p.z += (p.tz + Math.sin(t * .6 + p.ph * 7) * 1.5 - p.z) * Math.min(1, dt * .8); p.h.position.set(p.x + Math.sin(t * .5 + p.ph * 4) * .4, .06, p.z); M.gallop(p.h, t + p.ph, 1); p.f.position.set(p.h.position.x, 2.26 + p.h.userData.P.body.position.y, p.z - .06); M.pose(p.f, 'rideAim', t + p.ph, Math.min(1, dt * 14)); p.f.userData.P.gun.visible = true; if (Math.random() < dt * 14) this.puff(p.x, .3, p.z - 1, { s0: .6, s1: 2.6, l: 1, a: .45 }); }
    if (this.pin && Math.random() < dt * 5 / Math.max(.2, this.scale)) { const cz = this.root + (this.train.cars[1].userData.loose ? CARZ(0) : CARZ(2)); this.shotAt(V(-1.3, 2.6, cz + R(-2.5, 2.5)), V(-6, 3 + R(-1, 1), cz + R(-3, 3))); }
    this.smoke.update(dt, v); this.fire.update(dt, v);
    // camera
    this.st += dt; this.lift += (this.liftTo - this.lift) * Math.min(1, real * 5); this.shake *= Math.exp(-real * 3.2); const c = this.cam, w = this.st, j = this.shake; c.position.copy(this.p0).addScaledVector(this.dr, Math.min(9, w) * 1.2); c.position.x += Math.sin(t * 1.3) * .05 + (Math.random() - .5) * j; c.position.y += Math.sin(t * 1.9) * .035 + (Math.random() - .5) * j; c.lookAt(this.l0.x + (Math.random() - .5) * j * .4, this.l0.y, this.l0.z);
  }
  size(w, h) { this.w = w; this.h = h; this.cam.aspect = w / h; this.cam.fov = w / h > .75 ? 40 : 50; this.cam.updateProjectionMatrix(); }
  render() { this.cam.setViewOffset(this.w, this.h, 0, this.h * .17 * this.lift, this.w, this.h); const px = this.ren.getDrawingBufferSize(new T.Vector2()).y / (2 * Math.tan(this.cam.fov * Math.PI / 360)); this.smoke.m.material.uniforms.h.value = this.fire.m.material.uniforms.h.value = px; this.ren.render(this.sc, this.cam); }
}

/* ---------- the camp ---------- */
export class Camp {
  constructor(ren) { this.ren = ren; this.t = 0; this.cam = new T.PerspectiveCamera(44, 1, .1, 400); this.sit = new T.Group(); this.key = ''; }
  build() {
    const s = this.sc = new T.Scene(); M.seed(5); M.quality(.8); s.fog = new T.FogExp2('#1a1f38', .02); s.background = M.sky(this.ren, V(.3, .25, -1), ['#4a4a78', '#2a3060', '#151a3c', '#0a0c20'], true).texture;
    const g = new T.PlaneGeometry(120, 120, 90, 90), p = g.attributes.position; g.rotateX(-Math.PI / 2); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, (M.fb(x * .3, z * .3) - .5) * .7 * M.ss(2, 9, Math.hypot(x, z))); } g.computeVertexNormals(); const st = new T.Group(); add(st, g, std('#6b4632', 0, 1)); for (const [x, z, w, h, k] of [[-13, -14, 7, 15, 1.3], [13, -13, 7, 18, 2.7], [0, -40, 16, 13, 5.1]]) { const m = M.mesa(w, h, k, .85); m.position.set(x, -1, z); st.add(m); }
    for (let i = 0; i < 7; i++) add(st, M.C(.13, .15, 1.6, 10), std('#3a2216'), Math.cos(i * .9) * .35, .22, Math.sin(i * .9) * .35, 1.2, i * .9, 0); for (let i = 0; i < 11; i++) add(st, new T.IcosahedronGeometry(.24, 1), std('#4a4040'), Math.cos(i * .571) * 1.05, .1, Math.sin(i * .571) * 1.05);
    for (const [x, z, r] of [[-6.3, -4.6, .5], [6.4, -5, -.5]]) { add(st, new T.ConeGeometry(2.2, 3.3, 4, 1), std('#c9a877', 0, .95), x, 1.5, z, 0, r + .78, 0); add(st, new T.ConeGeometry(.7, 1.9, 3), std('#241612'), x * .86, .85, z + 1.35, 0, r); }
    s.add(M.bake(st), this.sit); const l = this.l = new T.PointLight('#ff8a35', 110, 26, 1.7); l.position.set(0, 1.7, .2); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.003; l.shadow.normalBias = .05; const m = new T.DirectionalLight('#7f9ae0', 1.3); m.position.set(6, 12, -10); s.add(l, m, new T.HemisphereLight('#4a5a98', '#3a2018', .9)); this.fire = new M.Particles(120, true); s.add(this.fire.m);
  }
  seat(people) {
    if (!this.sc) this.build(); const key = people.map(p => p.id).join(); if (key === this.key) return; this.key = key; while (this.sit.children.length) this.sit.remove(this.sit.children[0]); M.quality(.7); const at = [[-1.35, -2.3], [1.4, -2.2], [-3.3, -1.1], [3.35, -1], [0, -4.4], [-3.1, -4.6], [3.1, -4.6]];
    people.slice(0, 7).forEach((p, i) => { const g = M.sitter(p.look), [x, z] = at[i]; g.position.set(x, .1, z); g.rotation.y = Math.atan2(-x, -z + 3.4); g.scale.setScalar(1.12); this.sit.add(g); });
  }
  size(w, h) { this.w = w; this.h = h; this.cam.aspect = w / h; this.cam.fov = w / h > .75 ? 34 : 44; this.cam.updateProjectionMatrix(); }
  update(dt) { this.t += dt; const t = this.t; this.l.intensity = 105 + Math.sin(t * 9) * 9 + Math.sin(t * 23) * 7; this.acc = (this.acc || 0) + dt; while (this.acc > .035) { this.acc -= .035; this.fire.emit({ x: R(-.32, .32), y: R(.35, .6), z: R(-.2, .3), vy: R(1.5, 2.8), s0: R(.9, 1.4), s1: .2, l: R(.5, .95), col: Math.random() < .4 ? '#ffd070' : '#ff6a1c', i: 1.1, a: .5, sc: 0 }); if (Math.random() < .22) this.fire.emit({ x: R(-.4, .4), y: 1.2, z: 0, vx: R(-.4, .4), vy: R(1.6, 3), s0: .09, s1: .05, l: R(1.4, 2.8), col: '#ffb050', i: 4, sc: 0 }); } this.fire.update(dt, 0); this.cam.position.set(Math.sin(t * .12) * .5, 4.3 + Math.sin(t * .17) * .12, this.w / this.h > .75 ? 21 : 16.5); this.cam.lookAt(0, -1.2, 0); }
  render() { this.cam.setViewOffset(this.w, this.h, 0, this.h * (this.w / this.h > .75 ? .0 : .035), this.w, this.h); this.fire.m.material.uniforms.h.value = this.ren.getDrawingBufferSize(new T.Vector2()).y / (2 * Math.tan(this.cam.fov * Math.PI / 360)); this.ren.render(this.sc, this.cam); }
}

/* Portraits, painted once each. */
export class Portraits {
  constructor(ren) { this.ren = ren; this.c = {}; }
  get(id, look) {
    if (this.c[id]) return this.c[id]; const n = 224, r = this.ren, s = new T.Scene(), c = new T.PerspectiveCamera(28, 1, .1, 50); M.quality(1); s.background = col(look.bg); c.position.set(0, .2, 8); c.lookAt(0, .18, 0); const side = id.charCodeAt(0) % 2 ? 1 : -1, g = M.bake(M.bust(look)); g.rotation.y = .42 * side; s.add(g);
    const l = new T.DirectionalLight('#ffc98a', 4.2); l.position.set(5 * side, 2.2, 5); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); l.shadow.normalBias = .03; const b = new T.DirectionalLight('#ff7a3a', 4); b.position.set(-5 * side, 3, -4); s.add(l, b, new T.HemisphereLight('#ffd9b0', '#4a3040', 1.3));
    const rt = new T.WebGLRenderTarget(n, n, { samples: 4, colorSpace: T.SRGBColorSpace }), px = new Uint8Array(n * n * 4), tm = r.toneMapping; const q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){vec3 x=texture2D(t,u).rgb;x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);gl_FragColor=vec4(pow(x,vec3(1./2.2)),1.);}' })), hd = new T.WebGLRenderTarget(n, n, { samples: 4, type: T.HalfFloatType });
    r.toneMapping = T.NoToneMapping; r.setRenderTarget(hd); r.render(s, c); q.material.uniforms.t.value = hd.texture; const s2 = new T.Scene(); q.frustumCulled = false; s2.add(q); const rt8 = new T.WebGLRenderTarget(n, n); r.setRenderTarget(rt8); r.render(s2, c); r.readRenderTargetPixels(rt8, 0, 0, n, n, px); r.setRenderTarget(null); r.toneMapping = tm;
    const cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d'), im = x.createImageData(n, n); for (let y = 0; y < n; y++) im.data.set(px.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4); x.putImageData(im, 0, 0); [rt, hd, rt8].forEach(z => z.dispose()); return this.c[id] = cv.toDataURL();
  }
}
