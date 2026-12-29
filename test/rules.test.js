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
