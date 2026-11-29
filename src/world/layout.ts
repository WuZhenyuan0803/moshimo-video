/**
 * 街のレイアウトを seed から決定論的に生成する。
 * 生成物は「プリミティブのリスト（描画用）」と「障害物のリスト（当たり判定用）」。
 * 同じ seed なら毎フレーム・毎レンダーで同じ街になる。
 *
 * 座標系: メイン通りは x 軸方向（z∈[-4,4] が車道）、交差する通りは z 軸方向（x∈[-4,4]）。
 * 歩道は車道の外側 4〜7.5m。原点が交差点の中心。
 */
import {mulberry32} from '../engine/math';
import type {WorldDef} from '../engine/types';

export type PrimKind = 'box' | 'cyl' | 'sphere' | 'cone';
export type MatKey = 'std' | 'metal' | 'glow' | 'window' | 'glass' | 'foliage';

export interface Prim {
  kind: PrimKind;
  mat: MatKey;
  p: [number, number, number];
  s: [number, number, number];
  r?: number; // Y回転
  rx?: number; // X回転
  c: string;
}

export interface AABB {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface Car {
  lane: number; // z（メイン通り） or x（交差通り）
  axis: 'x' | 'z';
  dir: 1 | -1;
  offset: number;
  speed: number;
  color: string;
  kind: 'sedan' | 'van' | 'bus' | 'taxi';
}

export interface Layout {
  prims: Prim[];
  obstacles: AABB[];
  buildings: {x: number; z: number; w: number; d: number; h: number}[];
  cars: Car[];
  /** 歩行可能な歩道帯 */
  sidewalks: {axis: 'x' | 'z'; side: 1 | -1}[];
}

export const ROAD = 4;
export const WALK = 7.5;
export const EXTENT = 92;

const BUILDING_COLORS = ['#d8d2c4', '#bfb8aa', '#9fa4a8', '#c9c0b0', '#e6e1d6', '#8d8f93', '#b5a690', '#cfc8bc', '#a3998a', '#7d8288', '#dcd6cc', '#c2b59e'];
const SIGN_COLORS = ['#ff4d4d', '#ffcc33', '#33ccff', '#ff66cc', '#66ff99', '#ff9933', '#ffffff'];
const AWNING_COLORS = ['#b33a3a', '#2f6d8c', '#3a8c4d', '#c48a2f', '#6b3a8c', '#333333'];
const CAR_COLORS = ['#f2f2f2', '#1a1a1a', '#9aa0a6', '#2b4c7e', '#8c1f1f', '#d9d9d9', '#4a4a4a'];

const overlaps = (a: AABB, b: AABB) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;

export const buildLayout = (world: WorldDef | undefined): Layout => {
  const rnd = mulberry32(world?.seed ?? 7);
  const R = (a: number, b: number) => a + (b - a) * rnd();
  const pick = <T>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];

  const prims: Prim[] = [];
  const obstacles: AABB[] = [];
  const buildings: Layout['buildings'] = [];
  const reserve: AABB[] = (world?.reserve ?? []).map((r) => ({x0: r.x - r.w / 2, x1: r.x + r.w / 2, z0: r.z - r.d / 2, z1: r.z + r.d / 2}));
  reserve.forEach((r) => obstacles.push(r));
  const isReserved = (b: AABB) => reserve.some((r) => overlaps(r, b));
  const box = (mat: MatKey, p: [number, number, number], s: [number, number, number], c: string, r = 0) =>
    prims.push({kind: 'box', mat, p, s, c, r});
  const cyl = (mat: MatKey, p: [number, number, number], s: [number, number, number], c: string) =>
    prims.push({kind: 'cyl', mat, p, s, c});
  const solid = (x: number, z: number, w: number, d: number) => {
    obstacles.push({x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2});
  };

