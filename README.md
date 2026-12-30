# うなぎ 焼き一生

鰻の蒲焼きを、さばきから盛り付けまで一尾仕上げる3Dブラウザゲーム。

公開URL: https://techgymjp.github.io/eel/

## Android アプリ

リリース画面: https://github.com/techgymjp/eel/releases/tag/android-latest
APK 直接: https://github.com/techgymjp/eel/releases/latest/download/eel.apk

<img src="docs/apk-qr.png" alt="リリース画面の QR コード" width="180">

- パッケージ名 `jp.techgym.eel`。Capacitor 8 でゲームのファイルを同梱し、オフラインで遊べる。縦画面固定・全画面
- `main` に push すると `.github/workflows/android.yml` が APK を作り、上のリリースに載せる（テスト広告）。GitHub Secrets に署名鍵 4 つがあれば、Google Play 用の `eel-release-aab`（本番広告）も作る
- 手元では `npm ci`、`npm run android:sync`、`npm run android:open`
- `js/` `css/` `lang/` を直したら `npm run stamp`（更新直後に新旧のファイルが混ざって止まるのを防ぐ版の印）
- ストアの掲載文は `docs/store/listings/<言語コード>.txt`（直したら `node scripts/store-listings.js` で確認と `listings.json` の作成）、画像は `docs/store/play/`、リリースノートは `docs/store/release-notes.json`。登録と申請は `techgymjp/play-publisher` の Actions で行う。アイコンの元画像は `assets/`

| 広告（アプリだけ） | 出す場面 |
|---|---|
| バナー | タイトル・遊び方・ポーズ・結果 |
| 全画面 | 流儀を選んで始める・ポーズから再開・もう一度・タイトルへ戻る |
| リワード | 75点未満だった工程のやり直し（1回の調理で3回まで。回数は結果とシェア文に出る） |

広告ユニット ID は `js/ads.js`、AdMob のアプリ ID は `android/app/src/main/res/values/strings.xml`。本番の ID は3種類とも設定済み（空にした種類は本番ビルドに出ない）。

| | 工程 |
|---|---|
| 関東風 | 背開き → 竹串 → 白焼き → 蒸し → タレにくぐらせて焼く → 重箱へ |
| 関西風 | 腹開き → 金串 → 地焼き（蒸さない） → タレをかけて焼く → 切り分けて重箱へ |

## 動かす

Web 版にビルドは不要です。

```bash
npm start
```

http://localhost:8000/ を開きます。`?lang=en` で言語、`?q=low` / `?q=high` で画質を指定できます（既定ではスマホが low）。

```bash
npm test
```

## 構成

- `js/rules.js` 焼き加減と採点。難しさの調整はここ
- `js/game.js` 各工程の進行 / `js/stage.js` 描画・カメラ・粒子 / `js/post.js` PC版の陰影・ぼけ・光のにじみ / `js/models.js` 3Dモデルと質感 / `js/textures.js` テクスチャ生成
- `js/sound.js` 効果音と音楽の生成（音源ファイルなし。起動時に作り終える）
- `js/ads.js` アプリの広告 / `scripts/build-web.js` アプリに入れる `www/` を作る。`main.js` の `@web-only` の行はアプリに入れない
- `lang/*.json` 20言語の文言。項目がそろっているかはテストで確認
- `vendor/` three.js 0.172.0（MIT） / `fonts/` Yuji Boku のサブセット（SIL OFL 1.1）。日本語の見出しに新しい文字を足したら作り直す

## 公開

GitHub Pages の Source を「Deploy from a branch」、ブランチを `main`、フォルダを `/ (root)` にします。

## ライセンス

著作権はテックジム株式会社に帰属します。許可のない複製・改変・再配布・公開・販売はできません。受講生の学習目的の利用は認めますが、商用利用はできません。詳しくは `LICENSE`。three.js などの同梱物は、それぞれのライセンスに従います。
