export const LANGS = [['ja', '日本語'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'], ['fr', 'Français'], ['it', 'Italiano'], ['ko', '한국어'], ['zh-Hant', '繁體中文'], ['id', 'Bahasa Indonesia'], ['ru', 'Русский'], ['vi', 'Tiếng Việt'], ['tr', 'Türkçe'], ['th', 'ไทย'], ['ar', 'العربية'], ['hi', 'हिन्दी'], ['bn', 'বাংলা'], ['ur', 'اردو'], ['sw', 'Kiswahili'], ['ta', 'தமிழ்']];
// 指定 → ブラウザの言語 → 英語 の順で決める
export function detect(want, prefs = globalThis.navigator?.languages || []) {
  for (const w of [want, ...prefs]) {
    if (!w) continue; const l = w.toLowerCase(); if (l.startsWith('zh')) return 'zh-Hant';
    const hit = LANGS.find(([c]) => c.toLowerCase() === l || c === l.split('-')[0]); if (hit) return hit[0];
  }
  return 'en';
}
export async function load(l) { const r = await fetch(`lang/${l}.json${globalThis.ASSET_V ? '?v=' + ASSET_V : ''}`); if (!r.ok) throw new Error('lang ' + l); return r.json(); }
