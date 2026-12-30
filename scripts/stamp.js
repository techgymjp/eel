// 更新直後にブラウザの保存分と新しいファイルが混ざると途中で止まるため、js・css・lang の中身から版の印を作り、index.html の読み込み先に付ける。
// js・css・lang を直したら `npm run stamp`（忘れると npm test が失敗する）
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const at = f => new URL('../' + f, import.meta.url), ls = d => fs.readdirSync(at(d)).sort().map(f => `${d}/${f}`);
export function stamped() {
  const h = crypto.createHash('sha256'), html = fs.readFileSync(at('index.html'), 'utf8');
  for (const f of [...ls('js'), ...ls('css'), ...ls('lang')]) h.update(f).update(fs.readFileSync(at(f)));
  const v = h.digest('hex').slice(0, 10), mods = ls('js').filter(f => !/main|ads-config|build-info/.test(f));
  const map = JSON.stringify({ imports: Object.fromEntries(mods.map(f => [`./${f}`, `./${f}?v=${v}`])) });
  return { html, next: html.replace(/<script type="importmap">.*?<\/script>/, () => `<script type="importmap">${map}</script>`).replace(/((?:src|href)="(?:js|css)\/[\w-]+\.(?:js|css))(?:\?v=\w+)?"/g, `$1?v=${v}"`).replace(/window\.ASSET_V='\w*'/, `window.ASSET_V='${v}'`) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) fs.writeFileSync(at('index.html'), stamped().next);
