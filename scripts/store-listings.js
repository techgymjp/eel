// docs/store/listings/<言語コード>.txt（1行目=アプリ名、2行目=簡単な説明、空行、残り=詳しい説明）から listings.json を作る。
// 文字数・禁止語・ゲーム内の称号や工程名との一致を確かめ、だめなら止める
import fs from 'node:fs';
export const CODES = { 'ja-JP': 'ja', 'en-US': 'en', 'es-ES': 'es', 'pt-BR': 'pt', 'de-DE': 'de', 'fr-FR': 'fr', 'it-IT': 'it', 'ko-KR': 'ko', 'zh-TW': 'zh-Hant', id: 'id', 'ru-RU': 'ru', vi: 'vi', 'tr-TR': 'tr', th: 'th', ar: 'ar', 'hi-IN': 'hi', 'bn-BD': 'bn', ur: 'ur', sw: 'sw', 'ta-IN': 'ta' };
const D = 'docs/store/listings/', only = process.argv.slice(2), out = {}, bad = [];
for (const [code, l] of Object.entries(CODES)) {
  if (only.length && !only.includes(code)) continue;
  if (!fs.existsSync(D + code + '.txt')) { bad.push(`${code}: ファイルがない`); continue; }
  const [title, short, blank, ...rest] = fs.readFileSync(D + code + '.txt', 'utf8').trim().split('\n'), full = rest.join('\n').trim(), T = JSON.parse(fs.readFileSync(`lang/${l}.json`, 'utf8')), all = `${title}\n${short}\n${full}`;
  const ng = [], n = s => s.length; // Google Play と同じく UTF-16 の長さで厳しめに数える
  if (n(title) > 30) ng.push(`アプリ名 ${n(title)} 字`); if (n(short) > 80) ng.push(`簡単な説明 ${n(short)} 字`); if (blank) ng.push('3行目は空行');
  if (n(full) < 3000 || n(full) > 4000) ng.push(`詳しい説明 ${n(full)} 字`);
  if (/\p{Extended_Pictographic}/u.test(all)) ng.push('絵文字');
  const w = all.match(/無料|No\.?\s?1|ベスト|\bfree\b|\bbest\b|gratis|gratuit|grátis|kostenlos|무료|免費|бесплатн|miễn phí|ücretsiz|ฟรี|مجان|मुफ़?्त|বিনামূল্য|مفت|\bbure\b|இலவச/iu); if (w) ng.push('禁止語 ' + w[0]);
  for (const k of ['s_fillet', 's_skewer', 's_grill', 's_steam', 's_glaze', 's_plate', 'r0', 'r1', 'r2', 'r3', 'kanto', 'kansai']) if (!full.toLowerCase().includes(T[k].toLowerCase())) ng.push(`ゲーム内の語がない: ${k}「${T[k]}」`);
  console.log(code.padEnd(6), String(n(title)).padStart(3), String(n(short)).padStart(3), String(n(full)).padStart(5), ng.join(' / ') || 'OK'); if (ng.length) bad.push(code);
  out[code] = { title, short, full };
}
if (bad.length) { console.error('要修正:', bad.join(', ')); process.exit(1); }
if (!only.length) fs.writeFileSync(D + 'listings.json', JSON.stringify(out, null, 1) + '\n');
