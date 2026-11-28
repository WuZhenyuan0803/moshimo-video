/**
 * カメラワーク（共通部品）。ショットの種類ごとに「ショット内の経過時間 → カメラ位置/注視点」を計算する。
 * テーマ側は shots: [{t, type, ...}] を並べるだけ。切り替えは基本カット割り。
 */
import {keepCameraOut, springArm, type Solid} from '../engine/collision';
import {clamp, ease, fbm1, lerp} from '../engine/math';
import {carPos, frameAt, heroPosAt, type Frame, type Sim} from '../engine/simulation';
import type {CameraPose, Shot, Vec3} from '../engine/types';

export const EARTH_R = 100; // 地球ステージでの地球半径（シーン単位）

export interface CameraResult extends CameraPose {
  stage: 'ground' | 'earth';
  shotIndex: number;
  local: number;
  dur: number;
  shot: Shot;
}

const deg = (d: number) => (d * Math.PI) / 180;

export const isEarthShot = (s: Shot) => s.type === 'earth-approach' || s.type === 'earth-orbit' || s.stage === 'earth';

const targetOf = (sim: Sim, s: Shot, t: number): Vec3 => {
  const tg = s.target ?? 'source';
  if (tg === 'hero') {
    const h = heroPosAt(sim, t);
    return [h[0], 1.45, h[2]];
  }
  if (tg === 'source') return sim.theme.source;
  return tg;
};

/** 緯度経度 → 地球ステージ上の座標 */
export const latLonToVec = (lat: number, lon: number, r: number): Vec3 => {
  const phi = deg(90 - lat);
  const th = deg(lon + 180);
  return [-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th)];
};

const shotPose = (sim: Sim, s: Shot, t: number, local: number, dur: number): CameraPose => {
  const k = clamp(local / Math.max(0.001, dur));
  const tg = targetOf(sim, s, t);
  const hero = heroPosAt(sim, t);
  const src = sim.theme.source;
  const dolly = 1 + (s.dolly ?? 0) * ease('inOut', k);
  const ang = deg(s.angle ?? 30) + deg(s.speed ?? 0) * local;
  const around = (dist: number, h: number): Vec3 => [tg[0] + Math.sin(ang) * dist, tg[1] + h, tg[2] + Math.cos(ang) * dist];
  switch (s.type) {
    case 'establishing': {
      const d = (s.dist ?? 45) * lerp(1.15, 0.9, ease('out', k)) * dolly;
      return {pos: around(d, s.height ?? 22), look: tg, fov: s.fov ?? 40};
    }
    case 'wide':
      return {pos: around((s.dist ?? 22) * dolly, s.height ?? 4), look: tg, fov: s.fov ?? 45};
    case 'hero-close': {
      // 主人公の顔の正面やや斜め
      const hy = sim.hero.yaw[Math.min(sim.n - 1, Math.round(t * 30))];
      const a = hy + deg(s.angle ?? 25);
      const d = (s.dist ?? 2.2) * dolly;
      return {pos: [hero[0] + Math.sin(a) * d, 1.55 + (s.height ?? 0), hero[2] + Math.cos(a) * d], look: [hero[0], 1.45, hero[2]], fov: s.fov ?? 35};
    }
    case 'hero-follow': {
      const hy = sim.hero.yaw[Math.min(sim.n - 1, Math.round(t * 30))];
      const d = (s.dist ?? 4.5) * dolly;
      const a = hy + Math.PI + deg(s.angle ?? 15);
      return {pos: [hero[0] + Math.sin(a) * d, 1.4 + (s.height ?? 1.0), hero[2] + Math.cos(a) * d], look: [hero[0] + Math.sin(hy) * 1.2, 1.3, hero[2] + Math.cos(hy) * 1.2], fov: s.fov ?? 50};
    }
    case 'over-shoulder': {
      const dx = src[0] - hero[0];
      const dz = src[2] - hero[2];
      const a = Math.atan2(dx, dz) + Math.PI + deg(s.angle ?? 18);
      const d = (s.dist ?? 1.8) * dolly;
      return {pos: [hero[0] + Math.sin(a) * d, 1.7 + (s.height ?? 0), hero[2] + Math.cos(a) * d], look: [src[0], src[1] * 0.6 + 1, src[2]], fov: s.fov ?? 45};
    }
    case 'low-angle':
      // 人を見上げる時は顔あたり、建物や装置を見上げる時は上の方を見る
      return {pos: around((s.dist ?? 8) * dolly, s.height ?? 0.4 - tg[1]), look: [tg[0], tg[1] + (s.target === 'hero' ? 0.1 : 2), tg[2]], fov: s.fov ?? 60};
    case 'top-down': {
      const h = (s.height ?? 40) * dolly;
      return {pos: [tg[0] + 0.01, h, tg[2] + 0.01], look: [tg[0], 0, tg[2]], fov: s.fov ?? 50, roll: ang};
    }
    case 'orbit':
      return {pos: around((s.dist ?? 14) * dolly, s.height ?? 5), look: tg, fov: s.fov ?? 45};
    case 'crowd': {
      // 道路側のやや高い位置から、歩道の人々を斜めに見下ろしつつ横移動
      // （低いと停車中の車や手前の人に遮られるので、頭上を越える高さにする）
      const d = s.dist ?? 8;
      const a = deg(s.angle ?? 35);
      const u = lerp(-3, 3, ease('inOut', k));
      const side = tg[2] < 0 ? 1 : -1; // 道路側
      return {pos: [tg[0] + u + Math.sin(a) * d, 4.2 + (s.height ?? 0), tg[2] + side * Math.cos(a) * d], look: [tg[0] + u, 1.0, tg[2]], fov: s.fov ?? 40};
    }
    case 'drone-rise': {
      const h = lerp(s.from ?? 3, s.to ?? 400, ease('in', k));
      const d = Math.max(8, h * 0.6);
      return {pos: around(d, h), look: [tg[0], 0, tg[2]], fov: s.fov ?? 50};
    }
    case 'city-aerial': {
      const h = (s.height ?? 600) * dolly;
      return {pos: around(h * 0.9, h), look: [tg[0], 0, tg[2]], fov: s.fov ?? 45};
    }
    case 'earth-approach':
    case 'earth-orbit': {
      const e = sim.theme.earth ?? {lat: 35.68, lon: 139.76, spread: []};
      // from/to は地球半径の倍数（1.05 = 地表すれすれ, 3.5 = 地球全体）
      const r = EARTH_R * (s.type === 'earth-approach' ? lerp(s.from ?? 1.15, s.to ?? 3.6, ease('inOut', k)) : (s.dist ?? 3.2));
      const lonOff = (s.speed ?? (s.type === 'earth-orbit' ? 4 : 0)) * local + (s.angle ?? 0);
      const latOff = s.type === 'earth-approach' ? lerp(-8, 0, k) : 0;
      const p = latLonToVec(e.lat + latOff - 12, e.lon + lonOff, r);
      const look = latLonToVec(e.lat, e.lon, EARTH_R * 0.2);
      return {pos: p, look, fov: s.fov ?? 40};
    }
    case 'custom':
      if (!s.custom) throw new Error('custom ショットには custom 関数が必要です');
      return s.custom({t, local, dur, hero, source: src});
  }
};

