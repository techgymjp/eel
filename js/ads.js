// Google AdMob の広告。アプリのときだけ動き、Web 版では何もしない
const UNITS = {
  // Google 公式のテスト用広告ユニット
  test: { banner: 'ca-app-pub-3940256099942544/9214589741', interstitial: 'ca-app-pub-3940256099942544/1033173712', rewarded: 'ca-app-pub-3940256099942544/5224354917' },
  // 本番。空の種類は本番ビルドで出さない
  production: { banner: 'ca-app-pub-6411535997477460/9185880284', interstitial: 'ca-app-pub-6411535997477460/7950964861', rewarded: 'ca-app-pub-6411535997477460/6637883198' },
};
const RETRY_MS = 20000, WAIT_MS = 8000;
const cap = window.Capacitor, AdMob = cap?.isNativePlatform?.() ? cap.Plugins?.AdMob : null;
const isTesting = window.AD_MODE !== 'production', ids = UNITS[isTesting ? 'test' : 'production'];

let ready = false, showing = false, privacy = false, onHold = () => {};
const slots = {
  inter: { id: ids.interstitial, load: o => AdMob.prepareInterstitial(o), show: () => AdMob.showInterstitial() },
  reward: { id: ids.rewarded, load: o => AdMob.prepareRewardVideoAd(o), show: () => AdMob.showRewardVideoAd() },
};
// 先読みする。失敗したら少し待って再挑戦
function prepare(s) {
  if (!ready || !s.id) return Promise.resolve(false);
  if (s.loaded) return Promise.resolve(true);
  return s.pending ??= s.load({ adId: s.id, isTesting })
    .then(() => (s.loaded = true), () => { setTimeout(prepare, RETRY_MS, s); return false; })
    .finally(() => { s.pending = null; });
}
// 全画面の広告を出し、閉じられたら結果を返す。用意できなければ null
async function present(s) {
  if (!AdMob || showing || !ready || !s.id) return null;
  showing = true;
  try {
    if (!s.loaded && !await Promise.race([prepare(s), new Promise(r => setTimeout(r, WAIT_MS, false))])) return null;
    s.loaded = false; banner(); onHold(true);
    return await new Promise(ok => { s.done = ok; s.show().catch(() => ok(null)); });
  } finally { s.done = null; showing = false; onHold(false); banner(); prepare(s); }
}

// バナー：タイトル・遊び方・ポーズ・結果だけ
let wanted = false, created = false, visible = false, height = 0;
const space = () => document.documentElement.style.setProperty('--banner-h', (visible ? height : 0) + 'px');
function banner() {
  if (!ready || !ids.banner) return;
  const want = wanted && !showing; if (want === visible) return;
  visible = want; space();
  if (!want) AdMob.hideBanner().catch(() => {});
  else if (created) AdMob.resumeBanner().catch(() => {});
  else { created = true; AdMob.showBanner({ adId: ids.banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting }).catch(() => { created = visible = false; space(); }); }
}

async function init() {
  if (!Object.values(ids).some(Boolean)) return;
  try { await AdMob.initialize({ initializeForTesting: isTesting }); } catch { return; }
  // EU・英国などで必要な同意確認。確認自体が失敗しても広告は出せるようにする
  let ok = true;
  try {
    let c = await AdMob.requestConsentInfo();
    if (c.status === 'REQUIRED' && c.isConsentFormAvailable) c = await AdMob.showConsentForm();
    ok = c.canRequestAds !== false; privacy = c.privacyOptionsRequirementStatus === 'REQUIRED';
  } catch { /* 同意が不要な地域とみなす */ }
  const on = (n, f) => AdMob.addListener(n, f); let earned = false;
  on('bannerAdSizeChanged', i => { height = i?.height || 0; space(); });
  on('bannerAdFailedToLoad', () => { height = 0; space(); });
  on('interstitialAdDismissed', () => slots.inter.done?.(true));
  on('interstitialAdFailedToShow', () => slots.inter.done?.(null));
  on('onRewardedVideoAdShowed', () => { earned = false; });
  on('onRewardedVideoAdReward', () => { earned = true; });
  on('onRewardedVideoAdDismissed', () => slots.reward.done?.(earned));
  on('onRewardedVideoAdFailedToShow', () => slots.reward.done?.(null));
  ready = ok; prepare(slots.inter); prepare(slots.reward); banner();
}

export const started = AdMob ? init() : Promise.resolve();
export const busy = () => showing;
export const canReward = () => !!slots.reward.loaded && !showing;
export const needsPrivacy = () => privacy;
export const setBanner = v => { wanted = v; banner(); };
export const setHold = f => { onHold = f; };
export const interstitial = () => slots.inter.loaded ? present(slots.inter) : Promise.resolve(null); // 未読み込みなら待たせずに進む
export const rewarded = () => present(slots.reward);                                                // true=最後まで見た
export const privacyOptions = () => AdMob?.showPrivacyOptionsForm().catch(() => {});
