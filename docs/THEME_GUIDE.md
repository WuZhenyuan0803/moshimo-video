# テーマの書き方

テーマ = `ThemeConfig` 1つ（型は `src/engine/types.ts`、雛形は `src/themes/_template/theme.ts`、実例は `src/themes/sample/`）。

## 時間
- すべて **本編の秒 t**。本編 t=0〜2.8 はタイトルカード、字幕は t≈3 から。
- `teaser.length + 巻き戻し(1.2秒) + duration ≦ 180秒`（超えるとエラーで止まります）。
- 数値は `track: [[秒, 値, 補間], …]`。補間は `linear / in / out / inOut / step / expoIn / expoOut`。指数的に増やすなら `'in'` か `'expoIn'`。

## 街の座標
- 原点＝交差点の中心。メイン通りは x 方向（車道 z∈[-4,4]）、交差通りは z 方向（x∈[-4,4]）。
- 歩道は車道の外側 4〜7.5m。主人公を歩かせるなら `z: -5.6`（手前側の歩道）など。
- 建物を置きたくない場所（発生源の装置など）は `world.reserve` に書く → 建物・小物が避け、人も入らない。

## 主人公（短い物語）
- `hero.path` に経由点を並べるだけ。同じ座標を続けると立ち止まる。速く動かせば自動で走る（2m/s 超）。
- 立ち止まると `faceWhenIdle`（'source' 推奨）の方を向く。
- 物語は字幕＋`reactions`（who: 'hero'）で作る：例「歩く → 異変に気づく(surprised) → 撮影(phone) → 逃げる」。

## 周囲の人の反応
| type | 動き |
|---|---|
| coverEars | 耳を塞ぐ |
| flinch | ビクッとすくむ（衝撃） |
| crouch | しゃがみ込む |
| lookUp | 見上げる（歩きながら） |
| panic | 発生源と逆方向へ走って逃げる |
| cheer | 両手を上げて喜ぶ |
| phone | スマホで撮影 |
| shield | 腕で顔を守る（熱・光・風） |
| point | 指さす |
| surprised | のけぞる |

- `reactions`：時刻指定。`reactionRules`：数値連動（例：`{metric:'db', above:95, type:'coverEars'}`）。
- 発生源から遠い人ほど少し遅れて反応し、一部の人は別の反応をします（lookUp→phone、panic→crouch など）。

## カメラ
`shots` に `{t, type, …}` を並べる。数秒ごとに切り替えるのが基本。

| type | 用途 | 主なパラメータ |
|---|---|---|
| establishing | 冒頭の街の全景 | target, dist, height, angle |
| wide | 引きの固定 | target, dist, height, angle |
| hero-close | 主人公の顔 | angle, dist |
| hero-follow | 主人公を背後から | dist, angle |
| over-shoulder | 主人公越しに発生源 | dist, angle |
| low-angle | 見上げ（迫力） | target, dist |
| top-down | 真上 | height |
| orbit | 回り込み | dist, height, speed(度/秒) |
| crowd | 群衆をなめる | target, dist, angle |
| drone-rise | 地上→上空へ（スケール拡大） | from, to(m) |
| city-aerial | 都市の空撮 | height, speed |
| earth-approach | 宇宙へ引いて地球 | from, to（地球半径の倍数） |
| earth-orbit | 地球の周りを回る | dist, speed |
| custom | 自由 | custom(ctx) => {pos, look, fov} |

- `transition: 'flash' | 'fade' | 'whip'` で切り替え演出。
- `shakes`（衝撃）と `shakeRules`（数値連動）でカメラが揺れる。`shakeMul` でショットごとに強弱。
- 被写体が建物・人・車に隠れる角度は自動で回避（`lockAngle: true` で無効）。カメラが物体にめり込むことはありません。

