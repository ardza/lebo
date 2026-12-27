// Everything you see is built here from simple shapes: people, horses, the train, the land.
import * as T from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

let sd = 11, Q = 1; // Q: roundness of shapes, 1 for close-ups, lower for things far away
export const seed = n => { sd = n; };
export const quality = q => { Q = q; };
export const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
export const R = (a, b) => a + rnd() * (b - a);
export const col = x => new T.Color(x);
const cache = {};
export const std = (c, m = 0, r = .8, o = {}) => cache[c + m + r + JSON.stringify(o)] ||= new T.MeshStandardMaterial({ color: c, metalness: m, roughness: r, ...o });
export const glow = (c, i = 3) => cache['g' + c + i] ||= new T.MeshBasicMaterial({ color: col(c).multiplyScalar(i) });
export const add = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (s) o.scale.set(...s); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const n = (v, lo) => Math.max(lo, Math.round(v * Q));
export const S = (r, a = 28, b = 20) => new T.SphereGeometry(r, n(a, 8), n(b, 6)), C = (a, b, h, k = 24) => new T.CylinderGeometry(a, b, h, k <= 8 ? k : n(k, 8)), RB = (a, b, c, r = .05) => Q < .7 ? new T.BoxGeometry(a, b, c) : new RoundedBoxGeometry(a, b, c, 2, r), BX = (a, b, c) => new T.BoxGeometry(a, b, c), CP = (r, l) => new T.CapsuleGeometry(r, l, n(5, 2), n(14, 6)), TO = (r, t, a = 8, b = 30) => new T.TorusGeometry(r, t, n(a, 5), n(b, 12));

/* Merge a group of little shapes into at most three meshes (matt, metal, glowing), colour baked in. */
const MATT = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0, side: T.DoubleSide }), METAL = new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .85 }), GLOW = new T.MeshBasicMaterial({ vertexColors: true });
export function bake(g) {
  g.updateMatrixWorld(true); const inv = new T.Matrix4().copy(g.matrixWorld).invert(), b = [[], [], []];
  g.traverse(o => {
    if (!o.isMesh) return; const m = o.material, k = m.isMeshBasicMaterial ? 2 : m.metalness > .5 ? 1 : 0;
    let q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); const M = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld); q.applyMatrix4(M);
    const c = m.color.clone(), N = q.attributes.position.count, a = new Float32Array(N * 3), old = m.vertexColors && q.attributes.color;
    for (let i = 0; i < N; i++) { a[i * 3] = old ? old.getX(i) : c.r; a[i * 3 + 1] = old ? old.getY(i) : c.g; a[i * 3 + 2] = old ? old.getZ(i) : c.b; }
    for (const at in q.attributes) if (at !== 'position' && at !== 'normal') q.deleteAttribute(at);
    q.setAttribute('color', new T.BufferAttribute(a, 3)); b[k].push(q);
  });
  const out = new T.Group(); out.position.copy(g.position); out.rotation.copy(g.rotation); out.scale.copy(g.scale);
  b.forEach((l, k) => { if (!l.length) return; const m = new T.Mesh(mergeGeometries(l), [MATT, METAL, GLOW][k]); m.castShadow = k < 2; m.receiveShadow = k < 2; out.add(m); });
  return out;
}