  // ---------------- 道路 ----------------
  // 車道（アスファルト）・歩道・縁石
  box('std', [0, -0.05, 0], [EXTENT * 2 + 40, 0.1, ROAD * 2], '#3a3d42');
  box('std', [0, -0.05, 0], [ROAD * 2, 0.1, EXTENT * 2 + 40], '#3a3d42');
  const SW_LEN = EXTENT + 20 - ROAD; // 交差点の車道を避けた歩道の長さ
  const SW_MID = ROAD + SW_LEN / 2;
  for (const s of [1, -1]) {
    for (const h of [1, -1]) {
      // x方向の歩道（交差通りの車道部分は除く）
      box('std', [h * SW_MID, 0.06, s * (ROAD + (WALK - ROAD) / 2)], [SW_LEN, 0.12, WALK - ROAD], '#a7a39a');
      box('std', [s * (ROAD + (WALK - ROAD) / 2), 0.06, h * SW_MID], [WALK - ROAD, 0.12, SW_LEN], '#a7a39a');
      // 縁石
      box('std', [h * (WALK + (SW_LEN - (WALK - ROAD)) / 2), 0.08, s * ROAD], [SW_LEN - (WALK - ROAD), 0.16, 0.25], '#cfcac0');
      box('std', [s * ROAD, 0.08, h * (WALK + (SW_LEN - (WALK - ROAD)) / 2)], [0.25, 0.16, SW_LEN - (WALK - ROAD)], '#cfcac0');
    }
  }
  // 歩道タイルの目地（細かさの演出）
  for (let x = -EXTENT; x < EXTENT; x += 1.5) {
    if (Math.abs(x) < WALK) continue;
    for (const s of [1, -1]) box('std', [x, 0.125, s * 5.75], [0.04, 0.01, 3.4], '#8f8b83');
  }
  for (let z = -EXTENT; z < EXTENT; z += 1.5) {
    if (Math.abs(z) < WALK) continue;
    for (const s of [1, -1]) box('std', [s * 5.75, 0.125, z], [3.4, 0.01, 0.04], '#8f8b83');
  }
  // センターライン・車線
  for (let x = -EXTENT; x < EXTENT; x += 6) {
    if (Math.abs(x) < WALK + 3) continue;
    box('glow', [x, 0.01, 0], [3, 0.01, 0.15], '#d9c25a');
    for (const s of [1, -1]) box('std', [x, 0.01, s * 2], [2.5, 0.01, 0.12], '#e8e8e8');
  }
  for (let z = -EXTENT; z < EXTENT; z += 6) {
    if (Math.abs(z) < WALK + 3) continue;
    box('glow', [0, 0.01, z], [0.15, 0.01, 3], '#d9c25a');
  }
  // 横断歩道（交差点の4辺）と停止線
  const CW = (ROAD + WALK) / 2;
  for (const s of [1, -1]) {
    for (let k = -3.5; k <= 3.5; k += 0.9) {
      box('std', [s * CW, 0.012, k], [3.0, 0.01, 0.45], '#f0f0f0'); // メイン通りを渡る
      box('std', [k, 0.012, s * CW], [0.45, 0.01, 3.0], '#f0f0f0'); // 交差通りを渡る
    }
    box('std', [s * (WALK + 0.8), 0.012, -s * 2], [0.3, 0.01, 4], '#f0f0f0');
    box('std', [s * 2, 0.012, s * (WALK + 0.8)], [4, 0.01, 0.3], '#f0f0f0');
  }

  // ---------------- 建物 ----------------
  for (const qx of [1, -1]) {
    for (const qz of [1, -1]) {
      let z = WALK + 0.6;
      let row = 0;
      while (z < EXTENT) {
        const depth = row === 0 ? R(9, 14) : R(12, 22);
        let x = WALK + 0.6;
        let col = 0;
        while (x < EXTENT) {
          const width = R(7, 14);
          const cx = qx * (x + width / 2);
          const cz = qz * (z + depth / 2);
          const bb = {x0: cx - width / 2, x1: cx + width / 2, z0: cz - depth / 2, z1: cz + depth / 2};
          const frontMain = row === 0;
          const frontCross = col === 0;
          const far = Math.hypot(cx, cz);
          const base = frontMain || frontCross ? R(7, 26) : R(14, 55);
          const h = base * (1 + Math.max(0, 1 - far / 80) * 0.6);
          if (!isReserved(bb)) {
            addBuilding(cx, cz, width, depth, h, qx, qz, frontMain, frontCross);
          }
          x += width + R(0.8, 2.2);
          col++;
        }
        z += depth + R(1.2, 3);
        row++;
      }
    }
  }

