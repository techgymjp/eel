import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import * as R from '../js/rules.js';
import { LANGS, detect } from '../js/i18n.js';

test('下の面だけが焼け、火が強いほど早い', () => {
  const run = heat => { const c = R.newCook(); c.heat = heat; R.cook(c, 1); return c.d; };
  assert.equal(run(60)[0], 0); assert.ok(run(90)[1] > run(60)[1] && run(60)[1] > run(30)[1]);
});
test('タレは焼きつけてから、三回まで', () => {
  const c = R.newCook(); assert.ok(R.dip(c)); assert.equal(R.dip(c), false);
  for (let i = 0; i < 2; i++) { R.cook(c, R.WET); assert.ok(R.dip(c)); }
  R.cook(c, R.WET); assert.equal(R.dip(c), false); assert.equal(c.tare, 3);
});
test('ねらいの焼き加減で満点、外れやタレ不足で減点', () => {
  const z = R.STYLES.kanto.final, c = d => ({ ...R.newCook(), d, tare: 3 });
  assert.equal(R.cookScore(c([80, 85]), z, 3), 100);
  assert.ok(R.cookScore(c([80, 125]), z, 3) < 70);
  assert.equal(R.cookScore({ ...c([80, 85]), tare: 1 }, z, 3), 60);
  assert.equal(R.aimScore(.01, .03, .3), 100); assert.equal(R.aimScore(-.5, .03, .3), 0);
});
test('蒸しは関東風だけ。点数は 0〜100', () => {
  assert.ok(R.STYLES.kanto.stages.includes('steam')); assert.ok(!R.STYLES.kansai.stages.includes('steam'));
  for (const s of Object.values(R.STYLES)) for (const v of [0, 100]) assert.equal(R.total(Object.fromEntries(s.stages.map(k => [k, v]))), v);
});
test('20 言語すべてに同じ項目と差し込みがそろっている', () => {
  const read = l => JSON.parse(fs.readFileSync(new URL(`../lang/${l}.json`, import.meta.url))), ja = read('ja'), titles = new Set();
  assert.equal(LANGS.length, 20);
  for (const [l] of LANGS) {
    const t = read(l); assert.deepEqual(Object.keys(t), Object.keys(ja), l); titles.add(t.title);
    for (const k in t) assert.ok(t[k].trim(), l + k);
    for (const p of ['{style}', '{score}', '{rank}']) assert.ok(t.shareText.includes(p), l + p);
  }
  assert.equal(titles.size, 20);
});
test('言語の自動判定', () => {
  assert.equal(detect(null, ['pt-BR']), 'pt'); assert.equal(detect(null, ['zh-TW']), 'zh-Hant');
  assert.equal(detect('ur', ['en']), 'ur'); assert.equal(detect(null, ['sv']), 'en');
});

test('焼きつけてから重ねると高得点。生焼けのまま重ねたり上げたりすると減点', () => {
  const run = wait => { const c = { ...R.newCook(), d: [60, 60], heat: 70 }; for (let i = 0; i < 3; i++) { assert.ok(R.dip(c)); for (let t = 0; t < wait; t += .05) { c.heat = 70; R.cook(c, .05); } R.flip(c); } c.d = [85, 85]; return R.cookScore(c, R.STYLES.kanto.final, 3); };
  assert.equal(run(2.6), 100); assert.ok(run(1.05) <= 82, run(1.05)); assert.ok(run(1.05) > 50);
});
test('ふつうに焼き終えた白焼きから、3回とも焼きつけても帯に収まる', () => {
  for (const k of ['kanto', 'kansai']) { const s = R.STYLES[k], m = (s.white[0] + s.white[1]) / 2, c = { ...R.newCook(), d: k === 'kanto' ? [m * .88, m * .9] : [m, m] };
    for (let i = 0; i < 3; i++) { R.dip(c); for (let half = 0; half < 2; half++) { while (c.set < (half + 1) / 2) { if (c.heat < 60) R.fan(c); R.cook(c, .02); } R.flip(c); } while (c.wet > 0) R.cook(c, .02); }
    assert.equal(R.cookScore(c, s.final, 3), 100, k + JSON.stringify(c)); }
});