/* ---------- noise ---------- */
const hh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const mod = (a, b) => ((a % b) + b) % b;
export function n2(x, y, py) { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = py ? mod(j, py) : j, b = py ? mod(j + 1, py) : j + 1; return (hh(i, a) * (1 - f) + hh(i + 1, a) * f) * (1 - g) + (hh(i, b) * (1 - f) + hh(i + 1, b) * f) * g; }
export const fb = (x, y, o = 5) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * n2(x, y); x = x * 2.03 + 5.1; y = y * 2.03 + 1.7; a *= .5; } return s; };
// fb that repeats every py units of y, so land can scroll for ever
export const fbp = (x, y, py, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * n2(x + i * 5.1, y, py); x *= 2; y *= 2; py *= 2; a *= .5; } return s; };
export const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const strata = ['#8c3f26', '#b85a30', '#9a4528', '#d07a42', '#a34a2a', '#c96c3a'].map(col);
export function mesa(w, h, s, top = .72) {
  const g = new T.CylinderGeometry(1, 1, 1, 72, 30, false), p = g.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + .5, a = Math.atan2(p.getZ(i), p.getX(i)), r0 = Math.hypot(p.getX(i), p.getZ(i)), rg = fb(Math.cos(a) * 2.2 + s, Math.sin(a) * 2.2 + s * 2, 5), gl = Math.abs(n2(Math.cos(a) * 7 + s, Math.sin(a) * 7) - .5);
    let r = w * (.62 + rg * .75 - gl * .22); r *= (y < .34 ? 1 + (.34 - y) * 2.6 : 1) * (top + (1 - top) * (1 - y)) + (.5 + .5 * Math.sin(y * 38 + s)) * .022;
    p.setXYZ(i, Math.cos(a) * r * r0, h * y, Math.sin(a) * r * r0);
    const k = strata[mod(Math.floor(y * 17 + rg * 2 + s), 6)].clone(); if (y < .32) k.lerp(col('#a65a34'), .7); c.push(k.r, k.g, k.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
  return new T.Mesh(g, std('#ffffff', 0, .95, { vertexColors: true }));
}
export function cactus(g, x, y, z, s) { const m = std('#46583a', 0, .9), q = new T.Group(); add(q, CP(.2, 2.1), m, 0, 1.2, 0); for (const k of [-1, 1]) { const h = k < 0 ? 1.15 : 1.5; add(q, CP(.13, .42), m, k * .36, h, 0, 0, 0, Math.PI / 2); add(q, CP(.13, .62), m, k * .62, h + .38, 0); } q.position.set(x, y, z); q.scale.setScalar(s); q.rotation.y = R(0, 2); g.add(q); }

/* ---------- people ---------- */
const HATS = {
  wide(g, m, b) { add(g, C(1.72, 1.78, .07, 40), m, 0, .86, .04, .06, 0, 0, [1, 1, .86]); for (const s of [-1, 1]) add(g, CP(.09, 1.7), m, s * 1.62, .95, .04, Math.PI / 2); add(g, C(.62, .86, .86, 28), m, 0, 1.28, 0); add(g, CP(.16, .6), std('#1b110d'), 0, 1.72, .03, Math.PI / 2, 0, 0, [1, 1, .35]); add(g, C(.875, .89, .17, 28), b, 0, .97, 0); },
  bowler(g, m, b) { add(g, C(1.22, 1.26, .08, 40), m, 0, .86, 0); add(g, TO(1.22, .075, 8, 40), m, 0, .88, 0, Math.PI / 2); add(g, S(.89), m, 0, .98, 0); add(g, C(.905, .905, .2, 28), b, 0, .99, 0); },
  flat(g, m, b) { add(g, C(1.85, 1.85, .07, 40), m, 0, .84, .02, .1); add(g, C(.8, .88, .62, 28), m, 0, 1.16, 0); add(g, C(.89, .9, .16, 28), b, 0, .95, 0); },
  cav(g, m, b) { add(g, C(1.6, 1.66, .07, 40), m, 0, .86, .02, .02, 0, .12, [1, 1, .88]); add(g, C(.5, .87, .98, 28), m, 0, 1.32, 0, -.08); add(g, C(.885, .9, .13, 28), b, 0, .96, 0); add(g, CP(.07, .95), std('#e9dfcc'), .92, 1.35, -.1, -.5, 0, -.35); },
};
// Head and hat at bust scale (about 2.6 units tall).
export function head(g, o) {
  const sk = std(o.skin, 0, .6), hr = std(o.hair, 0, .75), dk = '#120b0a';
  add(g, S(.8, 32, 24), sk, 0, .36, 0, 0, 0, 0, [.86, 1.12, .94]); add(g, RB(.92, .52, .9, .22), sk, 0, -.16, .1); for (const s of [-1, 1]) add(g, S(.15, 12, 10), sk, s * .7, .3, 0, 0, 0, 0, [.5, 1.2, .9]); add(g, S(.78), hr, 0, .45, -.16, 0, 0, 0, [.96, 1, .98]);
  add(g, new T.ConeGeometry(.13, .42, 10), sk, 0, .3, .82, -.3); add(g, S(.1, 12, 10), sk, 0, .17, .88, 0, 0, 0, [1.2, .8, 1]);
  for (const s of [-1, 1]) { if (o.patch && s > 0) { add(g, S(.19, 14, 10), std(dk), s * .27, .42, .62, 0, 0, 0, [1, .9, .55]); add(g, RB(1.05, .05, .05, .02), std(dk), .1, .56, .68, 0, .1, -.3); continue; } add(g, S(.115, 14, 10), std('#f4ead8', 0, .3), s * .27, .42, .66, 0, 0, 0, [1.15, .62, .6]); add(g, S(.062, 10, 8), std(dk, 0, .2), s * .27, .415, .73); add(g, RB(.32, .075, .12, .03), hr, s * .28, .565, .7, 0, s * .2, s * .12); }
  if (o.scarf) { const sc = std(o.scarf, 0, .85); add(g, S(.79, 30, 18), sc, 0, -.12, .12, 0, 0, 0, [.86, .62, .98]); add(g, new T.ConeGeometry(.62, .85, 4), sc, 0, -.66, .48, Math.PI + .25, Math.PI / 4, 0, [1, 1, .55]); }
  if (o.beard) { const b = std(o.beard, 0, .95); add(g, S(.62, 24, 18), b, 0, -.3, .24, 0, 0, 0, [.98, .9, .84]); for (const s of [-1, 1]) add(g, CP(.1, .3), b, s * .2, .06, .8, 0, 0, s * 1.15); }
  if (o.braid) for (let i = 0; i < 7; i++) add(g, S(.17 - i * .008, 12, 10), hr, .62 + i * .02, -.15 - i * .2, .28 + Math.sin(i) * .03);
  HATS[o.hat[0]](g, std(o.hat[1], 0, .85), std(o.hat[2], 0, .7)); add(g, C(.4, .5, .6), sk, 0, -.62, 0);
}
export function bust(o) {
  const g = new T.Group(), ct = std(o.coat, 0, .88); head(g, o);
  add(g, S(1.4), ct, 0, -1.85, -.08, 0, 0, 0, [.98, .86, .6]); add(g, C(1.12, .92, 1.9), ct, 0, -2.5, -.08, 0, 0, 0, [1, 1, .68]); add(g, RB(.85, 1.2, .3, .1), std(o.vest, 0, .8), 0, -1.55, .78, -.22);
  for (const s of [-1, 1]) { add(g, RB(.4, 1.15, .2, .08), ct, s * .5, -1.32, .82, -.3, 0, -s * .32); add(g, RB(.16, .62, .62, .06), ct, s * .5, -.72, .08, .1, -s * .3, -s * .4); }
  for (let i = 0; i < 3; i++) add(g, S(.055, 10, 8), std('#e0b050', .3, .3), 0, -1.2 - i * .24, .98);
  return g;
}
export function sitter(o) {
  const g = new T.Group(), b = bust(o), pt = std('#33261f'); b.scale.setScalar(.44); b.position.y = 2.02; g.add(b);
  for (const s of [-1, 1]) { add(g, CP(.17, .6), pt, s * .28, .62, .42, Math.PI / 2 - .1, 0, s * .12); add(g, CP(.14, .5), pt, s * .36, .28, .8, .1); add(g, RB(.24, .16, .46, .05), std('#1d120e'), s * .36, -.02, .95); add(g, CP(.13, .55), std(o.coat), s * .52, 1.05, .22, -.75, 0, s * .1); add(g, S(.12, 12, 10), std(o.skin), s * .46, .8, .52); }
  add(g, C(.32, .32, 1.7), std('#54331f'), 0, .3, -.08, 0, 0, Math.PI / 2); return bake(g);
}
/* A whole, movable person about 1.8 tall. Origin at the hips. */
export function figure(o) {
  const g = new T.Group(), P = {}, ct = std(o.coat), pt = std('#3a2c22'), bt = std('#1d120e'), sk = std(o.skin);
  const part = (par, x, y, z, f) => { const h = new T.Group(); h.position.set(x, y, z); const q = new T.Group(); f(q); h.add(bake(q)); par.add(h); return h; };
  P.torso = part(g, 0, 0, 0, q => { add(q, CP(.2, .34), ct, 0, .36, 0, 0, 0, 0, [1.12, 1, .78]); add(q, C(.23, .3, .34, 14), ct, 0, .02, -.01, 0, 0, 0, [1, 1, .8]); add(q, RB(.2, .4, .06, .02), std(o.vest), 0, .36, .15); add(q, TO(.215, .03, 6, 18), std('#6b3a20'), 0, .13, 0, Math.PI / 2); add(q, BX(.09, .2, .14), bt, .25, .02, .02); });
  P.head = part(P.torso, 0, .78, .02, q => { const h = new T.Group(); head(h, o); h.scale.setScalar(.205); q.add(h); });
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    P['a' + k] = part(P.torso, s * .27, .58, 0, q => add(q, CP(.075, .22), ct, 0, -.14, 0));
    P['e' + k] = part(P['a' + k], 0, -.3, 0, q => { add(q, CP(.062, .2), ct, 0, -.12, 0); add(q, S(.07, 10, 8), sk, 0, -.29, 0); });
    P['l' + k] = part(g, s * .12, 0, 0, q => add(q, CP(.1, .28), pt, 0, -.2, 0));
    P['k' + k] = part(P['l' + k], 0, -.42, 0, q => { add(q, CP(.078, .24), pt, 0, -.16, 0); add(q, RB(.13, .13, .27, .03), bt, 0, -.39, .05); });
  }
  P.gun = part(P.eR, 0, -.3, .02, q => { add(q, BX(.035, .24, .05), std('#3a3c44', .8, .35), 0, -.12, .03); add(q, BX(.03, .05, .12), std('#5c2f1c'), 0, 0, .0); }); P.gun.visible = false;
  g.userData.P = P; g.traverse(m => { if (m.isMesh) m.frustumCulled = false; });
  return g;
}
export function pose(f, name, t = 0, k = 1) {
  const P = f.userData.P, s = (h, x, z = 0, y = 0) => { h.rotation.x += (x - h.rotation.x) * k; h.rotation.z += (z - h.rotation.z) * k; h.rotation.y += (y - h.rotation.y) * k; }, w = Math.sin(t * 9);
  if (name === 'ride' || name === 'rideAim') { const b = Math.sin(t * 11) * .05; s(P.torso, .34 + b); s(P.head, -.25); s(P.lL, -1.05, -.42); s(P.lR, -1.05, .42); s(P.kL, 1.25); s(P.kR, 1.25); s(P.aL, -1.0, -.1); s(P.eL, -.55); if (name === 'rideAim') { s(P.aR, -1.75, .15); s(P.eR, 0); } else { s(P.aR, -.95, .1); s(P.eR, -.6); } }
  if (name === 'run') { s(P.torso, .28); s(P.head, -.15); s(P.lL, w * .85 - .25); s(P.lR, -w * .85 - .25); s(P.kL, .7 - w * .5); s(P.kR, .7 + w * .5); s(P.aL, -w * .8, -.2); s(P.aR, w * .8, .2); s(P.eL, -.9); s(P.eR, -.9); }
  if (name === 'crouch' || name === 'aim') { const b = Math.sin(t * 3) * .03; s(P.torso, .42 + b); s(P.head, -.3); s(P.lL, -1.0, -.12); s(P.lR, -.35, .12); s(P.kL, 1.35); s(P.kR, 1.25); if (name === 'aim') { s(P.aR, -1.95); s(P.eR, 0); s(P.aL, -1.8, .35); s(P.eL, -.3); } else { s(P.aR, -.5, .15); s(P.eR, -.6); s(P.aL, -.7, -.15); s(P.eL, -.5); } }
  if (name === 'stand' || name === 'wave') { s(P.torso, .04); s(P.head, 0); s(P.lL, -.12, -.08); s(P.lR, .12, .08); s(P.kL, .12); s(P.kR, .12); s(P.aL, .05, -.12); s(P.eL, -.25); if (name === 'wave') { s(P.aR, -2.7, .3 + w * .25); s(P.eR, -.2); } else { s(P.aR, .05, .12); s(P.eR, -.25); } }
  if (name === 'leap') { s(P.torso, .5); s(P.head, -.4); s(P.lL, -.9); s(P.lR, .5); s(P.kL, 1.1); s(P.kR, .5); s(P.aL, -2.4, -.3); s(P.aR, -2.2, .3); s(P.eL, -.2); s(P.eR, -.2); }
  if (name === 'tumble') { s(P.torso, .2); s(P.lL, -.8 + w * .3, -.3); s(P.lR, .4 - w * .3, .3); s(P.kL, .8); s(P.kR, .6); s(P.aL, -2 + w * .4, -.8); s(P.aR, -1.2 - w * .4, .9); }
}