  function addBuilding(cx: number, cz: number, w: number, d: number, h: number, qx: number, qz: number, frontMain: boolean, frontCross: boolean) {
    const color = pick(BUILDING_COLORS);
    buildings.push({x: cx, z: cz, w, d, h});
    solid(cx, cz, w, d);
    box('std', [cx, h / 2, cz], [w, h, d], color);
    // 屋上の縁
    box('std', [cx, h + 0.3, cz], [w + 0.2, 0.6, d + 0.2], '#777b80');
    // 屋上設備
    const nRoof = Math.floor(R(1, 4));
    for (let i = 0; i < nRoof; i++) {
      const rx = cx + R(-w / 3, w / 3);
      const rz = cz + R(-d / 3, d / 3);
      if (rnd() < 0.4) cyl('metal', [rx, h + 1.6, rz], [1.3, 2.6, 1.3], '#9da3a8');
      else box('metal', [rx, h + 0.9, rz], [R(1.5, 3), R(1, 2), R(1.5, 3)], '#b8bcc0');
    }
    if (rnd() < 0.25) cyl('metal', [cx + w / 4, h + 4, cz], [0.12, 8, 0.12], '#666');
    // 窓（通りに面した2面＋側面）
    const floorH = 3.3;
    const floors = Math.floor((h - 1) / floorH);
    const faces: {nx: number; nz: number}[] = [];
    faces.push({nx: 0, nz: -qz}); // メイン通り側
    faces.push({nx: -qx, nz: 0}); // 交差通り側
    faces.push({nx: qx, nz: 0});
    faces.push({nx: 0, nz: qz});
    for (const f of faces) {
      const len = f.nz !== 0 ? w : d;
      const nWin = Math.max(1, Math.floor((len - 1) / 2.2));
      const step = (len - 1) / nWin;
      for (let fl = 1; fl < floors; fl++) {
        const y = fl * floorH + 1.6;
        for (let i = 0; i < nWin; i++) {
          const u = -len / 2 + 0.5 + step * (i + 0.5);
          const px = f.nz !== 0 ? cx + u : cx + f.nx * (w / 2 + 0.03);
          const pz = f.nz !== 0 ? cz + f.nz * (d / 2 + 0.03) : cz + u;
          const sx = f.nz !== 0 ? step * 0.7 : 0.06;
          const sz = f.nz !== 0 ? 0.06 : step * 0.7;
          const lit = rnd() < 0.45;
          box(lit ? 'window' : 'glass', [px, y, pz], [sx, 1.7, sz], lit ? pick(['#ffe9b8', '#fff4d6', '#cfe8ff', '#ffd89a']) : '#2a3440');
        }
      }
    }
    // 1階：店舗（通りに面した側）
    const shopFaces = [] as {nx: number; nz: number}[];
    if (frontMain) shopFaces.push({nx: 0, nz: -qz});
    if (frontCross) shopFaces.push({nx: -qx, nz: 0});
    for (const f of shopFaces) {
      const len = (f.nz !== 0 ? w : d) - 1;
      const fx = f.nz !== 0 ? cx : cx + f.nx * (w / 2 + 0.05);
      const fz = f.nz !== 0 ? cz + f.nz * (d / 2 + 0.05) : cz;
      const along = (sx: number, sy: number, sz: number): [number, number, number] => (f.nz !== 0 ? [sx, sy, sz] : [sz, sy, sx]);
      box('window', [fx, 1.5, fz], along(len, 2.2, 0.08), pick(['#fff2cc', '#e6f7ff', '#ffe0cc']));
      // 日よけ
      const ax = f.nz !== 0 ? cx : cx + f.nx * (w / 2 + 0.7);
      const az = f.nz !== 0 ? cz + f.nz * (d / 2 + 0.7) : cz;
      box('std', [ax, 3.0, az], along(len, 0.15, 1.4), pick(AWNING_COLORS));
      // 看板（横長）
      box('glow', [fx + f.nx * 0.05, 3.7, fz + f.nz * 0.05], along(len * 0.8, 0.8, 0.1), pick(SIGN_COLORS));
    }
    // 縦看板（雑居ビルっぽさ）
    if ((frontMain || frontCross) && h > 12 && rnd() < 0.7) {
      const f = frontMain ? {nx: 0, nz: -qz} : {nx: -qx, nz: 0};
      const sh = Math.min(h - 5, R(6, 14));
      const px = f.nz !== 0 ? cx + (rnd() < 0.5 ? -1 : 1) * (w / 2 - 0.6) : cx + f.nx * (w / 2 + 0.6);
      const pz = f.nz !== 0 ? cz + f.nz * (d / 2 + 0.6) : cz + (rnd() < 0.5 ? -1 : 1) * (d / 2 - 0.6);
      const s: [number, number, number] = f.nz !== 0 ? [0.25, sh, 1.1] : [1.1, sh, 0.25];
      box('glow', [px, 5 + sh / 2, pz], s, pick(SIGN_COLORS));
    }
    // 室外機・配管（側面の細かいディテール）
    if (rnd() < 0.6) {
      for (let i = 0; i < 3; i++) {
        const y = R(4, Math.max(5, h - 2));
        box('metal', [cx + qx * (w / 2 + 0.35), y, cz + R(-d / 3, d / 3)], [0.7, 0.6, 0.9], '#d0d0d0');
      }
    }
  }

