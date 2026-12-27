// All sound is made on the fly: no audio files.
let ac, out, nb, chug, on = true, next = 0, scene = null;
export function wake() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = on ? .7 : 0; const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state !== 'running') ac.resume(); } catch (e) { ac = null; } }
export const mute = m => { on = !m; if (out) out.gain.value = on ? .7 : 0; };
export const sleep = () => { try { ac && ac.suspend(); } catch (e) {} };
function noise(t, d, f, g, type = 'bandpass', q = 1, f2) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .008); v.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b); b.connect(v); v.connect(out); s.start(t, Math.random() * .8); s.stop(t + d + .02); }
function tone(t, d, f, g, type = 'sine', f2) { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .01); v.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(v); v.connect(out); o.start(t); o.stop(t + d + .02); }
const go = f => (...a) => { if (ac && on && ac.state === 'running') f(ac.currentTime, ...a); };
export const sfx = {
  shot: go(t => { noise(t, .16, 1800, .5, 'lowpass', 1, 300); tone(t, .09, 190, .35, 'square', 60); noise(t + .05, .5, 900, .07, 'bandpass', .6, 300); }),
  boom: go(t => { noise(t, 1.5, 900, 1, 'lowpass', .7, 60); tone(t, .9, 90, .8, 'sine', 28); noise(t + .15, 1.4, 2600, .12, 'highpass', .5); }),
  whoosh: go(t => noise(t, .4, 500, .12, 'bandpass', 1.2, 1600)), click: go(t => { noise(t, .04, 3800, .35, 'bandpass', 6); tone(t, .05, 1500, .08, 'square'); }),
  thud: go(t => { noise(t, .3, 240, .6, 'lowpass'); tone(t, .2, 90, .4, 'sine', 45); }), hurt: go(t => { noise(t, .12, 700, .3, 'lowpass'); tone(t, .16, 150, .3, 'triangle', 70); }),
  brake: go(t => { for (const f of [2300, 3150]) tone(t, 1.7, f, .035, 'sawtooth', f * .8); noise(t, 1.7, 2600, .12, 'bandpass', 5); }),
  whistle: go(t => { for (const [a, d] of [[0, .5], [.65, 1.3]]) for (const f of [466, 587, 698]) tone(t + a, d, f * .98, .07, 'triangle', f); noise(t, 1.9, 1700, .05, 'bandpass', 2); }),
  tap: go(t => tone(t, .06, 420, .1, 'triangle', 300)), good: go(t => [392, 494, 587].forEach((f, i) => tone(t + i * .08, .3, f, .1, 'triangle'))), bad: go(t => [294, 233].forEach((f, i) => tone(t + i * .14, .4, f, .13, 'triangle'))), coin: go(t => [1320, 1760].forEach((f, i) => tone(t + i * .06, .25, f, .06, 'sine'))),
  toll: go(t => { tone(t, 2.6, 196, .16, 'sine'); tone(t, 2, 394, .06, 'sine'); }),
};
// Steady background: the train's beat, hooves, or the campfire.
export function bed(kind, speed = 1) {
  if (!ac || !on || ac.state !== 'running') return; const t = ac.currentTime; if (scene !== kind) { scene = kind; next = t; }
  if (next < t - .3) next = t;
  while (next < t + .12) {
    if (kind === 'train') { const g = .3 + .7 * speed; for (let i = 0; i < 4; i++) noise(next + i * .115, .1, i ? 300 : 210, (i ? .085 : .17) * g, 'lowpass', 1); for (const h of [0, .1, .19, .33]) noise(next + h, .045, 160, .1 * g, 'lowpass', 2); noise(next, .5, 480, .02, 'bandpass', .5); next += .46 / Math.max(.35, speed); }
    else if (kind === 'camp') { noise(next, .03 + Math.random() * .05, 1200 + Math.random() * 2600, .03 + Math.random() * .07, 'bandpass', 3); if (Math.random() < .16) tone(next, .06, 4200, .008, 'sine'); next += .06 + Math.random() * .3; }
    else next += .5;
  }
}