/* ---------- horses ---------- */
export function horse(c) {
  const g = new T.Group(), m = std(c, 0, .7), d = std('#1a100d', 0, .9), body = new T.Group(), P = { legs: [] };
  add(body, CP(.42, 1.0), m, 0, 1.55, 0, Math.PI / 2, 0, 0, [1, 1, 1.08]); add(body, S(.47, 18, 14), m, 0, 1.62, -.62); add(body, S(.45, 18, 14), m, 0, 1.55, .58); add(body, C(.2, .34, 1.15, 14), m, 0, 2.1, 1.05, .82); add(body, CP(.17, .5), m, 0, 2.45, 1.68, 1.95); add(body, S(.21, 14, 10), m, 0, 2.56, 1.5); for (const s of [-1, 1]) add(body, new T.ConeGeometry(.06, .22, 6), m, s * .11, 2.8, 1.4);
  for (let i = 0; i < 7; i++) add(body, BX(.07, .34, .24), d, 0, 2.62 - i * .14, 1.22 - i * .13, .5 - R(0, .4)); for (let i = 0; i < 7; i++) add(body, S(.15 - i * .012, 8, 6), d, 0, 1.82 - i * .05, -1.1 - i * .17);
  add(body, RB(.62, .12, .75), std('#6b3a20'), 0, 2.02, -.06); add(body, RB(.9, .5, .3), std('#5a3220'), 0, 1.75, -.62); add(body, TO(.19, .02, 5, 12), d, 0, 2.42, 1.78, 1.95 - Math.PI / 2);
  P.body = new T.Group(); P.body.add(bake(body)); g.add(P.body);
  for (const [x, z, o] of [[-.2, .68, 0], [.2, .68, .9], [-.2, -.72, 3.4], [.2, -.72, 4.2]]) { const u = new T.Group(), a = new T.Group(); u.position.set(x, 1.38, z); add(a, C(.17, .1, .72, 10), m, 0, -.32, 0); u.add(bake(a)); const v = new T.Group(), b = new T.Group(); v.position.y = -.68; add(b, C(.09, .065, .66, 10), m, 0, -.3, 0); add(b, C(.09, .11, .14, 10), d, 0, -.66, .02); v.add(bake(b)); u.add(v); P.body.add(u); P.legs.push([u, v, o, z > 0]); }
  g.userData.P = P; g.traverse(q => { if (q.isMesh) q.frustumCulled = false; }); return g;
}
export function gallop(h, t, speed) { // speed 0 = standing, 1 = flat out
  const P = h.userData.P, f = t * 13;
  P.body.position.y = Math.sin(f + 1) * .1 * speed; P.body.rotation.x = Math.sin(f) * .06 * speed;
  for (const [u, v, o, front] of P.legs) { const s = Math.sin(f + o); u.rotation.x = (front ? -.2 : .15) * speed - s * .85 * speed; v.rotation.x = speed * (front ? Math.max(0, Math.cos(f + o)) * 1.5 + .15 : Math.max(0, Math.cos(f + o)) * 1.1 + .2); }
}

