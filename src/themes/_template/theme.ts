/**
 * ===== 新しいテーマの雛形 =====
 * 1. このフォルダを丸ごとコピー（例: src/themes/my-theme/）
 * 2. id / title / 数値 / 字幕 / カット / 音 を書き換える
 * 3. src/themes/index.ts の THEMES に追加
 * 4. npm run still -- my-theme --main 5 12 30   で静止画チェック
 * 5. npm run render -- my-theme                  で書き出し
 *
 * ここに書くのは「データ」だけ。人物の動き・当たり判定・カメラ・UI・音の配置はエンジン側が自動でやる。
 * 時間 t はすべて「本編の秒数」（冒頭の先見せ・巻き戻しは自動で前に付く）。
 * 本編の t=0〜2.8 秒はタイトルカード。字幕は t=3 あたりから。
 */
import type {ThemeConfig} from '../../engine/types';
// import {MyEffects} from './Effects';   // テーマ固有の3D（発生源の装置など）

export const templateTheme: ThemeConfig = {
  id: 'my-theme', // 英数字。コンポジション名・出力ファイル名になる
  title: 'もしも〇〇が\n〇〇だったら', // \n はタイトルカードでの改行位置
  tagline: '一言の煽り文',
  duration: 150, // 本編の秒数（先見せ＋巻き戻し＋本編 ≦ 180秒）
  teaser: {from: 120, length: 3.5, caption: '{{1年後}}、地球は…'},
  source: [0, 3, 0], // 現象の発生地点（交差点の中心が原点）

  // ---- 常時表示の数値 ----
  clock: {track: [[0, 0], [150, 3.15e7, 'in']]}, // 動画秒 → 作中の経過秒（例：150秒で1年）
  metrics: [
    {id: 'main', label: '数値A', unit: '℃', track: [[0, 20], [150, 5000, 'in']], color: 'yellow'},
    {id: 'sub', label: '数値B', unit: '人', track: [[0, 0], [150, 8e9, 'in']], color: 'orange', showFrom: 20},
  ],
  // ---- スケールの段階（右上に表示・切替時に効果音） ----
  scale: [
    {t: 0, label: '交差点'},
    {t: 60, label: '都市'},
    {t: 95, label: '日本'},
    {t: 120, label: '地球'},
  ],

  // ---- 字幕（{{黄色}} [[オレンジ]]）。数秒ごとに状況を変える ----
  captions: [
    {t: 3, text: '主人公の紹介…'},
    {t: 7, text: '異変が起きる'},
    // …
  ],

  // ---- カメラ（数秒ごとにアングルを切り替える） ----
  // 種類: establishing / wide / hero-close / hero-follow / over-shoulder / low-angle / top-down /
  //       orbit / crowd / drone-rise / city-aerial / earth-approach / earth-orbit / custom
  shots: [
    {t: 0, type: 'establishing', target: 'hero', dist: 40, height: 18},
    {t: 3, type: 'hero-follow'},
    {t: 7, type: 'low-angle', target: 'source', transition: 'flash'},
    {t: 60, type: 'drone-rise', target: 'source', from: 5, to: 500},
    {t: 70, type: 'city-aerial', height: 900, speed: 5},
    {t: 120, type: 'earth-approach', from: 1.2, to: 3.4, transition: 'flash'},
    {t: 135, type: 'earth-orbit', dist: 3.4},
  ],
  shakes: [{t: 7, strength: 0.8}],
  shakeRules: [{metric: 'main', from: 100, to: 3000, maxStrength: 0.4}],

  // ---- 周囲の人の反応 ----
  reactions: [{t: 7.2, until: 9, type: 'surprised'}],
  reactionRules: [{metric: 'main', above: 60, type: 'shield'}],

  // ---- 音（public/audio/sfx_*.wav, bgm_*.wav） ----
  sfx: [{t: 7, name: 'boom'}],
  bgm: [
    {t: 0, name: 'calm', volume: 0.45},
    {t: 7, name: 'tension', volume: 0.5},
    {t: 60, name: 'epic', volume: 0.55},
  ],

  // ---- 人物と街 ----
  hero: {
    name: '主人公',
    shirt: '#2f6fd6',
    faceWhenIdle: 'source',
    path: [
      {t: 0, x: -30, z: -5.6},
      {t: 8, x: -10, z: -5.6},
    ],
  },
  crowd: {count: 60, seed: 1},
  world: {seed: 1, sky: [[0, 0], [150, 2]], traffic: [[0, 1], [7, 0]]},
  earth: {lat: 35.68, lon: 139.76, spread: [[120, 1], [150, 90, 'in']]},
  ending: {t: 144, text: 'オチの一言', sub: '主人公の物語の締め'},
  // Effects: MyEffects,
};