/** カメラが避けるべき物体（建物・小物・車・人） */
const solidsAt = (sim: Sim, t: number, frame?: Frame, people = true): Solid[] => {
  const out: Solid[] = sim.layout.buildings.map((b) => ({x0: b.x - b.w / 2, x1: b.x + b.w / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2, h: b.h + 1}));
  for (const o of sim.layout.obstacles) if (o.x1 - o.x0 < 3 && o.z1 - o.z0 < 3) out.push({x0: o.x0 - 0.2, x1: o.x1 + 0.2, z0: o.z0 - 0.2, z1: o.z1 + 0.2, h: 6.5});
  sim.layout.cars.forEach((c, i) => {
    const p = carPos(sim, i, t);
    const L = c.kind === 'bus' ? 5.2 : 2.4;
    const along = c.axis === 'x' ? [L, 1] : [1, L];
    out.push({x0: p.x - along[0], x1: p.x + along[0], z0: p.z - along[1], z1: p.z + along[1], h: c.kind === 'bus' ? 3.2 : 1.9});
  });
  if (frame && people) for (const p of [frame.hero, ...frame.crowd]) out.push({x0: p.x - 0.35, x1: p.x + 0.35, z0: p.z - 0.35, z1: p.z + 0.35, h: 1.95});
  return out;
};

const AUTO_ANGLE: Shot['type'][] = ['establishing', 'wide', 'hero-close', 'low-angle', 'orbit', 'crowd'];
const OFFSETS = [0, 20, -20, 40, -40, 60, -60, 90, -90, 120, -120, 150, -150, 180];

/** ショットの「被写体」。カメラはここから見通せる位置に置く */
const anchorOf = (sim: Sim, s: Shot, t: number, pose: CameraPose): Vec3 => {
  if (s.type === 'hero-follow' || s.type === 'over-shoulder' || s.type === 'hero-close') {
    const h = heroPosAt(sim, t);
    return [h[0], 1.5, h[2]];
  }
  return pose.look;
};

