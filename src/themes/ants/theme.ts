/**
 * もし世界中の蟻が象ぐらいの大きさになったら？
 *
 * 数値の根拠（演出上の目安）
 * - 地球上の蟻：約2京匹（2022年 PNAS の推計）。人間1人あたり約250万匹
 * - 蟻1匹 3mg・体長5mm → 体長4m（800倍）。重さは 800^3 ≒ 5億倍 → 約1.5トン
 * - 力は断面積に比例 → 800^2 = 64万倍。体重比の力は 1/800 → 体重の50倍運べた蟻が約6%
 * - 総重量 2京匹 × 1.5トン ≒ 3×10^19 kg（大気 約5×10^18 kg の約6倍）
 * - 1匹 約6m² として全陸地（約1.5億km²）を約800層 ≒ 厚さ約1.2km
 * - 昆虫は肺がなく、気門と気管で酸素を拡散させるだけ → 大きくなると体の奥まで届かない
 */
import type {CameraPose, ThemeConfig} from '../../engine/types';
import {formatJa} from '../../ui/format';
import {antsChoreo, CRUMB, DONUT, DURATION, HERO_END, LEN, WORLD} from './choreo';
import {AntsEffects, Donut} from './Effects';

const fmtLen = (v: number) => (v < 0.01 ? `${(v * 1000).toFixed(0)}mm` : v < 1 ? `${(v * 100).toFixed(0)}cm` : `${v.toFixed(1)}m`);
const fmtW = (kg: number) => (kg < 0.001 ? `${(kg * 1e6).toFixed(0)}mg` : kg < 1 ? `${(kg * 1000).toFixed(0)}g` : kg < 1000 ? `${kg.toFixed(0)}kg` : `${(kg / 1000).toFixed(1)}トン`);

const ch = antsChoreo();
/** アリを横から撮る接写（脚・気門） */
const sideShot = (slot: [number, number], dist: number, h: number, alongBody: number, lookY: number, fov: number) => (): CameraPose => {
  const fx = DONUT[0] - slot[0];
  const fz = DONUT[2] - slot[1];
  const L = Math.hypot(fx, fz) || 1;
  const f = [fx / L, fz / L];
  const side = [f[1], -f[0]];
  const cx = slot[0] + f[0] * alongBody;
  const cz = slot[1] + f[1] * alongBody;
  return {pos: [cx + side[0] * dist, h, cz + side[1] * dist], look: [cx, lookY, cz], fov};
};

