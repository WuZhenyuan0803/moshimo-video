# もしも系 3D アニメーション動画 基盤

Three.js（3D）＋ Remotion（動画書き出し）で、**縦型 1080×1920・30fps・3分以内**の「もしも〇〇だったら」動画を作るための基盤です。
テーマ（データ）を1ファイル書くだけで1本できるように、人物・カメラ・効果音/BGM・数値UI はすべて共通部品になっています。

## 使い方

```bash
npm install
npm run audio                 # 効果音・BGMを生成（public/audio/ に WAV。初回のみ）
npm run studio                # ブラウザでプレビュー（Remotion Studio）
npm run voice -- sample       # ナレーション生成（VOICEVOX アプリを起動しておく）
npm run still -- sample --main 4 13 22   # 本編 t=4,13,22 秒の静止画 → out/stills/
npm run render -- sample      # 書き出し → out/sample.mp4
```

GPU のないサーバー（Linux）で書き出す場合は、Chrome の場所を指定します：
`REMOTION_BROWSER=/usr/bin/google-chrome npm run render -- sample`

### 書き出しの仕組み（修正が速い）
- 映像は 20 秒ごとの区間ファイル（無音・同じエンコード設定）で書き出し、`-c copy` で結合 → 音声だけ別に書き出して合成します。
- 一部だけ直したとき：`npm run render -- sample --only 2`（2番目の区間だけ描き直し）
- 音だけ直したとき：`npm run render -- sample --audio-only`（数秒）
- 全部描き直し：`--force`

## 動画の構成（自動）

| 区間 | 内容 |
|---|---|
| 先見せ | 本編の `teaser.from` から `teaser.length` 秒をチラ見せ＋煽り字幕 |
| 巻き戻し | 映像と経過時間が逆再生され t=0 へ（VHS風） |
| 本編 | タイトルカード（〜2.8秒）→ 字幕・カット割り → スケール拡大 → 地球 → オチ |

経過時間・数値・規模（交差点→都市→地球）は常時表示。文字は白の明朝体、`{{…}}` は黄色、`[[…]]` はオレンジ。

## フォルダ構成

```
src/
  engine/      … 型・時間軸・シミュレーション・当たり判定・コンポジション本体（テンプレート）
  characters/  … 人物モデル（Person.tsx）と歩行・反応ポーズ（pose.ts）
  camera/      … カメラワーク（ショット種類・揺れ・見通し補正）
  world/       … 街の自動生成（layout.ts）・遠景都市・車・空・地球
  ui/          … 経過時間・数値・字幕・タイトル・オチ・巻き戻し演出
  audio/       … 効果音/BGMの自動配置
  themes/      … ★ テーマ（1本ごとのデータ）。_template をコピーして作る
scripts/       … gen-audio（音生成）/ still（確認用静止画）/ render（本番）
docs/          … THEME_GUIDE.md（テーマの書き方）/ FIXES.md（修正の記録）
```

## 新しいテーマの作り方
`docs/THEME_GUIDE.md` を参照。要点は「`src/themes/_template/` をコピー → 書き換え → `src/themes/index.ts` に1行追加」。

## 修正をテンプレートに反映するルール
動画を作っていて直した不具合（貫通・足の滑り・カメラのめり込み等）は **テーマ側ではなく共通部品側で直し**、`docs/FIXES.md` に1行記録します。次のテーマから自動で効きます。