const rotateAround = (p: Vec3, c: Vec3, a: number): Vec3 => {
  const dx = p[0] - c[0];
  const dz = p[2] - c[2];
  const cs = Math.cos(a);
  const sn = Math.sin(a);
  return [c[0] + dx * cs + dz * sn, p[1], c[2] - dx * sn + dz * cs];
};

const freeRatio = (anchor: Vec3, pos: Vec3, solids: Solid[], skip = 0.5) => {
  const r = springArm(anchor, pos, solids, 0, skip);
  const L = Math.hypot(pos[0] - anchor[0], pos[1] - anchor[1], pos[2] - anchor[2]) || 1;
  return Math.hypot(r[0] - anchor[0], r[1] - anchor[1], r[2] - anchor[2]) / L;
};

/**
 * 構図の自動補正：ショット開始時点で被写体が建物や人に隠れるなら、
 * 被写体の周りで角度をずらして見通しの良い向きを探す（ショット中は固定＝カクつかない）。
 */
const offsetCache = new WeakMap<Sim, Map<number, number>>();
const autoOffset = (sim: Sim, index: number): number => {
  let m = offsetCache.get(sim);
  if (!m) offsetCache.set(sim, (m = new Map()));
  const hit = m.get(index);
  if (hit !== undefined) return hit;
  const s = sim.theme.shots[index];
  let best = 0;
  if (AUTO_ANGLE.includes(s.type) && !s.lockAngle) {
    const t = s.t + 0.05;
    const next = sim.theme.shots[index + 1]?.t ?? sim.theme.duration;
    const pose = shotPose(sim, s, t, 0.05, next - s.t);
    const anchor = anchorOf(sim, s, t, pose);
    const solids = solidsAt(sim, t, frameAt(sim, t), s.type !== 'crowd');
    let bestR = -1;
    for (const o of OFFSETS) {
      const r = freeRatio(anchor, rotateAround(pose.pos, anchor, deg(o)), solids, s.type === 'crowd' ? 2.5 : 0.5);
      if (r > bestR + 0.02) {
        bestR = r;
        best = o;
      }
      if (r > 0.97) break;
    }
  }
  m.set(index, best);
  return best;
};

export const cameraAt = (sim: Sim, t: number, shake: number, frame?: Frame): CameraResult => {
  const shots = sim.theme.shots;
  let i = 0;
  for (let j = 0; j < shots.length; j++) if (shots[j].t <= t) i = j;
  const s = shots[i];
  const next = shots[i + 1]?.t ?? sim.theme.duration;
  const local = Math.max(0, t - s.t);
  const dur = next - s.t;
  const pose = shotPose(sim, s, t, local, dur);
  const earth = isEarthShot(s);
  if (!earth) {
    const o = autoOffset(sim, i);
    if (o !== 0) pose.pos = rotateAround(pose.pos, anchorOf(sim, s, t, pose), deg(o));
  }

  // 手持ち風の微細な揺れ＋イベントの揺れ（同じ t なら毎回同じ揺れ）
  const scale = earth ? EARTH_R * 0.02 : Math.max(0.15, Math.hypot(pose.pos[0] - pose.look[0], pose.pos[1] - pose.look[1], pose.pos[2] - pose.look[2]) * 0.02);
  const amp = (0.12 + shake * 2.2 * (s.shakeMul ?? 1)) * scale;
  const fq = 1.3 + shake * 10;
  const off: Vec3 = [fbm1(t * fq, 1) * amp, fbm1(t * fq, 2) * amp, fbm1(t * fq, 3) * amp];
  let pos: Vec3 = [pose.pos[0] + off[0], pose.pos[1] + off[1], pose.pos[2] + off[2]];
  const look: Vec3 = [pose.look[0] + off[0] * 0.5, pose.look[1] + off[1] * 0.5, pose.look[2] + off[2] * 0.5];
  if (!earth) {
    if (pos[1] < 150) pos = springArm(anchorOf(sim, s, t, pose), pos, solidsAt(sim, t, frame, s.type !== 'crowd'), 1.2, s.type === 'crowd' ? 2.5 : 0.5);
    pos = keepCameraOut(pos, sim.layout.buildings, sim.layout.obstacles);
  }
  const roll = (pose.roll ?? 0) + fbm1(t * fq, 4) * 0.02 * (shake * 2);
  return {pos, look, fov: pose.fov, roll, stage: earth ? 'earth' : 'ground', shotIndex: i, local, dur, shot: s};
};
