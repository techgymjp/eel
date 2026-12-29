# うなぎ 焼き一生

鰻の蒲焼きを、さばきから盛り付けまで一尾仕上げる3Dブラウザゲーム。

公開URL: https://techgymjp.github.io/eel/

| | 工程 |
|---|---|
| 関東風 | 背開き → 竹串 → 白焼き → 蒸し → タレにくぐらせて焼く → 重箱へ |
| 関西風 | 腹開き → 金串 → 地焼き（蒸さない） → タレをかけて焼く → 切り分けて重箱へ |

## 動かす

ビルドは不要です。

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
- `lang/*.json` 20言語の文言。項目がそろっているかはテストで確認
- `vendor/` three.js 0.172.0（MIT） / `fonts/` Yuji Boku のサブセット（SIL OFL 1.1）。日本語の見出しに新しい文字を足したら作り直す

## 公開

GitHub Pages の Source を「Deploy from a branch」、ブランチを `main`、フォルダを `/ (root)` にします。
