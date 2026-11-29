/**
 * 群れの動き（共通部品）：虫・動物・ロボットなど「人以外の大勢」を経由点で動かす。
 * - 経由点 {t,x,z} の間は自動で歩く（同じ座標を続ければ止まる）
 * - 歩いた距離・向き・速さはあらかじめ表にする → 純関数で毎フレーム同じ結果
 * - 建物への貫通防止、群れ同士の押し合い（大きさに合わせた半径）
 */
import type {AABB} from '../world/layout';
import {pushOutOfBoxes, separate} from './collision';
import {lerpAngle, smoothstep} from './math';
import {DT} from './simulation';
import type {Vec3} from './types';

export interface SwarmWaypoint {
  t: number;
  x: number;
  z: number;
}

export interface SwarmMemberDef {
  waypoints: SwarmWaypoint[];
  /** 止まっている時に向く先（省略時は進行方向を保持） */
  faceWhenIdle?: Vec3;
  seed: number;
}

export interface Swarm {
  members: SwarmMemberDef[];
  x: Float32Array[];
  z: Float32Array[];
  yaw: Float32Array[];
  dist: Float32Array[];
  speed: Float32Array[];
  n: number;
}

const posAt = (wp: SwarmWaypoint[], t: number): [number, number] => {
  if (t <= wp[0].t) return [wp[0].x, wp[0].z];
  for (let i = 1; i < wp.length; i++) {
    if (t <= wp[i].t) {
      const a = wp[i - 1];
      const b = wp[i];
      const k = smoothstep(a.t, b.t, t);
      return [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k];
    }
  }
  const l = wp[wp.length - 1];
  return [l.x, l.z];
};

/** radiusAt(t)：その時刻の体の半径（建物に入り込まないための余白） */
export const buildSwarm = (members: SwarmMemberDef[], duration: number, obstacles: AABB[], radiusAt: (t: number) => number): Swarm => {
  const n = Math.ceil((duration + 2) / DT) + 2;
  const sw: Swarm = {members, x: [], z: [], yaw: [], dist: [], speed: [], n};
  for (const m of members) {
    const X = new Float32Array(n);
    const Z = new Float32Array(n);
    const Y = new Float32Array(n);
    const D = new Float32Array(n);
    const S = new Float32Array(n);
    let yaw = 0;
    {
      const [x1, z1] = posAt(m.waypoints, m.waypoints[0].t + 1);
      const [x0, z0] = posAt(m.waypoints, m.waypoints[0].t);
      if (Math.hypot(x1 - x0, z1 - z0) > 1e-4) yaw = Math.atan2(x1 - x0, z1 - z0);
    }
    for (let k = 0; k < n; k++) {
      const t = k * DT;
      let [x, z] = posAt(m.waypoints, t);
      const r = radiusAt(t);
      if (r > 0.2) [x, z] = pushOutOfBoxes(x, z, r, obstacles);
      X[k] = x;
      Z[k] = z;
      if (k > 0) {
        const dx = x - X[k - 1];
        const dz = z - Z[k - 1];
        const step = Math.hypot(dx, dz);
        D[k] = D[k - 1] + step;
        S[k] = step / DT;
        let desired = yaw;
        if (S[k] > Math.max(0.02, r * 0.05)) desired = Math.atan2(dx, dz);
        else if (m.faceWhenIdle) desired = Math.atan2(m.faceWhenIdle[0] - x, m.faceWhenIdle[2] - z);
        yaw = lerpAngle(yaw, desired, 1 - Math.exp(-DT * 5));
      }
      Y[k] = yaw;
    }
    sw.x.push(X);
    sw.z.push(Z);
    sw.yaw.push(Y);
    sw.dist.push(D);
    sw.speed.push(S);
  }
  return sw;
};

const at = (arr: Float32Array, t: number) => {
  const f = Math.max(0, Math.min(arr.length - 1, t / DT));
  const i = Math.floor(f);
  const k = f - i;
  return arr[i] + ((arr[Math.min(i + 1, arr.length - 1)] ?? arr[i]) - arr[i]) * k;
};

export interface SwarmState {
  i: number;
  x: number;
  z: number;
  yaw: number;
  dist: number;
  speed: number;
  seed: number;
}

/** 時刻 t の全員の状態（体の半径 r で押し合い・建物から押し出し） */
export const swarmAt = (sw: Swarm, t: number, r: number, obstacles: AABB[]): SwarmState[] => {
  const out: SwarmState[] = sw.members.map((m, i) => ({i, x: at(sw.x[i], t), z: at(sw.z[i], t), yaw: 0, dist: at(sw.dist[i], t), speed: at(sw.speed[i], t), seed: m.seed}));
  out.forEach((s, i) => {
    // 角度は補間せず最寄りの値（±πの境目で回らないように）
    s.yaw = sw.yaw[i][Math.max(0, Math.min(sw.n - 1, Math.round(t / DT)))];
  });
  if (r > 0.2) {
    const pts = out.map((s) => ({x: s.x, z: s.z}));
    separate(pts, r, obstacles, 2);
    out.forEach((s, i) => {
      s.x = pts[i].x;
      s.z = pts[i].z;
    });
  }
  return out;
};