/* ---------- the train ---------- */
export const ROOF = 3.82, CARZ = i => -11.2 - i * 7.6;
export function train() {
  const bk = std('#17191d', .75, .38), br = std('#d9a441', .95, .25), rd = std('#a3271a', .3, .45), wd = std('#5c2f1c', 0, .75), gn = std('#24433c', .2, .55), cr = std('#e3cfa0', 0, .7), root = new T.Group();
  const wheel = (g, x, y, z, r, c = rd) => { add(g, TO(r, .07), bk, x, y, z, 0, Math.PI / 2); add(g, C(.14, .14, .16, 10), br, x, y, z, 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) add(g, BX(.06, r * 2, .07), c, x, y, z, i * Math.PI / 5); };
  const g = new T.Group();
  add(g, C(.92, .92, 4.4, 32), bk, 0, 2.35, -.6, Math.PI / 2); for (const z of [1.3, .2, -.9, -2]) add(g, TO(.93, .045, 6, 36), br, 0, 2.35, z); add(g, C(.95, .95, .12, 32), bk, 0, 2.35, 1.65, Math.PI / 2); add(g, C(.78, .78, .1, 32), rd, 0, 2.35, 1.75, Math.PI / 2); add(g, TO(.8, .05, 6, 36), br, 0, 2.35, 1.77); add(g, S(.13, 12, 10), br, 0, 2.35, 1.85);
  add(g, C(.24, .28, .9), bk, 0, 3.6, 1.05); add(g, C(.62, .26, .62), bk, 0, 4.3, 1.05); add(g, C(.36, .62, .26), bk, 0, 4.74, 1.05); add(g, TO(.62, .05), br, 0, 4.6, 1.05, Math.PI / 2); for (const z of [-.15, -1.5]) { add(g, C(.3, .36, .5), br, 0, 3.4, z); add(g, S(.3, 18, 14), br, 0, 3.65, z); } add(g, C(.13, .24, .3), br, 0, 3.45, .5);
  add(g, RB(.74, .78, .6), rd, 0, 3.52, 1.75); add(g, C(.31, .31, .12), br, 0, 3.52, 2.07, Math.PI / 2); add(g, C(.26, .26, .1), glow('#fff0c0', 5), 0, 3.52, 2.12, Math.PI / 2);
  add(g, BX(2.1, .16, 6.4), rd, 0, 1.38, -.6); add(g, BX(2.2, .42, .24), rd, 0, 1.15, 2.5); for (let i = -5; i <= 5; i++) add(g, BX(.09, 1.25, .09), rd, i * .12, .62, 2.95, -.72, 0, i * .075); add(g, BX(2, .1, .12), rd, 0, .22, 3.25);
  for (const s of [-1, 1]) { wheel(g, s * .9, .5, 1.1, .42); wheel(g, s * .9, .5, 2.0, .42); add(g, C(.3, .3, .85), bk, s * 1.02, 1.0, 1.5, Math.PI / 2); add(g, RB(.12, 1.5, 1.9), gn, s * 1.1, 2.15, -3.6); add(g, BX(.12, 1.0, .14), gn, s * 1.1, 3.35, -2.75); add(g, BX(.12, 1.0, .14), gn, s * 1.1, 3.35, -4.45); }
  add(g, RB(2.7, .14, 2.6), rd, 0, 3.9, -3.6); add(g, BX(2.1, 2.2, .1), gn, 0, 2.5, -2.7); add(g, BX(2.1, .5, .1), glow('#ff9a40', 1.6), 0, 3.45, -2.72);
  add(g, RB(2.1, 1.3, 2.6), gn, 0, 1.9, -6.2); add(g, RB(1.9, .5, 2.4, .2), bk, 0, 2.6, -6.2); for (const s of [-1, 1]) for (const z of [-5.5, -6.9]) wheel(g, s * .9, .5, z, .46);
  const eng = new T.Group(); root.add(eng); eng.add(bake(g)); const drive = [];
  for (const z of [-.4, -2.3]) { const w = new T.Group(); for (const s of [-1, 1]) wheel(w, s * .95, 0, 0, .86); const b = bake(w); b.position.set(0, .98, z); eng.add(b); drive.push(b); }
  const rods = []; for (const s of [-1, 1]) { const r = new T.Group(); add(r, BX(.08, .12, 2.3), std('#b9bcc2', .9, .3)); const b = bake(r); b.position.set(s * 1.08, .8, -1.35); eng.add(b); rods.push(b); }
  const cars = [];
  for (let i = 0; i < 5; i++) {
    const c = new T.Group(), bd = i === 1 ? std('#8a2118', .1, .6) : i === 0 ? gn : i === 3 ? std('#6d5a2c', .1, .7) : wd;
    add(c, RB(2.45, 2.1, 7), bd, 0, 2.2, 0); add(c, RB(2.75, .18, 7.4), bk, 0, 3.42, 0); add(c, RB(1.7, .4, 6.9, .12), bk, 0, 3.62, 0); add(c, BX(2.5, .09, 7.02), cr, 0, 1.5, 0); add(c, BX(2.5, .09, 7.02), cr, 0, 3.05, 0); add(c, BX(.3, .2, 1), bk, 0, .9, 3.6);
    for (const s of [-1, 1]) { if (i === 0) { add(c, BX(.1, 1.7, 1.8), std('#2a2422', .6, .5), s * 1.24, 2.2, 0); for (let k = 0; k < 4; k++) add(c, BX(.12, .1, 1.9), br, s * 1.25, 1.6 + k * .4, 0); add(c, BX(.08, .3, .5), glow('#ffb050', 2), s * 1.22, 2.6, 2.4); } else for (let k = 0; k < 6; k++) add(c, BX(.08, .78, .62), glow('#ffb050', i === 1 ? 1.5 : 2.2), s * 1.22, 2.36, -2.75 + k * 1.1); for (const q of [-2.4, -1.5, 1.5, 2.4]) wheel(c, s * .9, .5, q, .44, bk); }
    const b = bake(c), h = new T.Group(); h.add(b); h.position.z = CARZ(i); root.add(h); cars.push(h);
  }
  return { root, eng, cars, drive, rods };
}