  // ---------------- 歩道の小物 ----------------
  const blocked = (x: number, z: number, r = 0.6) => isReserved({x0: x - r, x1: x + r, z0: z - r, z1: z + r});
  const placeAlong = (axis: 'x' | 'z', side: 1 | -1) => {
    const P = (u: number, v: number): [number, number] => (axis === 'x' ? [u, v * side] : [v * side, u]);
    for (let u = -EXTENT + 4; u < EXTENT - 4; u += 1) {
      if (Math.abs(u) < WALK + 1) continue;
      const slot = Math.round(u + EXTENT) % 28;
      // 街灯
      if (slot === 0) {
        const [x, z] = P(u, ROAD + 0.5);
        if (!blocked(x, z)) {
          cyl('metal', [x, 3, z], [0.14, 6, 0.14], '#4d5257');
          const [hx, hz] = P(u, ROAD + 0.1);
          box('metal', [hx, 6, hz], axis === 'x' ? [0.4, 0.15, 1] : [1, 0.15, 0.4], '#4d5257');
          box('glow', [hx, 5.88, hz], axis === 'x' ? [0.3, 0.05, 0.7] : [0.7, 0.05, 0.3], '#fff3cf');
          solid(x, z, 0.4, 0.4);
        }
      }
      // 街路樹
      if (slot === 14) {
        const [x, z] = P(u, ROAD + 0.9);
        if (!blocked(x, z)) {
          cyl('std', [x, 1.4, z], [0.22, 2.8, 0.22], '#5b4330');
          prims.push({kind: 'sphere', mat: 'foliage', p: [x, 3.6, z], s: [2.4, 2.2, 2.4], c: pick(['#3f7a3a', '#4b8a3f', '#356b34'])});
          prims.push({kind: 'sphere', mat: 'foliage', p: [x + 0.5, 4.3, z - 0.3], s: [1.6, 1.5, 1.6], c: '#4f9444'});
          box('std', [x, 0.14, z], [1.2, 0.05, 1.2], '#5a4a3a');
          solid(x, z, 0.6, 0.6);
        }
      }
      // 電柱と電線
      if (Math.round(u + EXTENT) % 34 === 7) {
        const [x, z] = P(u, WALK - 0.4);
        if (!blocked(x, z)) {
          cyl('std', [x, 5, z], [0.3, 10, 0.3], '#8a8a85');
          box('std', [x, 8.6, z], axis === 'x' ? [0.15, 0.15, 1.8] : [1.8, 0.15, 0.15], '#6a6a66');
          cyl('metal', [x + (axis === 'x' ? 0 : 0.3), 7.5, z + (axis === 'x' ? 0.3 : 0)], [0.5, 0.8, 0.5], '#7d7d78');
          // 電線（次の電柱まで）
          const [x2, z2] = P(u + 34, WALK - 0.4);
          const mx = (x + x2) / 2;
          const mz = (z + z2) / 2;
          for (const off of [-0.7, 0, 0.7]) {
            const ox = axis === 'x' ? 0 : off;
            const oz = axis === 'x' ? off : 0;
            box('std', [mx + ox, 8.45, mz + oz], axis === 'x' ? [34, 0.03, 0.03] : [0.03, 0.03, 34], '#222');
          }
          solid(x, z, 0.4, 0.4);
        }
      }
      // 自販機・ベンチ・自転車・ゴミ箱・ポスト・A看板（建物側）
      if (slot % 5 === 3 && rnd() < 0.55) {
        const kind = rnd();
        const [x, z] = P(u, WALK - 0.55);
        if (blocked(x, z, 1)) continue;
        const rot = axis === 'x' ? 0 : Math.PI / 2;
        if (kind < 0.3) {
          // 自販機
          const along = rnd() < 0.5 ? 0 : 1.05;
          const [vx, vz] = P(u + along, WALK - 0.5);
          box('std', [vx, 0.95, vz], axis === 'x' ? [1, 1.8, 0.75] : [0.75, 1.8, 1], pick(['#e8e8e8', '#c8312b', '#2c5aa0']), 0);
          box('window', axis === 'x' ? [vx, 1.25, vz - side * 0.39] : [vx - side * 0.39, 1.25, vz], axis === 'x' ? [0.8, 0.9, 0.02] : [0.02, 0.9, 0.8], '#f4fbff');
          solid(vx, vz, 1.1, 1.1);
        } else if (kind < 0.5) {
          // ベンチ
          const [bx, bz] = P(u, WALK - 0.9);
          box('std', [bx, 0.45, bz], axis === 'x' ? [1.8, 0.08, 0.5] : [0.5, 0.08, 1.8], '#7a5a3a', 0);
          box('metal', [bx, 0.22, bz], axis === 'x' ? [1.6, 0.44, 0.08] : [0.08, 0.44, 1.6], '#333', 0);
          solid(bx, bz, 1.9, 1.9);
        } else if (kind < 0.7) {
          // 自転車（並べて駐輪）
          const n = 2 + Math.floor(rnd() * 3);
          for (let i = 0; i < n; i++) {
            const [cx2, cz2] = P(u + i * 0.6, WALK - 0.7);
            const c = pick(['#c0392b', '#2c3e50', '#bdc3c7', '#27ae60', '#f1c40f']);
            const r2 = rot + Math.PI / 2;
            prims.push({kind: 'cyl', mat: 'std', p: [cx2 + (axis === 'x' ? 0 : 0.4), 0.35, cz2 + (axis === 'x' ? 0.4 : 0)], s: [0.7, 0.04, 0.7], c: '#222', r: r2, rx: Math.PI / 2});
            prims.push({kind: 'cyl', mat: 'std', p: [cx2 - (axis === 'x' ? 0 : 0.4), 0.35, cz2 - (axis === 'x' ? 0.4 : 0)], s: [0.7, 0.04, 0.7], c: '#222', r: r2, rx: Math.PI / 2});
            box('metal', [cx2, 0.6, cz2], axis === 'x' ? [0.05, 0.08, 0.85] : [0.85, 0.08, 0.05], c);
          }
          const [ox, oz] = P(u + n * 0.3, WALK - 0.7);
          solid(ox, oz, axis === 'x' ? n * 0.6 + 0.4 : 1.4, axis === 'x' ? 1.4 : n * 0.6 + 0.4);
        } else if (kind < 0.82) {
          // ポスト
          cyl('std', [x, 0.6, z], [0.5, 1.2, 0.5], '#c62828');
          box('std', [x, 1.25, z], [0.6, 0.1, 0.6], '#b71c1c');
          solid(x, z, 0.6, 0.6);
        } else if (kind < 0.92) {
          // ゴミ箱
          for (let i = 0; i < 2; i++) {
            const [gx, gz] = P(u + i * 0.6, WALK - 0.5);
            box('std', [gx, 0.5, gz], [0.5, 1, 0.5], i ? '#2e7d32' : '#1565c0');
          }
          solid(x, z, 1.4, 1.4);
        } else {
          // A型看板
          const [sx, sz] = P(u, WALK - 1.4);
          box('std', [sx, 0.5, sz], axis === 'x' ? [0.6, 1, 0.3] : [0.3, 1, 0.6], '#222');
          box('glow', [sx, 0.6, sz], axis === 'x' ? [0.5, 0.6, 0.32] : [0.32, 0.6, 0.5], pick(SIGN_COLORS));
          solid(sx, sz, 0.8, 0.8);
        }
      }
      // ガードレール
      if (Math.round(u + EXTENT) % 9 < 6 && slot !== 0 && slot !== 14) {
        const [x, z] = P(u, ROAD + 0.2);
        box('metal', [x, 0.7, z], axis === 'x' ? [1.02, 0.08, 0.06] : [0.06, 0.08, 1.02], '#e8e8e8');
        if (Math.round(u) % 3 === 0) box('metal', [x, 0.35, z], [0.06, 0.7, 0.06], '#d0d0d0');
      }
    }
  };
  for (const axis of ['x', 'z'] as const) for (const side of [1, -1] as const) placeAlong(axis, side);

