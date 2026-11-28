/**
 * もしも自分の周りだけ重力がどんどん強くなったら？
 * 重力は「1分ごとに約2倍」。経過時間（作中）と重力（G）は G = 2^(分) で一致させている。
 * 主人公（輪の中心）だけは影響を受けない。
 *
 * 数値の根拠（演出上の目安）
 * - 体重60kgの人の重さ = 60 × G
 * - 5G前後で人は立っていられない（戦闘機パイロットも耐Gスーツありで9G・数秒が限界）
 * - 空気の層の厚さ（スケールハイト）は重力に反比例：地上8.4km → 1万Gで約84cm
 * - 地球がブラックホールになるのはシュワルツシルト半径 約8.9mm（直径 約1.8cm）まで縮んだとき
 */
import type {ThemeConfig} from '../../engine/types';
import {formatJa} from '../../ui/format';
import {EARTH_R, latLonToVec} from '../../camera/shots';

const HERO_STOP = {x: -6.4, z: -5.6};

const fmtG = (v: number) => (v < 10 ? v.toFixed(1) : formatJa(Math.round(v)));
const fmtR = (v: number) => (v < 1000 ? `${v.toFixed(v < 10 ? 1 : 0)}m` : `${formatJa(Math.round(v / 1000))}km`);

export const gravityTheme: ThemeConfig = {
  id: 'gravity',
  title: 'もしも自分の周りだけ\n重力がどんどん強くなったら？',
  titleSay: 'もしも、自分の周りだけ、重力がどんどん強くなったら。',
  tagline: '重力は1分ごとに2倍',
  duration: 156,
  teaser: {from: 92, length: 4, caption: '開始から{{たった10分}}。\n彼の足元は…', say: '開始から、たった十分。彼の足元は、こうなった。'},
  source: [HERO_STOP.x, 1, HERO_STOP.z],

  // 作中の経過時間（秒）。G = 2^(分) になるように対応させている
  clock: {
    track: [[0, 0], [12, 35], [20, 79], [32, 139], [45, 199], [58, 294], [72, 399], [88, 598], [102, 797], [118, 1196], [135, 1794], [150, 2392], [156, 2400]],
  },
  metrics: [
    {
      id: 'g',
      label: '重力',
      unit: 'G',
      color: 'yellow',
      format: fmtG,
      showFrom: 8,
      track: [[0, 1], [12, 1.5], [20, 2.5], [32, 5], [45, 10], [58, 30], [72, 100], [88, 1000], [102, 1e4], [118, 1e6], [135, 1e9], [150, 1e12], [156, 1e12]],
    },
    {
      id: 'weight',
      label: '体重60kgの人',
      unit: 'kg',
      color: 'yellow',
      showFrom: 20,
      track: [[0, 60], [12, 90], [20, 150], [32, 300], [45, 600], [58, 1800], [72, 6000], [88, 6e4], [102, 6e5], [118, 6e7], [135, 6e10], [150, 6e13], [156, 6e13]],
    },
    {
      id: 'r',
      label: '重力の輪',
      color: 'orange',
      format: fmtR,
      showFrom: 8,
      track: [[0, 0], [10, 0], [14, 1.5], [20, 5], [32, 8], [45, 20], [58, 25], [72, 40], [88, 80], [102, 2000, 'in'], [118, 1.5e6, 'in'], [135, 6.4e6], [156, 6.4e6]],
    },
  ],
  scale: [
    {t: 0, label: '足元'},
    {t: 45, label: '交差点'},
    {t: 102, label: '街'},
    {t: 118, label: '日本'},
    {t: 135, label: '地球'},
  ],

  field: {
    strength: 'g',
    radius: 'r',
    center: 'hero',
    rules: [
      {above: 1.8, type: 'heavy'},
      {above: 4.5, type: 'crawl'},
    ],
    crush: true,
    crater: {radius: [[88, 0], [92, 30, 'out'], [156, 30]], depth: [[88, 0], [93, 9, 'out'], [156, 9]]},
  },

  captions: [
    {t: 3, text: '朝8時。会社員の{{ユウタ}}は\nいつもの道を歩いていた', say: '朝8時。会社員のユウタは、いつもの道を歩いていた。'},
    {t: 8, text: 'この日から、ユウタの周りだけ\n重力が強くなり始める', say: 'この日から、ユウタの周りだけ、重力が強くなり始める。'},
    {t: 13, text: '重力{{1.5G}}。\n隣の人が急に足を止めた', say: '重力、1.5G。隣を歩く人が、急に足を止めた。'},
    {t: 20, text: '{{2G}}を超えると\n体重60kgの人は{{120kg}}に', say: '2Gを超えると、体重60キロの人は、120キロになる。'},
    {t: 26, text: '周りの人が\nユウタを避けて歩き始めた', say: '周りの人が、なぜかユウタを避けて歩き始めた。'},
    {t: 32, text: '{{5G}}。\n輪の中の人は立っていられない', sub: '戦闘機パイロットでも数秒が限界の重さ', say: '5G。輪の中の人は、もう立っていられない。'},
    {t: 39, text: '人々は這って\n輪の外へ逃げ出す', say: '人々は這うようにして、輪の外へ逃げ出す。'},
    {t: 45, text: '{{10G}}。\n輪は半径[[20m]]に広がった', say: '10G。輪は、半径20メートルに広がった。'},
    {t: 52, text: '車のサスペンションが底を打ち\n街灯が折れ曲がる', say: '車のサスペンションが底を打ち、街灯が、折れ曲がる。'},
    {t: 58, text: 'ここでようやく\nユウタは異変に気づいた', say: 'ここでようやく、ユウタは異変に気づいた。'},
    {t: 64, text: '{{30G}}。\nユウタの周りから人が消えた', say: '30G。ユウタの周りから、人が消えた。'},
    {t: 72, text: '{{100G}}。\nビルが上の階から潰れていく', sub: '体重60kgの人は{{6トン}}', say: '100G。ビルが、上の階から潰れていく。'},
    {t: 80, text: '空気が輪の中へ流れ込み\n強い風が吹き荒れる', say: '空気が輪の中へ流れ込み、強い風が吹き荒れる。'},
    {t: 88, text: '{{1000G}}。\n交差点ごと地面が沈んだ', say: '千G。交差点ごと、地面が沈んだ。'},
    {t: 95, text: '残ったのは\nユウタが立つ足場だけ', say: '残ったのは、ユウタが立つ、足場だけ。'},
    {t: 102, text: '{{1万G}}。\n輪は[[街全体]]へ', say: '一万G。輪は、街全体へ広がる。'},
    {t: 110, text: '空気の層の厚さは\nわずか{{84cm}}に', sub: 'ふだんは約8.4km', say: '空気の層の厚さは、わずか84センチになった。'},
    {t: 118, text: '{{100万G}}。\n輪は[[日本列島]]を超えた', say: '百万G。輪は、日本列島を超えた。'},
    {t: 126, text: '海がユウタに向かって\n流れ込み始める', say: '海が、ユウタに向かって流れ込み始める。'},
    {t: 135, text: '地球全体が\nユウタへ向かって縮み始めた', say: 'そして地球全体が、ユウタへ向かって縮み始めた。'},
    {t: 142, text: '地球がブラックホールになるのは\n直径{{1.8cm}}まで縮んだとき', sub: 'ビー玉ほどの大きさ', say: '地球がブラックホールになるのは、直径1.8センチまで縮んだとき。'},
  ],

  shots: [
    {t: 0, type: 'establishing', target: 'hero', dist: 38, height: 16, angle: 220},
    {t: 3, type: 'hero-follow', dist: 4.2},
    {t: 8, type: 'wide', target: 'hero', dist: 9, height: 2, angle: 70},
    {t: 13, type: 'low-angle', target: 'hero', dist: 3.5, angle: 140},
    {t: 17, type: 'hero-close', angle: 25},
    {t: 20, type: 'wide', target: 'hero', dist: 11, height: 3, angle: 60},
    {t: 26, type: 'hero-follow', dist: 7, height: 2.5, angle: 25},
    {t: 32, type: 'low-angle', target: 'hero', dist: 7, angle: 200, shakeMul: 1.2},
    {t: 39, type: 'crowd', target: 'hero', dist: 9, angle: -30},
    {t: 45, type: 'orbit', target: 'hero', dist: 16, height: 6, angle: 150, speed: 14},
    {t: 52, type: 'wide', target: 'hero', dist: 14, height: 3, angle: 300},
    {t: 58, type: 'hero-close', angle: -20, transition: 'flash'},
    {t: 63, type: 'establishing', target: 'hero', dist: 24, height: 12, angle: 120},
    {t: 72, type: 'establishing', target: 'hero', dist: 34, height: 15, angle: 40, shakeMul: 1.5},
    {t: 80, type: 'orbit', target: 'hero', dist: 32, height: 10, angle: 230, speed: 10},
    {t: 88, type: 'establishing', target: 'hero', dist: 48, height: 38, angle: 150, transition: 'flash', shakeMul: 1.3},
    {t: 95, type: 'wide', target: 'hero', dist: 45, height: 18, angle: 200},
    {t: 102, type: 'drone-rise', target: 'hero', from: 30, to: 900, transition: 'whip'},
    {t: 110, type: 'city-aerial', target: 'hero', height: 1500, angle: 60, speed: 6},
    {t: 118, type: 'earth-approach', from: 1.3, to: 3.0, transition: 'flash'},
    {t: 128, type: 'earth-orbit', dist: 3.0, speed: 4},
    {t: 135, type: 'earth-orbit', dist: 2.7, speed: 3, angle: 20},
    // 縮みきった地球（ビー玉）を画面の上の方に映す
    {
      t: 147,
      type: 'custom',
      stage: 'earth',
      transition: 'fade',
      custom: ({local}) => {
        const F = latLonToVec(35.66, 139.7, EARTH_R);
        const L = Math.hypot(...F);
        const n = F.map((v) => v / L);
        // 画面の上方向（ワールドのyから視線方向成分を除いたもの）
        const up = [-n[0] * n[1], 1 - n[1] * n[1], -n[2] * n[1]];
        const ul = Math.hypot(...up);
        const d = 75 - local * 2;
        return {
          pos: [F[0] + n[0] * d, F[1] + n[1] * d, F[2] + n[2] * d],
          look: [F[0] - (up[0] / ul) * 13, F[1] - (up[1] / ul) * 13, F[2] - (up[2] / ul) * 13],
          fov: 40,
        };
      },
    },
  ],
  shakes: [
    {t: 32, strength: 0.3, decay: 1},
    {t: 72, strength: 0.9, decay: 0.8},
    {t: 76, strength: 0.6, decay: 0.8},
    {t: 80, strength: 0.5, decay: 1.5},
    {t: 88, strength: 1.0, decay: 1.2},
    {t: 92, strength: 0.5, decay: 1},
    {t: 135, strength: 0.4, decay: 2},
  ],

  reactions: [
    {t: 36, until: 62, type: 'panic', who: 'crowd'},
    {t: 72, until: 82, type: 'lookUp', who: 'crowd'},
    {t: 89, until: 101, type: 'phone', who: 'crowd'},
    {t: 58, until: 60.5, type: 'surprised', who: 'hero'},
    {t: 62, until: 70, type: 'lookUp', who: 'hero'},
    {t: 73, until: 80, type: 'shield', who: 'hero'},
    {t: 88, until: 90, type: 'flinch', who: 'hero'},
    {t: 104, until: 116, type: 'lookUp', who: 'hero'},
  ],

  sfx: [
    {t: 12, name: 'heartbeat', volume: 0.7},
    {t: 20, name: 'heartbeat', volume: 0.8},
    {t: 32, name: 'impact', volume: 0.8},
    {t: 45, name: 'rumble', volume: 0.7},
    {t: 52, name: 'impact', volume: 0.6},
    {t: 58, name: 'beep', volume: 0.4},
    {t: 72, name: 'boom', volume: 1},
    {t: 74, name: 'rumble', volume: 0.8},
    {t: 80, name: 'wind', volume: 0.9},
    {t: 88, name: 'boom', volume: 1},
    {t: 89, name: 'rumble', volume: 0.9},
    {t: 95, name: 'crowd', volume: 0.4},
    {t: 102, name: 'whoosh', volume: 0.8},
    {t: 110, name: 'wind', volume: 0.6},
    {t: 118, name: 'riser', volume: 0.7},
    {t: 135, name: 'boom', volume: 0.8},
  ],
  bgm: [
    {t: 0, name: 'calm', volume: 0.42},
    {t: 32, name: 'tension', volume: 0.48},
    {t: 72, name: 'epic', volume: 0.52},
    {t: 135, name: 'sad', volume: 0.5},
  ],

  hero: {
    name: 'ユウタ',
    shirt: '#2f6fd6',
    pants: '#2a2f3a',
    hair: '#1a1a1a',
    faceWhenIdle: [0, 1, 0],
    path: [
      {t: 0, x: -42, z: -5.6},
      {t: 30, x: HERO_STOP.x, z: HERO_STOP.z},
    ],
  },
  crowd: {count: 70, seed: 5, standingRatio: 0.35},
  world: {
    seed: 7,
    sky: [[0, 0], [100, 0.1], [112, 0.9], [118, 1.1]],
    traffic: [[0, 1], [44, 1], [46.5, 0]],
  },
  earth: {
    lat: 35.66,
    lon: 139.7,
    spread: [[118, 3], [126, 25], [135, 60], [150, 120]],
    color: '#5aa8ff',
    collapse: [[135, 0], [150, 0.985, 'in'], [156, 0.985]],
  },
  ending: {
    t: 150,
    text: '地球の中心は\n{{ユウタ}}になった',
    sub: '…それでも体重計は、今日も{{60kg}}を指していた',
    say: '地球の中心は、ユウタになった。……それでも体重計は、今日も60キロを指していた。',
  },
  voice: {speaker: 13, credit: 'VOICEVOX:青山龍星', speedScale: 1.15, maxSpeed: 1.4, duck: 0.35},
};
