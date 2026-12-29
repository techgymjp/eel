// 画像ファイルを使わず、質感のもとになるテクスチャを起動時に計算で作る。
import * as THREE from '../vendor/three.module.min.js';

const P = new Float32Array(65536);
{ let s = 20260725; for (let i = 0; i < P.length; i++) { s = (s * 16807) % 2147483647; P[i] = s / 2147483647; } }
const at = (x, y) => P[((y & 255) << 8) | (x & 255)];
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j;
  f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
  return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g;
}
export const fbm = (x, y, n = 4) => { let v = 0, a = .5; for (; n--; a /= 2, x = x * 2.03 + 7, y = y * 2.03 + 3) v += a * noise(x, y); return v; };
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const ss = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); };

// 身の断面：中央は腹の平らなくぼみ、その両側に二本ずつ身の帯が並ぶ
export function bands(a) {
  const hump = (c, w) => Math.max(0, 1 - Math.abs((a - c) / w) ** 2.6);
  return Math.max(.42 * hump(0, .23), hump(.42, .2), .86 * hump(.8, .2));
}
export const seam = a => Math.exp(-(((a - .225) / .022) ** 2)) + .8 * Math.exp(-(((a - .61) / .018) ** 2)) + .5 * Math.exp(-((a / .012) ** 2));
// 帯は定規で引いたようには並ばない
export const wander = (u, s) => { const a = Math.abs(s); return a + (fbm(u * 5 + (s < 0 ? 20 : 0), 3, 2) - .375) * .2 * a * (1 - a) * 3; };
// 身の表面：横に走る細かな筋節と、脂とタレが泡立って固まった粒立ち
export function fleshHeight(u, v) {
  const a = wander(u, v), side = v < 0 ? 40 : 0, mid = 1 - ss(.16, .24, a);
  const warp = (fbm(u * 15 + side, v * 3.2 + 9, 3) - .47) * 3;
  const p = u * 92 + (a * 6.5 - 4.6 * a * a) + warp, f = p - Math.floor(p);
  const seg = Math.pow(Math.sin(Math.PI * Math.pow(f, .8)), .75) * (.35 + .65 * noise(p * .9 + side, v * 6));
  const w = fbm(u * 70, v * 24, 2) * 1.6, grain = 1 - Math.abs(noise(u * 200 + w, v * 66 + w) * 2 - 1), fine = noise(u * 560, v * 190);
  const lump = fbm(u * 34 + side, v * 11, 3);
  return sat((.02 + (.34 - .2 * mid) * seg + (.27 - .1 * mid) * grain + .06 * fine + .4 * lump) * (1 - .5 * Math.min(1, seam(a + (noise(u * 40, side) - .5) * .03))));
}
// 皮：細かなちぢみと、炙られてできる気泡
export function skinHeight(u, v) {
  const b = fbm(u * 60, v * 20, 3), w = noise(u * 230, v * 22);
  return sat(.3 + .7 * ss(.48, .8, b) + .2 * w - .1);
}
function tex(data, w, h, srgb) {
  const t = new THREE.DataTexture(data, w, h);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
// data: R=高さ G=大きな焼きムラ B=細かな粒 A=焦げの出やすさ / normal: 高さから求めた法線
export function surface(hf, w, h, bump) {
  const H = new Float32Array(w * h), D = new Uint8Array(w * h * 4), N = new Uint8Array(w * h * 4);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const u = x / w, v = y / h * 2 - 1;
    H[i] = hf(u, v);
    D[i * 4] = H[i] * 255; D[i * 4 + 1] = sat(fbm(u * 11 + 31, v * 4 + 4, 5) * 1.7 - .32) * 255;
    D[i * 4 + 2] = noise(u * 190, v * 64) * 255; 
    // A=焦げの出やすさ。帯の境目と縁、粒の頂から焦げていく
    const e = wander(u, v), q = fbm(u * 26, v * 9 + 50, 4), fine = fbm(u * 130, v * 44, 3);
    D[i * 4 + 3] = sat((q - .47) * 1.15 + (H[i] - .38) * .55 + (fine - .47) * .8 + ss(.86, 1, e) * .42 + Math.min(1, seam(e + (noise(u * 40, v < 0 ? 40 : 0) - .5) * .03)) * .2 + .27) * 255;
  }
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const l = H[y * w + (x ? x - 1 : 0)], r = H[y * w + Math.min(w - 1, x + 1)], d = H[(y ? y - 1 : 0) * w + x], t = H[Math.min(h - 1, y + 1) * w + x];
    const nx = (l - r) * bump * w / 1024, ny = (d - t) * bump * w / 1024, q = 127 / Math.hypot(nx, ny, 1);
    N[i * 4] = 128 + nx * q; N[i * 4 + 1] = 128 + ny * q; N[i * 4 + 2] = 128 + q; N[i * 4 + 3] = 255;
  }
  return { data: tex(D, w, h), normal: tex(N, w, h) };
}
export function wood(size, dark, light, rings) {
  const D = new Uint8Array(size * size * 4);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const u = x / size, v = y / size, w = v * rings + fbm(u * 2, v * 6, 3) * 2.2;
    const f = w - Math.floor(w), pore = ss(.74, .9, noise(u * 22, v * 330)) * .3, g = sat(.62 * (1 - ss(.3, 1, f) * .6) + .26 * noise(u * 9, v * 240) + .22 * fbm(u * 5, v * 30, 3) - pore);
    for (let k = 0; k < 3; k++) D[i + k] = dark[k] + (light[k] - dark[k]) * g;
    D[i + 3] = 255;
  }
  return tex(D, size, size, true);
}
export function ash(size) {
  const D = new Uint8Array(size * size * 4);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    D[i] = sat(fbm(x / size * 9, y / size * 9, 4) * 1.5 - .25) * 255; D[i + 1] = noise(x / size * 60, y / size * 60) * 255; D[i + 3] = 255;
  }
  return tex(D, size, size);
}
// たくあんの切り口：芯は淡く、放射状の繊維が走り、皮の近くは濃く透ける
export function pickle(n) {
  const D = new Uint8Array(n * n * 4);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const a = x / n * 2 - 1, b = y / n * 2 - 1, q = Math.hypot(a, b), t = Math.atan2(b, a), c = Math.cos(t), s = Math.sin(t);
    const ray = noise(c * 17 + 40, s * 17 + 40 + q * 1.4) * .6 + noise(c * 38 + 90, s * 38 + 90 + q * 3) * .4, f = ss(.5, .85, ray) * ss(.05, .3, q) * (1 - ss(.78, .9, q)), cloud = fbm(a * 3 + 9, b * 3 + 9, 3), skin = ss(.8, .96, q), ring = Math.exp(-(((q - .8) / .03) ** 2));
    D[i] = 255 * sat(.965 + f * .03 - skin * .05); D[i + 1] = 255 * sat(.80 + f * .10 + (cloud - .45) * .10 - skin * .13 + ring * .03); D[i + 2] = 255 * sat(.20 + f * .28 + (cloud - .45) * .2 - skin * .14 + ring * .08); D[i + 3] = 255;
  }
  return tex(D, n, n, true);
}