  // 信号機（4隅）
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      const x = sx * (ROAD + 0.6);
      const z = sz * (ROAD + 0.6);
      cyl('metal', [x, 2.8, z], [0.16, 5.6, 0.16], '#606468');
      box('metal', [x - sx * 1.4, 5.4, z], [2.8, 0.12, 0.12], '#606468');
      box('std', [x - sx * 2.6, 5.4, z], [1.1, 0.4, 0.3], '#2b2b2b');
      box('glow', [x - sx * 2.95, 5.4, z - sz * 0.16], [0.25, 0.25, 0.02], '#33ff88');
      box('std', [x - sx * 2.6, 5.4, z - sz * 0.16], [0.25, 0.25, 0.02], '#553');
      // 歩行者信号
      box('std', [x, 2.6, z - sz * 0.25], [0.35, 0.6, 0.2], '#2b2b2b');
      box('glow', [x, 2.6, z - sz * 0.36], [0.22, 0.22, 0.02], '#33aaff');
      solid(x, z, 0.4, 0.4);
    }
  }
  // バス停
  {
    const x = 30;
    const z = -(ROAD + 1.6);
    if (!blocked(x, z, 2)) {
      box('glass', [x, 1.3, z - 0.9], [4, 2.4, 0.06], '#9fc3d6');
      box('metal', [x, 2.55, z - 0.3], [4.2, 0.1, 1.5], '#5a6066');
      box('glow', [x + 2.2, 1.6, z], [0.1, 1.4, 0.7], '#f5f5f5');
      solid(x, z - 0.6, 4.2, 1.2);
    }
  }

  // ---------------- 車 ----------------
  // 走行車はメイン通りのみ（交差通りの車と交差点で重ならないように）。
  // 同じ車線は同じ速度・十分な車間で配置するので追突・貫通しない。
  const cars: Car[] = [];
  const LOOP = 400;
  for (const lane of world?.cars === false ? [] : [1.0, 3.0, -1.0, -3.0]) {
    const dir: 1 | -1 = lane < 0 ? 1 : -1;
    const speed = R(7.5, 10.5);
    let off = R(0, 20);
    while (off < LOOP - 20) {
      const kr = rnd();
      const kind: Car['kind'] = kr < 0.08 ? 'bus' : kr < 0.22 ? 'van' : kr < 0.42 ? 'taxi' : 'sedan';
      cars.push({axis: 'x', dir, lane, offset: off, speed, color: kind === 'taxi' ? '#f2c230' : kind === 'bus' ? '#3f8f4f' : pick(CAR_COLORS), kind});
      off += R(16, 40) + (kind === 'bus' ? 8 : 0);
    }
  }
  // 交差通りの路上駐車（止まっている車）
  for (let z = 14; z < EXTENT - 10; z += R(9, 20)) {
    for (const s of [1, -1]) {
      if (rnd() < 0.5) continue;
      const kr = rnd();
      cars.push({axis: 'z', dir: s as 1 | -1, lane: s * (ROAD - 1.1), offset: s * z, speed: 0, color: pick(CAR_COLORS), kind: kr < 0.3 ? 'van' : 'sedan'});
      obstacles.push({x0: s * (ROAD - 1.1) - 1, x1: s * (ROAD - 1.1) + 1, z0: s * z - 2.3, z1: s * z + 2.3});
    }
  }

  const sidewalks: Layout['sidewalks'] = [
    {axis: 'x', side: 1},
    {axis: 'x', side: -1},
    {axis: 'z', side: 1},
    {axis: 'z', side: -1},
  ];
  return {prims, obstacles, buildings, cars, sidewalks};
};

/** 地面の高さ（歩道は車道より 12cm 高い）。人や生き物の足が歩道にめり込まないように使う */
export const SIDEWALK_TOP = 0.12;
export const groundY = (x: number, z: number) => {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  if (az < ROAD || ax < ROAD) return 0; // 車道（交差点を含む）
  if (az <= WALK || ax <= WALK) return SIDEWALK_TOP; // 歩道
  return 0;
};
