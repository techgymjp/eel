// Web 版とアプリ（Android）に使うファイルを www/ にまとめる。アプリ用は --app を付ける
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'www'), app = process.argv.includes('--app');
fs.rmSync(out, { recursive: true, force: true });
for (const f of ['index.html', 'css', 'js', 'lang', 'fonts', 'vendor']) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
const write = (f, s) => fs.writeFileSync(path.join(out, 'js', f), `// ビルド時に生成\n${s}\n`);
// Google Play 用のビルドだけ本番の広告を使う
const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test';
write('ads-config.js', `window.AD_MODE = '${mode}';`);
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = process.env.VERSION_CODE ? `v${process.env.VERSION_NAME || pkg.version} (build ${process.env.VERSION_CODE})` : 'dev';
write('build-info.js', `window.APP_VERSION = '${version}';`);
// 行末に @web-only と書いた行（テスト用の窓口、X の投稿画面など）はアプリに入れない
if (app) {
  // アプリは全ファイルが同梱で混ざらないので、版の印は外す
  const html = path.join(out, 'index.html'); fs.writeFileSync(html, fs.readFileSync(html, 'utf8').replace(/\?v=\w+/g, '').replace(/ASSET_V='\w*'/, "ASSET_V=''"));
  const f = path.join(out, 'js', 'main.js'), all = fs.readFileSync(f, 'utf8').split('\n'), kept = all.filter(l => !l.includes('@web-only'));
  if (kept.length === all.length) throw new Error('main.js に @web-only の行がありません');
  if (/__eel|twitter\.com/.test(kept.join('\n'))) throw new Error('Web 版だけの処理が残っています');
  fs.writeFileSync(f, kept.join('\n'));
}
console.log(`www/ (${app ? 'app' : 'web'}, ads: ${mode}, version: ${version})`);
