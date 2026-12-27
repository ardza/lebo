// Clatterdeep drawings: parts, dice, beasts and backdrops as inline SVG.
(function (root) {
'use strict';
const R = '#ef5b3c', Rd = '#b83a24', Y = '#ffc53d', Yd = '#d9912a', T = '#35b3a2', Td = '#1f7f78', B = '#5b8def', Bd = '#345fb8', P = '#f78fb0', Pd = '#cf5f86', W = '#fff4dc', Wd = '#e2cba0', K = '#241527', S = '#c3ccd6', Sd = '#8792a3', N = '#a8693f', Nd = '#7a4527', G = '#9ccc4f', Gd = '#64963a';
const c = (x, y, r, f, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
const e = (x, y, a, b, f, o = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${o}/>`;
const r = (x, y, w, h, f, q = 0, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" ${o}/>`;
const p = (d, f, o = '') => `<path d="${d}" fill="${f}" ${o}/>`;
const l = (d, s, w = 4, o = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
const eye = (x, y, q, dx = 0, dy = -1) => c(x, y, q, W) + c(x + dx * q * .35, y + dy * q * .35, q * .55, K) + c(x + dx * q * .35 - q * .2, y + dy * q * .35 - q * .25, q * .18, '#fff');

const ramp = r(29, 40, 6, 18, Nd) + p('M6 20 L12 14 L60 46 L56 54Z', N) + p('M6 20 L12 14 L60 46 L58 49 L10 18Z', '#cf8c58') + c(32, 36, 3.4, Y) + l('M14 30 l0 12 M14 42 l-4 -4 M14 42 l4 -4', 'none');
const PART = {
  rampR: ramp, rampL: `<g transform="matrix(-1 0 0 1 64 0)">${ramp}</g>`,
  bell: r(29, 6, 6, 8, Sd, 2) + p('M12 46 C18 40 14 14 32 12 C50 14 46 40 52 46Z', Y) + p('M32 12 C50 14 46 40 52 46 L38 46 C42 34 40 18 32 12Z', Yd) + r(9, 44, 46, 7, Y, 3.5) + c(32, 54, 5, R) + l('M22 24 q2 -5 5 -6', '#fff', 3),
  wedge: p('M32 8 L56 54 L8 54Z', S) + p('M32 8 L56 54 L32 54Z', Sd) + r(6, 50, 52, 8, R, 3) + c(14, 54, 2, W) + c(50, 54, 2, W),
  hen: p('M10 34 C10 24 18 26 24 30 C30 32 34 26 36 18 C38 10 50 10 52 18 C54 24 52 28 52 34 C52 48 42 54 30 54 C18 54 10 46 10 34Z', W) + p('M20 34 C24 46 38 46 42 34 C36 38 28 38 20 34Z', Wd) + p('M38 12 q2 -8 5 -2 q4 -6 5 1 q4 -1 2 5Z', R) + p('M53 20 l8 3 l-8 4Z', Y) + c(47, 20, 2.6, K) + p('M52 27 q4 4 0 7 q-3 -3 0 -7Z', R) + l('M26 54 v5 M36 54 v5', Yd, 3) ,
  spring: r(8, 8, 48, 9, R, 4) + r(8, 13, 48, 4, Rd, 2) + l('M18 20 L46 25 L18 31 L46 36 L18 42 L46 47', S, 5) + r(12, 50, 40, 8, Nd, 3),
  brolly: l('M32 12 V50 q0 7 -7 7 q-5 0 -5 -5', Nd, 4) + p('M4 36 C6 16 20 8 32 8 C44 8 58 16 60 36 Q53 30 46 36 Q39 30 32 36 Q25 30 18 36 Q11 30 4 36Z', B) + p('M18 36 C18 22 26 10 32 8 C38 10 46 22 46 36 Q39 30 32 36 Q25 30 18 36Z', W),
  cog: (() => { let t = ''; for (let i = 0; i < 8; i++) t += `<rect x="26" y="4" width="12" height="14" rx="3" fill="${T}" transform="rotate(${i * 45} 32 32)"/>`; return t + c(32, 32, 21, T) + c(32, 32, 12, Td) + c(32, 32, 6, W); })(),
  magnet: p('M10 10 h14 v22 a8 8 0 0 0 16 0 V10 h14 v22 a22 22 0 0 1 -44 0Z', R) + r(10, 8, 14, 12, S) + r(40, 8, 14, 12, S) + l('M4 6 l3 3 M60 6 l-3 3 M32 4 v5', Y, 3),
  odd: p('M8 36 C16 38 22 34 24 28 C20 14 32 6 41 10 C51 14 50 26 44 31 C56 34 58 44 52 50 C46 57 20 58 13 50 C9 46 8 42 8 36Z', Y) + p('M20 42 q12 10 24 0 q-2 12 -14 11 q-9 -1 -10 -11Z', Yd) + p('M47 17 q12 0 13 5 q-6 5 -14 2Z', R) + c(39, 17, 3, K),
  match: l('M20 58 L34 26', Wd, 6) + p('M38 4 C52 16 50 32 38 34 C26 34 22 24 30 16 C32 20 35 20 36 17 C38 13 38 8 38 4Z', R) + p('M38 16 C44 22 44 30 38 31 C32 31 31 26 34 22 C36 24 38 20 38 16Z', Y),
  press: r(8, 50, 48, 9, Sd, 3) + r(10, 10, 7, 42, Sd, 2) + r(47, 10, 7, 42, Sd, 2) + r(6, 6, 52, 10, R, 4) + r(28, 14, 8, 14, S) + r(18, 26, 28, 12, Y, 3) + l('M25 43 l6 6 M31 43 l-6 6', W, 3) + p('M35 44 h5 v2 l-4 3 h4', 'none', `stroke="${W}" stroke-width="2.4"`),
  stilts: l('M20 26 L14 58 M44 26 L50 58', N, 6) + r(12, 40, 12, 5, Nd, 2) + r(40, 40, 12, 5, Nd, 2) + r(12, 12, 40, 16, P, 6) + r(12, 22, 40, 6, Pd, 3),
  snow: c(32, 34, 23, '#dff1fb') + p('M50 20 A23 23 0 0 1 16 50 A26 26 0 0 0 50 20Z', '#a9cfe6') + c(24, 24, 4, '#fff') + l('M32 28 v12 M27 31 l10 6 M37 31 l-10 6', '#7fb3d6', 3),
};
const icon = (id, o = '') => `<svg viewBox="0 0 64 64" ${o}>${PART[id] || ''}</svg>`;

/* dice: the outline tells you how many sides it has */
const SHAPE = { 4: 'M32 5 L61 55 Q62 59 57 59 L7 59 Q2 59 3 55Z', 6: 'M14 5 H50 Q59 5 59 14 V50 Q59 59 50 59 H14 Q5 59 5 50 V14 Q5 5 14 5Z', 8: 'M32 2 L60 29 Q63 32 60 35 L32 62 L4 35 Q1 32 4 29Z', 10: 'M32 3 L61 26 L50 59 L14 59 L3 26Z', 12: 'M32 2 L58 17 V47 L32 62 L6 47 V17Z', 20: 'M32 1 L50 7 L62 23 V41 L50 57 L32 63 L14 57 L2 41 V23 L14 7Z' };
const PIPS = { 1: [[32, 32]], 2: [[20, 20], [44, 44]], 3: [[19, 19], [32, 32], [45, 45]], 4: [[20, 20], [44, 20], [20, 44], [44, 44]], 5: [[19, 19], [45, 19], [32, 32], [19, 45], [45, 45]], 6: [[20, 17], [44, 17], [20, 32], [44, 32], [20, 47], [44, 47]] };
const DK = { plain: [W, Wd, K], ember: [R, Rd, W], lead: ['#7e8aa0', '#566078', W], rubber: [P, Pd, K], lucky: [G, Gd, K], gold: [Y, Yd, K] };
function die(v, s = 6, k = 'plain', o = '') {
  const [a, b, ink] = DK[k], face = s === 6 && v <= 6 ? PIPS[v].map(q => c(q[0], q[1], 5.4, ink)).join('') : `<text x="32" y="${s === 4 ? 51 : 43}" text-anchor="middle" font-family="Londrina Solid" font-weight="900" font-size="${v > 99 ? 24 : 33}" fill="${ink}">${v}</text>`;
  return `<svg viewBox="0 0 64 68" ${o}><path d="${SHAPE[s]}" fill="${b}" transform="translate(0 5)"/><path d="${SHAPE[s]}" fill="${a}"/>${face}</svg>`;
}

/* beasts fill a 360 x 190 pit, looking up */
const BEAST = {
  grumbler: () => {
    const wart = [[70, 96, 9], [98, 70, 6], [286, 92, 8], [262, 66, 6], [48, 130, 7], [312, 134, 7]].map(q => c(q[0], q[1], q[2], '#6d9b33') + c(q[0] - 2, q[1] - 2, q[2] * .5, '#b7dc62')).join('');
    return p('M-6 192 C-4 158 26 150 52 164 L40 192Z M366 192 C364 158 334 150 308 164 L320 192Z', '#5b8a2e') + p('M8 192 C2 112 70 52 180 52 C290 52 358 112 352 192Z', '#8dbb42') + p('M180 52 C290 52 358 112 352 192 L300 192 C318 120 260 62 180 52Z', '#6d9b33') + wart
      + c(106, 52, 34, '#8dbb42') + c(254, 52, 34, '#6d9b33') + eye(106, 48, 25, .3, -.9) + eye(254, 48, 25, -.3, -.9)
      + p('M78 40 Q106 18 136 44 L134 34 Q106 8 76 30Z', '#5b8a2e') + p('M282 40 Q254 18 224 44 L226 34 Q254 8 284 30Z', '#4b7526')
      + p('M54 124 C110 96 250 96 306 124 C290 178 236 186 180 186 C124 186 70 178 54 124Z', '#4a1f33') + p('M104 160 C130 132 230 132 256 160 C240 184 210 186 180 186 C150 186 120 184 104 160Z', P) + l('M180 146 V178', Pd, 4)
      + [84, 116, 238, 270].map((x, i) => p(`M${x} ${i === 0 || i === 3 ? 113 : 106} l18 0 l-9 20Z`, W)).join('') + c(166, 88, 3.5, '#5b8a2e') + c(194, 88, 3.5, '#5b8a2e');
  },
  weaver: () => {
    const leg = (x1, y1, x2, y2, x3, y3) => l(`M${x1} ${y1} Q${x2} ${y2} ${x3} ${y3}`, '#5a1f3f', 13) + l(`M${x1} ${y1} Q${x2} ${y2} ${x3} ${y3}`, '#8c3560', 6) + c(x3, y3, 6, '#ffc7a1');
    const L = [[120, 130, 40, 40, 14, 118], [116, 146, 30, 90, 4, 176], [136, 116, 84, 4, 50, 58], [130, 160, 74, 130, 52, 188]];
    return L.map(q => leg(...q)).join('') + L.map(q => leg(...q.map((v, i) => i % 2 ? v : 360 - v))).join('')
      + e(180, 122, 84, 72, '#8c3560') + p('M180 50 C240 50 264 90 264 122 C264 166 230 192 190 194 C240 160 240 90 180 50Z', '#6d2549')
      + p('M150 62 q30 -14 60 0 l-12 16 h-36Z M162 84 h36 l-10 12 h-16Z', '#ffc7a1')
      + eye(150, 124, 21, .3, -.9) + eye(210, 124, 21, -.3, -.9) + eye(112, 108, 10, 0, -1) + eye(248, 108, 10, 0, -1) + eye(136, 90, 7, 0, -1) + eye(224, 90, 7, 0, -1)
      + p('M146 158 Q180 178 214 158 Q206 186 180 186 Q154 186 146 158Z', '#33101f') + p('M158 163 l9 18 l8 -14Z M202 163 l-9 18 l-8 -14Z', W);
  },
};
const beast = id => `<svg viewBox="0 0 360 192" preserveAspectRatio="xMidYMax meet">${BEAST[id]()}</svg>`;

root.ART = { icon, die, beast, eye, c, e, r, p, l, col: { R, Rd, Y, Yd, T, Td, B, Bd, P, Pd, W, Wd, K, S, Sd, N, Nd, G, Gd } };
})(this);
