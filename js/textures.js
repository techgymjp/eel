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

// 身：背骨の跡から W 字に走る筋節。間隔も深さも不ぞろいで、ところどころ身割れする
export function fleshHeight(u, v) {
  const a = Math.abs(v), side = v < 0 ? 40 : 0;
  const warp = (fbm(u * 13 + side, v * 3 + 9, 3) - .47) * 2.1;
  const p = u * 58 + (a * 4.6 - 3.4 * a * a) + warp, c = Math.floor(p), f = p - c;
  const deep = .35 + .65 * at(c + 300, v < 0 ? 7 : 19);            // 節ごとの溝の深さ
  const seg = 1 - deep * (Math.exp(-f * 9) + Math.exp(-(1 - f) * 16)) * (.55 + .9 * noise(u * 34 + side, v * 11));
  const flake = noise(p * 5.5, v * 9 + c * 3.7), fiber = noise(p * 13, v * 34);
  const groove = 1 - Math.exp(-((a * 30) ** 2)) * .6;
  return sat((.12 + .52 * seg + .17 * flake + .1 * fiber + .16 * fbm(u * 40, v * 14, 3)) * groove);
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
    // A=焦げの出やすさ。縁と盛り上がった節に、ちぎれた形で集まる
    const e = Math.abs(v), q = fbm(u * 34 + fbm(u * 60, v * 20, 2) * 2.5, v * 11 + 50, 4);
    D[i * 4 + 3] = sat(q * .95 + H[i] * .22 + ss(.62, 1, e) * .34 - .2) * 255;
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
// たくあんの切り口：中心の筋と、しみた濃淡
export function pickle(n) {
  const D = new Uint8Array(n * n * 4);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const a = x / n * 2 - 1, b = y / n * 2 - 1, r = Math.hypot(a, b), g = sat(.78 + .3 * fbm(x / 9, y / 9, 3) - .2 * ss(.8, 1, r) + .08 * noise(Math.atan2(b, a) * 14 + 60, r * 4));
    D[i] = 255 * Math.min(1, g + .06); D[i + 1] = 245 * g; D[i + 2] = 200 * g; D[i + 3] = 255;
  }
  return tex(D, n, n, true);
}
