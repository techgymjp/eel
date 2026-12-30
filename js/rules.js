// 採点と焼きのルール。DOM にも three.js にも触れないので node でテストできる。
export const STYLES = {
  // 関東：背開き → 半分に切って並べ竹串 → 軽く白焼き → 蒸し → タレ焼き → 重箱へ
  kanto: { stages: ['fillet', 'skewer', 'grill', 'steam', 'glaze', 'plate'], pieces: [[0, .5], [.5, 1]], skewers: 4, white: [42, 62], final: [72, 94] },
  // 関西：腹開き → 長いまま金串 → 蒸さずにじっくり地焼き → タレ焼き → 切り分け
  kansai: { stages: ['fillet', 'skewer', 'grill', 'glaze', 'plate'], pieces: [[0, 1]], skewers: 5, white: [54, 74], final: [76, 100] },
};
export const WEIGHT = { fillet: 1, skewer: 1, grill: 2, steam: 1, glaze: 3, plate: 1 };
export const COATS = 3, WET = 1, SET = 18, RAW = 12, BURNT = 118, TENDER = [64, 80];

export const newCook = () => ({ d: [0, 0], down: 1, tare: 0, wet: 0, set: 1, raw: 0, heat: 60 }); // d[0]=身 d[1]=皮。set=いまのタレの焼きつき具合 raw=生焼けのまま重ねた量
export const rate = heat => 6.5 * Math.pow(heat / 60, 1.3) * (heat > 82 ? 1.4 : 1);

export function cook(c, dt) {
  c.heat = Math.max(15, c.heat - 3 * dt);
  c.d[c.down] = Math.min(140, c.d[c.down] + rate(c.heat) * dt);
  c.set = Math.min(1, c.set + rate(c.heat) * dt / SET); // 火が強いほど早く焼きつく
  c.wet = Math.max(0, c.wet - dt);
}
export const fan = c => { c.heat = Math.min(100, c.heat + 9); };
export const flip = c => { c.down = 1 - c.down; };
export function dip(c) {
  if (c.wet > 0 || c.tare >= COATS) return false;
  c.raw += 1 - c.set; c.set = 0; c.tare++; c.wet = WET;
  return true;
}
const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
// ねらいの幅に入れば満点。外れた分だけ減点
export const zone = (v, [lo, hi], k = 3) => clamp(100 - k * Math.max(lo - v, v - hi, 0));
export const cookScore = (c, z, coats = 0) =>
  clamp((zone(c.d[0], z) + zone(c.d[1], z)) / 2 - Math.max(0, coats - c.tare) * 20 - (coats ? (c.raw + 1 - c.set) * RAW : 0));
// 位置合わせ。free までの誤差は満点、max で 0 点
export const aimScore = (err, free, max) => clamp(100 * (1 - (Math.abs(err) - free) / (max - free)));
export const mean = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
export function total(scores) {
  let s = 0, w = 0;
  for (const k in scores) { s += scores[k] * WEIGHT[k]; w += WEIGHT[k]; }
  return w ? Math.round(s / w) : 0;
}
export const rank = t => t >= 90 ? 3 : t >= 75 ? 2 : t >= 50 ? 1 : 0;
export const word = s => s >= 85 ? 'great' : s >= 55 ? 'good' : 'miss';