export const antsTheme: ThemeConfig = {
  id: 'ants',
  title: 'もし世界中の蟻が\n象ぐらいの大きさになったら？',
  titleSay: 'もしも、世界中の蟻が、象ぐらいの大きさになったら。',
  tagline: '地球上の蟻は2京匹',
  duration: DURATION,
  teaser: {from: 66, length: 4, caption: '開始から{{たった2分}}。\n街は…', say: '開始から、たった2分。街は、こうなった。'},
  source: [DONUT[0], 1, DONUT[2]],

  clock: {track: [[0, 0], [15, 30], [34, 70], [46, 100], [64, 130], [112, 180], [130, 300], [142, 330], [DURATION, 360]]},
  metrics: [
    {id: 'len', label: '蟻の体長', color: 'yellow', format: fmtLen, showFrom: 9, track: LEN},
    {id: 'w', label: '蟻1匹の重さ', color: 'yellow', format: fmtW, showFrom: 9, track: [[0, 3e-6], [15, 3e-6], [17, 3e-3, 'in'], [20, 3], [24, 24], [32, 1536], [DURATION, 1536]]},
    {id: 'total', label: '地球上の蟻の総重量', unit: 'トン', color: 'orange', format: (v) => formatJa(v), showFrom: 38, track: [[0, 6e4], [15, 6e4], [17, 6e7, 'in'], [20, 6e10], [24, 4.8e11], [32, 3.07e16], [DURATION, 3.07e16]]},
  ],
  scale: [
    {t: 0, label: '足元'},
    {t: 32, label: '交差点'},
    {t: 108, label: '街'},
    {t: 118, label: '地球'},
  ],

  captions: [
    {t: 3, text: '朝8時。{{ユウタ}}は\nドーナツを片手に出勤中', say: '朝8時。ユウタは、ドーナツを片手に会社へ向かっていた。'},
    {t: 9, text: '足元には\nいつもの蟻の行列', say: '足元には、いつもの小さな蟻の行列。'},
    {t: 15, text: '突然、世界中の蟻が\n大きくなり始めた', say: 'その時。世界中の蟻が、一斉に大きくなり始めた。'},
    {t: 22, text: '体長{{1m}}。\n重さはもう{{24kg}}', say: '体長1メートル。重さは、もう24キロ。'},
    {t: 30, text: '体長{{4m}}・重さ{{1.5トン}}。\n象とほぼ同じ大きさ', say: '体長4メートル、重さ1.5トン。ほぼ、象と同じ大きさだ。'},
    {t: 38, text: '地球上の蟻は[[2京匹]]。\n人間1人あたり{{250万匹}}', say: '地球上の蟻は、2京匹。人間1人あたり、250万匹。'},
    {t: 46, text: '蟻たちが向かったのは\nユウタの{{ドーナツ}}', say: '蟻たちが向かった先は、ユウタの持つ、ドーナツだった。'},
    {t: 56, text: 'ユウタはドーナツを\n投げ捨てた', say: 'ユウタは、たまらずドーナツを投げ捨てた。'},
    {t: 64, text: 'しかし\n何かがおかしい', say: 'しかし、何かがおかしい。蟻たちの動きが、どんどん鈍くなっていく。'},
    {t: 74, text: '体が800倍になると\n重さは{{5億倍}}、力は{{64万倍}}', say: '体が800倍になると、重さは5億倍。でも、力は64万倍にしかならない。'},
    {t: 86, text: '持ち上げられるのは\n自分の体重の{{6%}}だけ', sub: 'ふだんは体重の約50倍を運べる', say: '自分の体重の50倍を運べた蟻が、今は体重の6%しか持ち上げられない。'},
    {t: 96, text: '蟻には[[肺がない]]。\n体の小さな穴で息をする', say: 'さらに、蟻には肺がない。体の横の小さな穴から、空気を取り込むだけだ。'},
    {t: 108, text: 'この大きさでは\n酸素が体の奥まで届かない', say: 'この大きさでは、酸素が、体の奥まで届かない。'},
    {t: 118, text: '総重量は大気の[[6倍]]。\n全陸地を厚さ{{1.2km}}で覆う量', say: '2京匹の総重量は、地球の大気の6倍。全ての陸地を、厚さ1.2キロで覆う量だ。'},
    {t: 130, text: 'そして数分後\n世界中の蟻が動かなくなった', say: 'そして数分後。世界中の蟻が、動かなくなった。'},
    {t: 142, text: '人類を救ったのは\n[[呼吸の仕組み]]だった', say: '人類を救ったのは、武器ではなく、呼吸の仕組みだった。'},
  ],

  shots: [
    {t: 0, type: 'establishing', target: [-28, 1, -5.6], dist: 34, height: 14, angle: 215},
    {t: 3, type: 'hero-follow', dist: 3.8},
    {t: 6, type: 'hero-close', angle: 35},
    // 5mm の行列を地面すれすれから接写
    {
      t: 9,
      type: 'custom',
      lockAngle: true,
      custom: ({local}) => ({pos: [CRUMB.x - 0.06 + local * 0.003, 0.15, CRUMB.z + 0.065], look: [CRUMB.x - 0.03, 0.122, CRUMB.z], fov: 34}),
    },
    {t: 15, type: 'wide', target: 'hero', dist: 6.5, height: 0.6, angle: 30},
    {t: 19, type: 'low-angle', target: [-15.8, -1.6, -4.6], dist: 3.6, angle: 40},
    {t: 23, type: 'crowd', target: [-12, 0, -5.6], dist: 8, angle: 40},
    {t: 27, type: 'low-angle', target: [-12.9, 0.4, -2.9], dist: 9, angle: 230},
    {t: 32, type: 'orbit', target: [-11, 1, -2], dist: 15, height: 4, angle: 160, speed: 14, transition: 'flash'},
    {t: 38, type: 'establishing', target: [0, 0, 0], dist: 46, height: 20, angle: 300},
    {t: 46, type: 'hero-follow', dist: 5, angle: 20},
    {t: 51, type: 'wide', target: 'hero', dist: 13, height: 3, angle: 200},
    {t: 55.5, type: 'hero-close', angle: -35},
    {t: 58, type: 'low-angle', target: [DONUT[0], 0.3, DONUT[2]], dist: 11, angle: 150},
    {t: 64, type: 'orbit', target: [DONUT[0], 1, DONUT[2]], dist: 17, height: 5, angle: 40, speed: 9},
    {t: 74, type: 'custom', lockAngle: true, custom: sideShot(ch.slots[0], 4.6, 0.8, 0.2, 0.45, 42)},
    {t: 86, type: 'wide', target: [DONUT[0], 0.5, DONUT[2]], dist: 19, height: 2.2, angle: 250},
    {t: 96, type: 'custom', lockAngle: true, custom: sideShot(ch.slots[1], 3.2, 0.9, -0.25, 0.5, 38)},
    {t: 108, type: 'drone-rise', target: [DONUT[0], 0, DONUT[2]], from: 8, to: 700, transition: 'whip'},
    {t: 113, type: 'city-aerial', target: [DONUT[0], 0, DONUT[2]], height: 320, angle: 60, speed: 6},
    {t: 118, type: 'earth-approach', from: 1.25, to: 3.0, transition: 'flash'},
    {t: 130, type: 'earth-orbit', dist: 3.0, speed: 4},
    {t: 142, type: 'hero-close', angle: 15, transition: 'fade'},
    {t: 146, type: 'wide', target: [DONUT[0], 0.3, DONUT[2]], dist: 10, height: 3, angle: 160},
  ],
  shakes: [
    {t: 17, strength: 0.25, decay: 1},
    {t: 32, strength: 0.5, decay: 0.8},
    {t: 58, strength: 0.2, decay: 0.6},
  ],

  reactions: [
    {t: 4, until: 5.2, type: 'eat', who: 'hero'},
    {t: 6.8, until: 8, type: 'eat', who: 'hero'},
    {t: 15.5, until: 17.5, type: 'flinch', who: 'hero'},
    {t: 15.6, until: 17.5, type: 'surprised', who: 'crowd'},
    {t: 20, until: 24, type: 'point', who: 'crowd'},
    {t: 22, until: 30, type: 'phone', who: 'crowd'},
    {t: 30, until: 33, type: 'surprised', who: 'hero'},
    {t: 31, until: 62, type: 'panic', who: 'crowd'},
    {t: 38, until: 42, type: 'point', who: 'hero'},
    {t: 56.6, until: 57.3, type: 'throw', who: 'hero'},
    {t: 64, until: 72, type: 'surprised', who: 'hero'},
  ],

  sfx: [
    {t: 15, name: 'riser', volume: 0.6},
    {t: 17, name: 'impact', volume: 0.6},
    {t: 20, name: 'rumble', volume: 0.6},
    {t: 32, name: 'boom', volume: 0.8},
    {t: 38, name: 'crowd', volume: 0.5},
    {t: 46, name: 'whoosh', volume: 0.6},
    {t: 56.9, name: 'whoosh', volume: 0.5},
    {t: 58, name: 'impact', volume: 0.35},
    {t: 64, name: 'heartbeat', volume: 0.6},
    {t: 96, name: 'wind', volume: 0.4},
    {t: 108, name: 'whoosh', volume: 0.7},
    {t: 118, name: 'riser', volume: 0.6},
    {t: 130, name: 'rumble', volume: 0.5},
  ],
  bgm: [
    {t: 0, name: 'calm', volume: 0.4},
    {t: 15, name: 'tension', volume: 0.45},
    {t: 46, name: 'epic', volume: 0.48},
    {t: 64, name: 'tension', volume: 0.4},
    {t: 108, name: 'epic', volume: 0.48},
    {t: 130, name: 'sad', volume: 0.45},
  ],

  hero: {
    name: 'ユウタ',
    shirt: '#2f6fd6',
    pants: '#2a2f3a',
    hair: '#1a1a1a',
    faceWhenIdle: DONUT,
    item: {Model: Donut, throwAt: 56.95, to: DONUT, flight: 1.0, arc: 3.5},
    path: [
      {t: 0, x: -40, z: -5.6},
      {t: 9, x: -18, z: -5.6},
      {t: 15.5, x: -18, z: -5.6},
      {t: 17.5, x: -21, z: -5.9},
      {t: 46, x: -21, z: -5.9},
      {t: 51, x: -8, z: -5.6},
      {t: 56.6, x: 4, z: -5.6},
      {t: 57.4, x: 4.3, z: -5.6},
      {t: 62, x: HERO_END.x, z: HERO_END.z},
    ],
  },
  crowd: {count: 60, seed: 9, standingRatio: 0.35},
  world: WORLD,
  earth: {lat: 35.66, lon: 139.7, color: '#ffb020', landCover: {color: '#5a3018', amount: [[118, 0], [127, 0.92, 'out'], [DURATION, 0.92]]}},
  ending: {t: 150, text: '人類は\n{{肺}}のおかげで助かった', sub: '…ユウタのドーナツだけは、助からなかった', say: '人類は、肺のおかげで助かった。……ユウタのドーナツだけは、助からなかった。'},
  voice: {speaker: 13, credit: 'VOICEVOX:青山龍星', showCredit: 'always', speedScale: 1.15, maxSpeed: 1.4, duck: 0.35},
  Effects: AntsEffects,
};