/* ---------- sky ---------- */
const GN = `float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+1.7;a*=.5;}return s;}`;
// Painted once into a cube texture, so it costs nothing while playing.
export function sky(ren, dir, cs, night) {
  const sc = new T.Scene(), m = new T.Mesh(new T.SphereGeometry(90, 48, 32), new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: col(cs[0]) }, b: { value: col(cs[1]) }, c: { value: col(cs[2]) }, e: { value: col(cs[3]) }, sd: { value: dir.clone().normalize() }, st: { value: night ? 1 : 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: GN + `varying vec3 d;uniform vec3 a,b,c,e,sd;uniform float st;void main(){vec3 q=normalize(d);float y=max(q.y,0.);vec3 k=mix(a,b,smoothstep(0.,.16,y));k=mix(k,c,smoothstep(.1,.38,y));k=mix(k,e,smoothstep(.32,.8,y));float s=max(dot(q,sd),0.);
    vec2 p=q.xz/(y+.09);float f=fbm(vec3(p.x*.55,p.y*1.5,2.));float cl=smoothstep(.47,.72,f)*smoothstep(.015,.12,y);vec3 lit=mix(c*.75,a*1.5,pow(s,3.)*.8+.2*smoothstep(.3,.0,y));k=mix(k,lit,cl*.8*(1.-st*.8));
    k+=(1.-st)*(a*pow(s,12.)*.5+vec3(1.,.85,.6)*smoothstep(.9975,.9988,s)*4.+vec3(1.,.8,.5)*pow(s,140.)*.7)+st*(vec3(.95,.95,1.)*smoothstep(.9985,.999,s)*2.4+vec3(.4,.5,.8)*pow(s,60.)*.35);
    vec3 g=q*170.;float z=h(floor(g));k+=vec3(1.,.93,.85)*step(.988,z)*smoothstep(.42,0.,length(fract(g)-.5))*st*smoothstep(.02,.3,y)*1.5;gl_FragColor=vec4(k,1.);}` }));
  sc.add(m); const rt = new T.WebGLCubeRenderTarget(1024, { type: T.HalfFloatType, generateMipmaps: false }), cc = new T.CubeCamera(.1, 200, rt), tm = ren.toneMapping; ren.toneMapping = T.NoToneMapping; cc.update(ren, sc); ren.toneMapping = tm; m.geometry.dispose(); m.material.dispose(); return rt;
}
export function environment(ren, back, light, dir) { const s = new T.Scene(); s.add(new T.Mesh(new T.SphereGeometry(40), new T.MeshBasicMaterial({ color: back, side: T.BackSide }))); const q = new T.Mesh(new T.SphereGeometry(8), new T.MeshBasicMaterial({ color: col(light).multiplyScalar(9) })); q.position.copy(dir).normalize().multiplyScalar(26); s.add(q); const p = new T.PMREMGenerator(ren), t = p.fromScene(s, .02).texture; p.dispose(); return t; }

