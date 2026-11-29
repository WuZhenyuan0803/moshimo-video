/**
 * 巨大アリの動き（振り付け）。経由点を決めるだけで、歩き方・押し合い・建物の回避は共通部品がやる。
 */
import {mulberry32, sample} from '../../engine/math';
import {buildSwarm, type Swarm, type SwarmMemberDef} from '../../engine/swarm';
import type {Track, Vec3, WorldDef} from '../../engine/types';
import {buildLayout, type AABB} from '../../world/layout';

export const WORLD: WorldDef = {seed: 7, cars: false, sky: [[0, 0], [155, 0.15]]};
/** パンくず（ドーナツのかけら）が落ちた場所 */
export const CRUMB = {x: -17.4, z: -5.35};
/** ドーナツが落ちる場所（メイン通りの車道） */
export const DONUT: Vec3 = [6, 0, 1];
export const HERO_END = {x: 20, z: -5.6};
export const DURATION = 156;

/** 体長(m) の推移（数値表示と同じ） */
export const LEN: Track = [[0, 0.005], [15, 0.005], [17, 0.05, 'in'], [20, 0.5], [24, 1], [32, 4], [DURATION, 4]];
/** 弱り具合（0..1） */
export const WEAK: Track = [[0, 0], [64, 0], [80, 0.45], [100, 0.8], [125, 1]];
export const lenAt = (t: number) => sample(LEN, t, 0.005);

/** 主人公の足元で成長する6匹：最終位置（体長4mの時）のパンくずからのずれ */
export const LINE_OFFSETS: [number, number][] = [
  [4.5, 2.6],
  [9.0, 0.4],
  [5.2, 6.6],
  [12.5, 4.0],
  [2.2, 6.4],
  [8.3, 8.6],
];

const insideAny = (x: number, z: number, m: number, boxes: AABB[]) => boxes.some((b) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m);

let cache: {members: SwarmMemberDef[]; slots: [number, number][]; swarm: Swarm; obstacles: AABB[]} | null = null;

export const antsChoreo = () => {
  if (cache) return cache;
  const layout = buildLayout(WORLD);
  const obstacles = layout.obstacles;
  const r = mulberry32(42);

  // ---- ドーナツの周りの集合場所（車道・交差点。建物・小物・主人公の近くは避ける） ----
  const slots: [number, number][] = [];
  for (let ring = 0; ring < 7 && slots.length < 44; ring++) {
    const rad = 4.5 + ring * 4.4;
    const n = Math.floor((2 * Math.PI * rad) / 4.6);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + ring * 0.37;
      const x = DONUT[0] + Math.cos(a) * rad;
      const z = DONUT[2] + Math.sin(a) * rad;
      const onRoad = Math.abs(z) < 3.6 || Math.abs(x) < 3.6;
      if (!onRoad) continue;
      if (Math.hypot(x - HERO_END.x, z - HERO_END.z) < 8) continue;
      if (insideAny(x, z, 1.6, obstacles)) continue;
      slots.push([x, z]);
    }
  }

  const members: SwarmMemberDef[] = [];
  const face: Vec3 = DONUT;
  // ---- 足元の6匹：成長後その場で待ち、46秒から行進 ----
  LINE_OFFSETS.forEach(([ox, oz], i) => {
    const hx = CRUMB.x + ox;
    const hz = CRUMB.z + oz;
    const s = slots[i];
    const tm = 46 + i * 0.5;
    members.push({
      seed: i * 0.37,
      faceWhenIdle: face,
      waypoints: [
        {t: 0, x: hx, z: hz},
        {t: tm, x: hx, z: hz},
        {t: tm + 12 + r() * 3, x: s[0], z: s[1]},
        {t: 72, x: s[0] + (r() - 0.5) * 1.6, z: s[1] + (r() - 0.5) * 0.8},
        {t: 88, x: s[0] + (r() - 0.5) * 1.0, z: s[1] + (r() - 0.5) * 0.6},
        {t: 100, x: s[0], z: s[1]},
      ],
    });
  });
  // ---- 通りの奥から入ってくる群れ ----
  const nIn = Math.min(34, slots.length - LINE_OFFSETS.length);
  for (let j = 0; j < nIn; j++) {
    const i = LINE_OFFSETS.length + j;
    const along = r() < 0.6;
    const sign = r() < 0.5 ? 1 : -1;
    const lane = (r() - 0.5) * 5;
    const far = 85 + r() * 25;
    const sx = along ? sign * far : lane;
    const sz = along ? lane : sign * far;
    // いったん交差点の手前（ぶらぶら）→ ドーナツへ
    const ax = along ? sign * (24 + r() * 30) : (r() - 0.5) * 4;
    const az = along ? (r() - 0.5) * 5 : sign * (14 + r() * 20);
    const s = slots[i];
    const t0 = 28 + r() * 8;
    const tm = 47 + r() * 6;
    members.push({
      seed: i * 0.37,
      faceWhenIdle: face,
      waypoints: [
        {t: 0, x: sx, z: sz},
        {t: t0, x: sx, z: sz},
        {t: t0 + 12 + r() * 4, x: ax, z: az},
        {t: tm, x: ax + (r() - 0.5) * 2, z: az + (r() - 0.5) * 1},
        {t: tm + 10 + r() * 4, x: s[0], z: s[1]},
        {t: 74, x: s[0] + (r() - 0.5) * 1.6, z: s[1] + (r() - 0.5) * 0.8},
        {t: 90, x: s[0] + (r() - 0.5) * 1.0, z: s[1] + (r() - 0.5) * 0.6},
        {t: 102, x: s[0], z: s[1]},
      ],
    });
  }
  const swarm = buildSwarm(members, DURATION, obstacles, (t) => (lenAt(t) > 0.6 ? lenAt(t) * 0.3 : 0));
  cache = {members, slots, swarm, obstacles};
  return cache;
};
