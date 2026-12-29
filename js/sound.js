// 音もすべて起動時に波形を計算し、遊び始める前に AudioBuffer として用意し終える。
const R = 22050, B = {};
let ctx, out, muted = false; const loops = {};
const rnd = () => Math.random() * 2 - 1;
function make(name, sec, fn, loop) {
  const n = Math.floor(sec * R), a = new Float32Array(n);
  fn(a, n);
  if (loop) { const x = Math.floor(R * .15); for (let i = 0; i < x; i++) { const k = i / x; a[i] = a[i] * k + a[n - x + i] * (1 - k); } }
  const len = loop ? n - Math.floor(R * .15) : n, b = new AudioBuffer({ length: len, sampleRate: R, numberOfChannels: 1 });
  b.copyToChannel(a.subarray(0, len), 0); B[name] = b;
}
// 簡単な帯域ノイズ（高域通過＋低域通過）
const band = (lo, hi) => { let l = 0, h = 0; return x => { l += (x - l) * hi; h += (l - h) * lo; return l - h; }; };
function pluck(a, t, f, g) {
  const n = Math.round(R / f), q = Array.from({ length: n }, rnd); let p = 0, s = Math.floor(t * R);
  for (let i = 0; i < R * 2.2 && s + i < a.length; i++) { const v = q[p]; q[p] = (v + q[(p + 1) % n]) * .4975; p = (p + 1) % n; a[s + i] += v * g; }
}
const tone = (a, t, f, d, g) => { const s = Math.floor(t * R); for (let i = 0; i < d * R && s + i < a.length; i++) a[s + i] += Math.sin(i / R * f * 6.283) * Math.exp(-i / R / d * 5) * g; };
const JOBS = [
  () => make('sizzle', 2.5, (a, n) => { const f = band(.25, .8); let c = 0; for (let i = 0; i < n; i++) { if (Math.random() < .0016) c = 1; c *= .994; a[i] = f(rnd()) * (.16 + c * .5); } }, 1),
  () => make('fire', 3, (a, n) => { const f = band(.004, .05); let c = 0; for (let i = 0; i < n; i++) { if (Math.random() < .0004) c = 1; c *= .985; a[i] = f(rnd()) * .7 + rnd() * c * .45; } }, 1),
  () => make('steam', 2.5, (a, n) => { const f = band(.1, .35); for (let i = 0; i < n; i++) a[i] = f(rnd()) * .4; }, 1),
  () => make('cut', .16, (a, n) => { const f = band(.2, .6); for (let i = 0; i < n; i++) a[i] = f(rnd()) * Math.sin(i / n * Math.PI) * .7; }),
  () => make('thud', .3, (a, n) => { tone(a, 0, 110, .2, .8); tone(a, 0, 190, .08, .4); for (let i = 0; i < 300; i++) a[i] += rnd() * .3 * (1 - i / 300); }),
  () => make('poke', .2, (a, n) => { const f = band(.05, .3); for (let i = 0; i < n; i++) a[i] = f(rnd()) * Math.exp(-i / 900) * .9; tone(a, .02, 320, .08, .3); }),
  () => make('flip', .4, (a, n) => { const f = band(.02, .16); for (let i = 0; i < n; i++) a[i] = f(rnd()) * Math.sin(i / n * Math.PI) ** 2 * 1.4; tone(a, .26, 420, .06, .3); }),
  () => make('fan', .35, (a, n) => { const f = band(.01, .08); for (let i = 0; i < n; i++) a[i] = f(rnd()) * Math.sin(i / n * Math.PI) ** 2 * 2.4; }),
  () => make('sauce', 1.5, (a, n) => { const f = band(.2, .75); for (let i = 0; i < n; i++) { const t = i / R; a[i] = f(rnd()) * Math.min(1, t * 9) * Math.exp(-t * 2.4) * 1.1; } tone(a, 0, 240, .14, .3); tone(a, .09, 330, .1, .2); }),
  () => make('great', 1.4, a => { [784, 988, 1175].forEach((f, i) => tone(a, i * .08, f, .9, .26)); }),
  () => make('good', .8, a => { [659, 784].forEach((f, i) => tone(a, i * .08, f, .6, .24)); }),
  () => make('miss', .5, a => { tone(a, 0, 220, .3, .4); tone(a, .1, 196, .3, .3); }),
  () => make('finish', 3.2, a => { [0, .28, .46].forEach(t => { tone(a, t, 82, .5, .75); tone(a, t, 130, .15, .3); }); [294, 392, 440, 587, 880].forEach((f, i) => pluck(a, .6 + i * .11, f, .34)); }),
  // 都節音階の琴
  () => make('music', 19.35, a => { const s = [294, 311, 392, 440, 466, 587, 622, 784]; const m = [3, -1, 4, 3, 2, -1, 1, 0, 2, -1, 3, 4, 5, -1, -1, 4, 3, -1, 5, 6, 5, -1, 4, 3, 2, 1, 0, -1, 0, -1, -1, -1]; m.forEach((k, i) => { if (k >= 0) pluck(a, i * .6, s[k], .3); if (i % 8 === 0) pluck(a, i * .6, 147, .3); }); }, 1),
];
export const count = JOBS.length;
export const build = i => { try { JOBS[i](); } catch { /* 音が使えない環境でも遊べる */ } };
// ブラウザの決まりで、音を出す許可は最初のタップで得る（波形はもう用意済み）
export function unlock() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = muted ? 0 : .8; out.connect(ctx.destination); loop('music', .22); } catch { return; } }
  wake();
}
function source(name, vol, repeat) {
  if (!ctx || !B[name]) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = B[name]; s.loop = repeat; g.gain.value = vol; s.connect(g).connect(out); s.start();
  return { s, g };
}
export const play = (name, vol = .6) => { source(name, vol, false); };
export function loop(name, vol) {
  if (!loops[name]) { if (!vol) return; loops[name] = source(name, 0, true); }
  loops[name]?.g.gain.setTargetAtTime(vol, ctx.currentTime, .12);
}
export const quiet = () => { for (const k in loops) if (k !== 'music') loop(k, 0); };
export function mute(v) { muted = v; if (out) out.gain.value = v ? 0 : .8; }
// 裏に回ったとき・ポーズ・広告の間は音を止める。理由がすべてなくなったら戻す
const holds = new Set();
function wake() { if (!ctx) return; if (holds.size) ctx.suspend(); else if (ctx.state !== 'running') ctx.resume(); }
export function hold(why, on) { if (on) holds.add(why); else holds.delete(why); wake(); }
document.addEventListener('visibilitychange', () => hold('hidden', document.hidden));