## 音
- `sfx: [{t, name}]` / `bgm: [{t, name, volume}]`。ファイルは `public/audio/sfx_<name>.wav`, `bgm_<name>.wav`。
- 標準で入っている効果音：boom, impact, rumble, whoosh, riser, glass, crowd, scream, alarm, tick, beep, heartbeat, wind, splash
- BGM：calm, tension, epic, sad
- 自動で鳴る音（書かなくてよい）：巻き戻し、タイトル、字幕ごとの小さな音、規模が上がる音、オチの音
- 好きな素材に差し替えたい時は同じ名前で上書きするだけ。

## ナレーション（VOICEVOX）
1. テーマに `voice: {speaker: 13, credit: 'VOICEVOX:青山龍星'}` を書く（13 = 青山龍星ノーマル。81熱血 82不機嫌 83喜び 84しっとり 85かなしみ 86囁き）
2. 台本は各字幕の `say` に書く。省略すると字幕の文字をそのまま読む。数字や単位は読みやすく（「100dB」→「100デシベル」）。`false` で読まない
   - 先見せ：`teaser.say`／タイトルカード：`titleSay`／オチ：`ending.say`／字幕なしで読むだけ：`narration: [{t, say}]`
3. VOICEVOX アプリを起動して `npm run voice -- <id>` → `public/voice/<id>/` に音声と manifest.json ができる
4. あとは普通に still / render。ナレーション中は BGM が自動で下がり、画面左下にクレジットが出る
- 字幕の間隔に収まらない行は話速を自動で上げ（上限 `maxSpeed`）、それでも長い時は次の行を後ろへずらして警告を出します
- 全体的に間が足りない時は `retime(theme, [[旧秒, 新秒], …])` で尺をまとめて伸ばせます（数値・カメラ・人物・音も一緒に伸びる。sample 参照）
- 台本を1行直して再実行すると、その行だけ作り直します

## テーマ固有の3D（Effects）
`Effects: React.FC<{t, stage, metrics, source}>` を渡すと、地上（stage='ground'）と地球（'earth'）の両方で描画されます。
t と metrics から形を決める（状態を持たない）ように書くと、先見せ・巻き戻し・分割レンダーでも絵が一致します。

## 共通エンディング（チャンネル登録）
- 本編のあとに約4秒、自動で付きます。登録者数カウンター（99,991 → 100,000）と「チャンネル登録」ボタン、ボタンを押す指のアニメーションです。
- 設定（数字・文言・タイミング・音声ファイル名）は `src/config/outro.ts`。ここを変えると全動画に反映されます。
- 読み上げ音声は `public/ending_zundamon.wav` に置くと自動で再生され、クレジット「VOICEVOX:ずんだもん」も表示されます。無ければ音声なしで動きます。
- その動画だけ付けたくない時は、テーマに `outro: false`。
- 尺の上限（180秒）はエンディング込みで判定されます。

## チェックの手順
1. `npm run still -- <id> --main 4 10 20 …` で情報量が多い瞬間を静止画で確認
2. 問題があれば直す（共通の問題なら共通部品側 → docs/FIXES.md に記録）
3. `npm run render -- <id>`

## ナレーション音声を外部で作って取り込む
VOICEVOX アプリが使えない環境では、別の場所で作った音声を取り込めます。
1. `npm run voice:list -- <id>` で行の一覧（ID・使える秒数・読み上げ文）を確認
2. 各行の音声を `<ID>.wav`（例：`cap3.wav`）という名前で用意する
   - ブラウザだけで作る場合：`scripts/browser/tts-quest-zip.js`（TTS Quest 経由で全行を作って zip でダウンロード）
3. `npm run voice:import -- <id> <フォルダ or zip>`
   - 話速はテーマの設定に合わせて調整、収まらない行は自動で速める／後ろへずらす
4. 映像を先に書き出してあるなら `npm run render -- <id> --audio-only` で音声だけ差し替え（数分）
   - その場合はテーマの voice に `showCredit: 'always'` を付けておくと、映像のクレジット表示も最初から入る