/* ---------- smoke, sparks, dust ---------- */
export class Particles {
  constructor(n, additive) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ l: 0 })); const g = this.g = new T.BufferGeometry();
    for (const [k, s] of [['position', 3], ['c', 4], ['s', 2]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s).setUsage(T.DynamicDrawUsage));
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const blob = (X, Y, r, a) => { const q = x.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); if (additive) q.addColorStop(.3, `rgba(255,255,255,${a * .4})`); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); };
    if (additive) blob(64, 64, 64, 1); else for (let i = 0; i < 46; i++) { const a = R(0, 6.3), d = R(0, 34); blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, R(12, 28), .17); }
    this.m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending, uniforms: { t: { value: new T.CanvasTexture(c) }, h: { value: 800 } }, vertexShader: 'attribute vec4 c;attribute vec2 s;varying vec4 k;varying float r;uniform float h;void main(){k=c;r=s.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(500.,s.x*h/max(.1,-p.z));}',
      fragmentShader: 'uniform sampler2D t;varying vec4 k;varying float r;void main(){vec2 u=gl_PointCoord-.5;float a=cos(r),b=sin(r);u=mat2(a,-b,b,a)*u+.5;float w=texture2D(t,u).a;gl_FragColor=vec4(k.rgb,k.a*w);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; this.m.renderOrder = additive ? 3 : 2;
  }
  emit(o) { const q = this.p[this.i = (this.i + 1) % this.n]; Object.assign(q, { vx: 0, vy: 0, vz: 0, s0: 1, s1: 1, l: 1, a: 1, gr: 0, sc: 1, drag: 0 }, o); q.L = q.l; q.k = typeof o.col === 'string' ? (cols[o.col] ||= col(o.col)) : o.col; q.r = Math.random() * 6; q.rv = (Math.random() - .5) * .8; }
  update(dt, scroll) {
    const P = this.g.attributes.position.array, C = this.g.attributes.c.array, Z = this.g.attributes.s.array;
    for (let i = 0; i < this.n; i++) { const q = this.p[i]; if (q.l <= 0) { Z[i * 2] = 0; C[i * 4 + 3] = 0; continue; } q.l -= dt; q.vy -= q.gr * dt; const d = Math.exp(-q.drag * dt); q.vx *= d; q.vy *= d; q.vz *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.z += (q.vz - scroll * q.sc) * dt; if (q.gr && q.y < .05) { q.y = .05; q.vy *= -.3; } q.r += q.rv * dt; const f = Math.max(0, q.l / q.L); P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; const e = q.i || 1; C[i * 4] = q.k.r * e; C[i * 4 + 1] = q.k.g * e; C[i * 4 + 2] = q.k.b * e; C[i * 4 + 3] = q.a * Math.min(1, f * 1.6) * Math.min(1, (1 - f) * 12 + .2); Z[i * 2] = q.s0 + (q.s1 - q.s0) * (1 - f); Z[i * 2 + 1] = q.r; }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}
const cols = {};
