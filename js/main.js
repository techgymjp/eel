// 起動、画面の切り替え、操作、多言語、シェア
import * as R from './rules.js';
import * as S from './sound.js';
import * as Ads from './ads.js';
import { LANGS, detect, load } from './i18n.js';

const $ = i => document.getElementById(i), q = new URLSearchParams(location.search);
const URL_WEB = 'https://techgymjp.github.io/eel/';
// アプリ（Capacitor）なら native。バンドラーなしで window.Capacitor.Plugins から機能を呼ぶ
const native = !!window.Capacitor?.isNativePlatform?.(), plug = native ? window.Capacitor.Plugins : {};
const REDO_MAX = 3, REDO_BELOW = 75, REDO_SEC = 8; // やり直し：1回の調理で3回まで、75点未満の工程で、8秒間だけ案内
const mobile = native || !matchMedia('(hover:hover) and (pointer:fine)').matches;
const low = q.get('q') ? q.get('q') === 'low' : mobile;
const store = { get: k => { try { return localStorage.getItem('eel-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('eel-' + k, v); } catch { /* 保存できなくても遊べる */ } } };
let T = {}, lang, game, stage, last, style = 'kanto', now, redos = 0, gating = false;

async function setLang(l) {
  T = await load(l); lang = l; store.set('lang', l);
  document.documentElement.lang = l; document.documentElement.dir = l === 'ar' || l === 'ur' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T[e.dataset.t]; });
  document.title = T.title; $('mute').ariaLabel = T.sound; $('pausebtn').ariaLabel = T.pause; guide(); if (last) result();
}
function guide() {
  const items = [[T.kanto, T.kantoD], [T.kansai, T.kansaiD], [T.s_fillet, `${T.h_pin} ${T.h_back} / ${T.h_belly} ${T.h_bone}`], [T.s_skewer, T.h_skewer], [T.s_grill, T.h_grill], [`${T.s_steam} (${T.kanto})`, T.h_steam], [T.s_glaze, `${T.h_dip} / ${T.h_pour} ${T.h_set}`], [T.s_plate, `${T.h_drop} / ${T.h_cut}`]];
  if (!mobile) items.push([T.keys, `Space: ${T.k_tap} · F: ${T.b_flip} · A: ${T.b_fan} · T: ${T.b_sauce} · Enter: ${T.b_done}`]);
  $('guidebody').replaceChildren(...items.map(([h, p]) => { const d = document.createElement('div'), a = document.createElement('h3'), b = document.createElement('p'); a.textContent = h; b.textContent = p; d.append(a, b); return d; }));
  if (native) { // アプリだけ：プライバシーポリシー、広告の設定（EU など）、バージョン
    const d = document.createElement('div'), a = document.createElement('a'), v = document.createElement('small'); d.className = 'about';
    a.href = lang === 'ja' ? 'https://techgym.jp/privacy-policy/' : 'https://techgym.jp/privacy-policy-en/'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = T.privacy; v.textContent = window.APP_VERSION || ''; d.append(a);
    if (Ads.needsPrivacy()) { const b = document.createElement('button'); b.textContent = T.adset; b.onclick = Ads.privacyOptions; d.append(b); }
    d.append(v); $('guidebody').append(d);
  }
}
function screen(id) { now = id; for (const s of ['load', 'title', 'styles', 'guide', 'hud', 'pause', 'result']) $(s).hidden = s !== id; $('corner').hidden = ['load', 'guide', 'pause'].includes(id); $('pausebtn').hidden = id !== 'hud'; Ads.setBanner(['title', 'guide', 'pause', 'result'].includes(id)); }

const bars = [];
const ui = {
  space: [.25, .22], lift: native ? .06 : 0,
  stage(n, i, all) { $('sname').textContent = T['s_' + n]; $('steps').innerHTML = Array.from({ length: all }, (_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join(''); ui.help(null); ui.buttons(null); ui.gauges(null); ui.coats(null); },
  help(k) { $('help').textContent = k ? T[k] : ''; },
  pop(k) { const p = $('pop'); p.textContent = T['p_' + k]; p.className = ''; void p.offsetWidth; p.className = 'go ' + k; },
  buttons(list) {
    $('btns').replaceChildren(...(list || []).map(b => { const e = document.createElement('button'); e.className = b; e.textContent = T[b]; e.dataset.b = b; e.addEventListener('click', v => { if (v.detail === 0) press(e); }); return e; })); // detail 0 はキーボードや読み上げからの操作
  },
  gauges(list) {
    const g = $('gauges'); if (!list) { g.replaceChildren(); bars.length = 0; return; }
    if (bars.length !== list.length) { g.replaceChildren(...list.map((x, i) => { const d = document.createElement('div'), s = document.createElement('span'), m = document.createElement('em'), z = document.createElement('b'), f = document.createElement('i'); s.textContent = T['g_' + x.k]; z.style.left = x.lo * 100 + '%'; z.style.width = (x.hi - x.lo) * 100 + '%'; m.append(z, f); d.append(s, m); bars[i] = { d, f }; return d; })); bars.length = list.length; }
    list.forEach((x, i) => { bars[i].f.style.transform = `scaleX(${Math.min(1, x.v)})`; const c = (x.hot ? 'hot ' : '') + (x.fire ? 'fire' : ''); if (bars[i].d.className !== c) bars[i].d.className = c; });
  },
  coats(n, set) { // タレのボタンは焼きつき具合のメーターを兼ねる。焼きつくと光る
    const b = document.querySelector('#btns .b_sauce'); if (!b || n === null) return;
    const t = `${T.b_sauce} ${n}/${R.COATS}`; if (b.textContent !== t) b.textContent = t; b.style.setProperty('--set', set * 100 + '%'); b.classList.toggle('ready', set >= 1);
  },
  // 失敗した工程を、リワード広告を最後まで見たらやり直せる。失敗を見届けてから案内する
  async retry(score) {
    if (score >= REDO_BELOW || redos >= REDO_MAX || !Ads.canReward()) return false;
    await stage.tween(1.8, () => {}); ui.help(null); $('retry').hidden = false;
    const yes = await new Promise(ok => { $('redo').onclick = () => ok(true); $('skip').onclick = () => ok(false); stage.tween(REDO_SEC, k => { $('redobar').style.transform = `scaleX(${1 - k})`; }, k => k).then(() => ok(false)); });
    $('retry').hidden = true; if (!yes) return false;
    stage.pause(true); const seen = await Ads.rewarded(); stage.pause(false);
    if (seen) redos++; else if (seen === null) ui.pop('noad');
    return !!seen;
  },
};

// 画面の切り替わりで全画面広告をはさむ。連打しても一度だけ
async function gate(f) { if (gating) return; gating = true; S.unlock(); Ads.setBanner(false); try { await Ads.interstitial(); } finally { gating = false; } f(); }
async function begin(s) {
  style = s; last = null; redos = 0; screen('hud'); S.unlock();
  const sc = await game.play(s); if (!sc) return;
  last = { sc, total: R.total(sc), style: s, redos }; result(); screen('result');
}
function result() {
  const { sc, total, style: s, redos: n } = last; $('rredo').textContent = n ? T.redo.replace('{n}', n) : ''; $('rstyle').textContent = T[s]; $('rscore').textContent = total; $('rrank').textContent = T['r' + R.rank(total)];
  $('rlist').replaceChildren(...Object.entries(sc).map(([k, v]) => { const l = document.createElement('li'), b = document.createElement('b'); l.append(T['s_' + k]); b.textContent = v; l.append(b); return l; }));
}
async function share() {
  const text = T.shareText.replace('{style}', T[last.style]).replace('{score}', last.total).replace('{rank}', T['r' + R.rank(last.total)]) + (last.redos ? ` (${T.redo.replace('{n}', last.redos)})` : '') + ' #techgym';
  if (native) { try { await plug.Share.share({ title: T.title, text, url: URL_WEB, dialogTitle: T.share }); } catch { /* 閉じられた */ } return; }
  if (mobile && navigator.share) { try { await navigator.share({ text, url: URL_WEB }); return; } catch (e) { if (e.name === 'AbortError') return; } } // @web-only
  window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(URL_WEB)}`, '_blank', 'noopener'); // @web-only
}
function pause() {
  if (now !== 'hud' || Ads.busy()) return;
  game.input.up(); stage.pause(true); S.hold('pause', true); screen('pause');
}
const unpause = () => { stage.pause(false); S.hold('pause', false); };
const resume = () => gate(() => { unpause(); screen('hud'); });
const home = () => { unpause(); $('retry').hidden = true; last = null; ui.space = [.25, .22]; screen('title'); game.show(); };

// 質感と音の生成、シェーダーの準備まで終えてからタイトルを出す
async function boot() {
  $('lang').append(...LANGS.map(([c, n]) => { const o = document.createElement('option'); o.value = c; o.textContent = n; o.lang = c; return o; }));
  const l = detect(q.get('lang') || store.get('lang')); $('lang').value = l; await setLang(l);
  const M = await import('./models.js'), { createStage } = await import('./stage.js'), { createGame } = await import('./game.js');
  M.setLow(low);
  const jobs = [...M.texJobs, ...Array.from({ length: S.count }, (_, i) => () => S.build(i))];
  jobs.push(() => { stage = createStage($('view'), low); }, () => { game = createGame(stage, ui, low); return game.show(); }, () => stage.r.compileAsync(stage.scene, stage.cam));
  for (let i = 0; i < jobs.length; i++) { await jobs[i](); const p = Math.round((i + 1) / jobs.length * 100); $('loadbar').style.width = p + '%'; $('loadtext').textContent = p + '%'; await new Promise(r => setTimeout(r)); }
  home(); stage.start();
  window.__eel = { game, stage, Ads }; // @web-only
}
$('start').onclick = () => { S.unlock(); screen('styles'); };
$('how').onclick = () => screen('guide');
$('lang').onchange = e => setLang(e.target.value);
$('back1').onclick = () => screen('title'); $('back2').onclick = () => gate(() => screen('title'));
document.querySelectorAll('[data-style]').forEach(b => { b.onclick = () => gate(() => begin(b.dataset.style)); });
$('share').onclick = share; $('again').onclick = () => gate(() => begin(style)); $('home2').onclick = $('quit').onclick = () => gate(home);
$('pausebtn').onclick = pause; $('resume').onclick = resume;
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
Ads.setHold(v => S.hold('ad', v)); Ads.started.then(() => { if (lang) guide(); });
// Android の戻るボタン：プレイ中はポーズ、ポーズ中は再開、案内の画面はタイトルへ、タイトルと結果では終了
plug.App?.addListener('backButton', () => {
  if (Ads.busy() || gating) return;
  if (now === 'hud') pause(); else if (now === 'pause') resume(); else if (now === 'styles') screen('title'); else if (now === 'guide') $('back2').click(); else plug.App.exitApp();
});
let muted = store.get('mute') === '1';
const setMute = () => { S.mute(muted); $('mute').classList.toggle('muted', muted); $('mute').setAttribute('aria-pressed', muted); }; setMute();
$('mute').onclick = () => { muted = !muted; store.set('mute', muted ? '1' : '0'); setMute(); S.unlock(); };

function press(e) { S.unlock(); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); game.input.btn(e.dataset.b); }
// 工程のボタンは、イベントの届き先に頼らず押した位置で判定する。
// 背景へ届いてしまう環境でも、押したボタンだけが働く
const buttonAt = e => [...$('btns').children].find(b => { const q = b.getBoundingClientRect(); return e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom; });
const live = f => e => { if (now === 'hud' && game) f(e); };
addEventListener('pointerdown', live(e => {
  if (!e.isPrimary || e.button > 0 || e.target.closest?.('#corner,#retry')) return;
  const b = buttonAt(e); if (b) { e.preventDefault(); e.stopPropagation(); press(b); return; }
  S.unlock(); game.input.down(e);
}), true);
addEventListener('pointermove', live(e => game.input.move(e)));
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, live(e => game.input.up(e)));
const KEYS = { KeyF: 'b_flip', KeyA: 'b_fan', KeyT: 'b_sauce', Enter: 'b_done' };
addEventListener('keydown', live(e => {
  if (e.target.closest?.('button')) return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) game.input.key(true); } else if (KEYS[e.code] && (!e.repeat || e.code === 'KeyA')) { const b = KEYS[e.code]; game.input.btn(b === 'b_done' && $('btns').querySelector('.b_lift') ? 'b_lift' : b); }
}));
addEventListener('keyup', live(e => { if (e.code === 'Space') game.input.up(); }));
boot().catch(e => { console.error(e); $('loadtext').textContent = T.error || 'Could not start 3D graphics.'; });
