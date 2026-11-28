/**
 * サンプル（基盤の動作確認用・約30秒）
 * 「もしも交差点に巨大スピーカーが現れたら」
 */
import {retime} from '../../engine/retime';
import type {ThemeConfig} from '../../engine/types';
import {SpeakerEffects} from './Effects';

const base: ThemeConfig = {
  id: 'sample',
  title: 'もしも交差点に\n巨大スピーカーが現れたら',
  tagline: '音量は止まらず上がり続ける',
  duration: 27,
  teaser: {from: 13.5, length: 3.5, caption: '開始から{{たった10分}}。\nこの街は…', say: '開始から、たった十分。この街は、こうなった。'},
  titleSay: 'もしも、交差点に、巨大スピーカーが現れたら。',
  source: [0, 3, 0],

  clock: {track: [[0, 0], [8, 0, 'linear'], [16, 600, 'in'], [21, 3600], [26, 86400, 'in']]},
  metrics: [
    {id: 'db', label: '音量', unit: 'dB', track: [[0, 55], [8, 60], [10, 100, 'out'], [14, 135], [20, 180], [26, 250, 'in']], color: 'yellow', showFrom: 7.5},
    {id: 'ears', label: '耳を塞いだ人', unit: '人', track: [[0, 0], [9.5, 0], [12, 42], [16, 3200, 'in'], [20, 1.3e7, 'in'], [25, 7.9e9, 'in']], color: 'yellow', showFrom: 9.5},
    {id: 'range', label: '影響範囲', unit: 'km', track: [[0, 0], [15, 0.3], [19, 12, 'in'], [22, 900, 'in'], [25, 20000, 'in']], color: 'orange', format: (v) => (v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString('ja-JP')), showFrom: 15},
  ],
  scale: [
    {t: 0, label: '交差点'},
    {t: 16, label: '都市'},
    {t: 21, label: '地球'},
  ],

  captions: [
    {t: 3, text: '午後3時。会社員の{{ユウタ}}は\nいつもの交差点を歩いていた', say: '午後三時。会社員のユウタは、いつもの交差点を歩いていた。'},
    {t: 6, text: 'その時、交差点の真ん中が\n盛り上がり始める', say: 'その時、交差点の真ん中が、盛り上がり始める。'},
    {t: 8, text: '現れたのは\n高さ{{6m}}の巨大スピーカー', say: '現れたのは、高さ6メートルの、巨大スピーカー。'},
    {t: 10, text: '音量{{100dB}}。\n周りの人が一斉に耳を塞ぐ', sub: '電車のガード下と同じうるささ', say: '音量、100デシベル。人々が一斉に、耳を塞ぐ。'},
    {t: 13, text: '{{130dB}}を突破。\n窓ガラスが震え始めた', say: '130デシベルを突破。窓ガラスが、震え始めた。'},
    {t: 14.5, text: 'ユウタは走って逃げた', say: 'ユウタは、たまらず走って逃げ出した。'},
    {t: 16, text: '音は街の外へ広がっていく', say: 'しかし音は、街の外へと広がっていく。'},
    {t: 19, text: '半径[[12km]]の人が\n目を覚ました', say: '半径12キロの人々が、一斉に目を覚ました。'},
    {t: 21, text: 'そしてついに音は\n[[地球全体]]へ', say: 'そしてついに、音は、地球全体へ。'},
  ],

  shots: [
    {t: 0, type: 'establishing', target: [-18, 1, -5.5], dist: 42, height: 20, angle: 215},
    {t: 3, type: 'hero-follow', dist: 4.2},
    {t: 6, type: 'low-angle', target: 'source', dist: 13, angle: 200, shakeMul: 1.2},
    {t: 8, type: 'wide', target: 'source', dist: 24, height: 2.5, angle: 235, transition: 'flash', shakeMul: 1.5},
    {t: 10, type: 'crowd', target: [-14, 0, -5.6], dist: 7, angle: 40},
    {t: 11.7, type: 'hero-close', angle: 20},
    {t: 13, type: 'orbit', target: 'source', dist: 20, height: 7, angle: 160, speed: 18},
    {t: 14.5, type: 'hero-follow', dist: 5, angle: 25},
    {t: 16, type: 'drone-rise', target: 'source', from: 6, to: 520, transition: 'whip'},
    {t: 19, type: 'city-aerial', target: 'source', height: 950, angle: 40, speed: 5},
    {t: 21, type: 'earth-approach', from: 1.25, to: 3.4, transition: 'flash'},
    {t: 23.8, type: 'earth-orbit', dist: 3.4, speed: 3},
  ],
  shakes: [
    {t: 6, strength: 0.25, decay: 2},
    {t: 8, strength: 0.9, decay: 0.8},
    {t: 13, strength: 0.6, decay: 0.7},
  ],
  shakeRules: [{metric: 'db', from: 95, to: 160, maxStrength: 0.35}],

  reactions: [
    {t: 6.3, until: 8, type: 'surprised', who: 'all'},
    {t: 8.1, until: 9.5, type: 'flinch', who: 'all'},
    {t: 14.2, until: 26, type: 'panic', who: 'crowd'},
  ],
  reactionRules: [
    {metric: 'db', above: 95, type: 'coverEars', who: 'all'},
  ],

  sfx: [
    {t: 6, name: 'rumble', volume: 0.9},
    {t: 8, name: 'boom', volume: 1},
    {t: 10, name: 'crowd', volume: 0.5},
    {t: 13, name: 'impact', volume: 0.9},
    {t: 13.2, name: 'glass', volume: 0.7},
    {t: 16, name: 'whoosh', volume: 0.8},
    {t: 21, name: 'riser', volume: 0.7},
  ],
  bgm: [
    {t: 0, name: 'calm', volume: 0.45},
    {t: 6, name: 'tension', volume: 0.5},
    {t: 16, name: 'epic', volume: 0.55},
  ],

  hero: {
    name: 'ユウタ',
    shirt: '#2f6fd6',
    pants: '#2a2f3a',
    hair: '#1a1a1a',
    faceWhenIdle: 'source',
    path: [
      {t: 0, x: -34, z: -5.6},
      {t: 9.2, x: -10.5, z: -5.6},
      {t: 14.5, x: -10.5, z: -5.6},
      {t: 19, x: -40, z: -5.9},
    ],
  },
  crowd: {count: 60, seed: 3, standingRatio: 0.3},
  world: {
    seed: 7,
    sky: [[0, 0], [16, 0.4], [26, 0.9]],
    traffic: [[0, 1], [7, 1], [8.5, 0]],
    reserve: [{x: 0, z: 0, w: 6, d: 6}],
  },
  earth: {lat: 35.66, lon: 139.7, spread: [[21, 2], [26, 85, 'in']], color: '#ffb020'},
  ending: {t: 24.3, text: '地球の自転が\n{{0.001秒}}遅れた', sub: '…ユウタは今日も遅刻した', say: '地球の自転が、千分の一秒、遅れた。……ユウタは今日も、遅刻した。'},
  // ナレーション：VOICEVOX 青山龍星（ノーマル）
  voice: {speaker: 13, credit: 'VOICEVOX:青山龍星', speedScale: 1.15, maxSpeed: 1.4, duck: 0.35},
  Effects: SpeakerEffects,
};

/**
 * ナレーションが入る分、字幕の間隔を広げる（旧の秒 → 新の秒）。
 * 数値・カメラ・人物・音もまとめて伸びる。
 */
export const sampleTheme = retime(base, [
  [0, 0],
  [3, 4],
  [6, 8.3],
  [8, 11.5],
  [10, 15],
  [13, 18.6],
  [14.5, 22],
  [16, 24.6],
  [19, 28],
  [21, 32],
  [24.3, 36.3],
  [27, 42],
]);
