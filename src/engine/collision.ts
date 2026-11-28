/**
 * 当たり判定（貫通防止）。テンプレート共通。
 * - 人物 vs 建物・小物（AABB を半径ぶん膨らませて押し出す）
 * - 人物 vs 人物（円同士の押し合い）
 * - カメラ vs 建物・地面
 * ここを直せば全テーマに反映される。
 */
import type {AABB} from '../world/layout';

export const PERSON_RADIUS = 0.32;

export const pushOutOfBoxes = (x: number, z: number, r: number, boxes: AABB[]): [number, number] => {
  for (let iter = 0; iter < 3; iter++) {
    let moved = false;
    for (const b of boxes) {
      const x0 = b.x0 - r;
      const x1 = b.x1 + r;
      const z0 = b.z0 - r;
      const z1 = b.z1 + r;
      if (x > x0 && x < x1 && z > z0 && z < z1) {
        const dl = x - x0;
        const dr = x1 - x;
        const db = z - z0;
        const df = z1 - z;
        const m = Math.min(dl, dr, db, df);
        if (m === dl) x = x0;
        else if (m === dr) x = x1;
        else if (m === db) z = z0;
        else z = z1;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return [x, z];
};

/** 人同士の重なりを解消（決定論的・数回反復） */
export const separate = (pts: {x: number; z: number; fixed?: boolean}[], r: number, boxes: AABB[], iterations = 3) => {
  const minD = r * 2;
  for (let it = 0; it < iterations; it++) {
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i];
        const b = pts[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= minD * minD) continue;
        const d = Math.sqrt(d2) || 1e-4;
        const push = (minD - d) / 2;
        const nx = d2 === 0 ? 1 : dx / d;
        const nz = d2 === 0 ? 0 : dz / d;
        const wa = a.fixed ? 0 : b.fixed ? 2 : 1;
        const wb = b.fixed ? 0 : a.fixed ? 2 : 1;
        a.x -= nx * push * wa;
        a.z -= nz * push * wa;
        b.x += nx * push * wb;
        b.z += nz * push * wb;
      }
    }
    for (const p of pts) {
      if (p.fixed) continue;
      const [x, z] = pushOutOfBoxes(p.x, p.z, r, boxes);
      p.x = x;
      p.z = z;
    }
  }
};

/** カメラが建物にめり込んだり地面の下に潜らないようにする */
export const keepCameraOut = (
  pos: [number, number, number],
  buildings: {x: number; z: number; w: number; d: number; h: number}[],
  props: AABB[] = [],
  margin = 0.8,
): [number, number, number] => {
  let [x, y, z] = pos;
  if (y < 0.35) y = 0.35;
  // 街灯・木・電柱などの小物は高さ約7mの柱として扱う
  const all = [...buildings, ...props.filter((p) => p.x1 - p.x0 < 3 && p.z1 - p.z0 < 3).map((p) => ({x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, w: p.x1 - p.x0 + 1.6, d: p.z1 - p.z0 + 1.6, h: 6.5}))];
  for (const b of all) {
    const x0 = b.x - b.w / 2 - margin;
    const x1 = b.x + b.w / 2 + margin;
    const z0 = b.z - b.d / 2 - margin;
    const z1 = b.z + b.d / 2 + margin;
    if (x > x0 && x < x1 && z > z0 && z < z1 && y < b.h + margin) {
      const dl = x - x0;
      const dr = x1 - x;
      const db = z - z0;
      const df = z1 - z;
      const up = b.h + margin - y;
      const m = Math.min(dl, dr, db, df, up);
      if (m === up) y = b.h + margin;
      else if (m === dl) x = x0;
      else if (m === dr) x = x1;
      else if (m === db) z = z0;
      else z = z1;
    }
  }
  return [x, y, z];
};

export interface Solid {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  h: number;
}

/**
 * カメラの「スプリングアーム」。注視点からカメラ位置へ線を伸ばし、
 * 途中に建物・小物・車・人があれば、その手前までカメラを寄せる。
 * → 壁しか映らない／人の体の中にカメラが入る、を防ぐ。
 */
export const springArm = (look: [number, number, number], pos: [number, number, number], solids: Solid[], minDist = 1.2, skipNear = 0.5): [number, number, number] => {
  const dx = pos[0] - look[0];
  const dy = pos[1] - look[1];
  const dz = pos[2] - look[2];
  const L = Math.hypot(dx, dy, dz);
  if (L < 0.01) return pos;
  const inside = (x: number, y: number, z: number, b: Solid, pad: number) => x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad && y < b.h + pad;
  // 注視点そのものを含む物体（例：見ている人物）は無視
  const list = solids.filter((b) => !inside(look[0], look[1], look[2], b, 0.05));
  // 線分の範囲に入りうるものだけに絞る
  const minX = Math.min(look[0], pos[0]) - 1;
  const maxX = Math.max(look[0], pos[0]) + 1;
  const minZ = Math.min(look[2], pos[2]) - 1;
  const maxZ = Math.max(look[2], pos[2]) + 1;
  const minY = Math.min(look[1], pos[1]);
  const near = list.filter((b) => b.x1 > minX && b.x0 < maxX && b.z1 > minZ && b.z0 < maxZ && b.h > minY - 1);
  if (near.length === 0) return pos;
  const step = Math.max(0.15, L / 300);
  // 被写体のすぐ近く（skipNear 以内）は判定しない：群衆の中の人を撮る時に隣の人で詰まらないように
  for (let s = Math.max(step, skipNear); s <= L + 0.3; s += step) {
    const k = Math.min(s, L) / L;
    const x = look[0] + dx * k;
    const y = look[1] + dy * k;
    const z = look[2] + dz * k;
    for (const b of near) {
      if (inside(x, y, z, b, 0.35)) {
        const back = Math.max(minDist, s - 0.5) / L;
        return [look[0] + dx * back, look[1] + dy * back, look[2] + dz * back];
      }
    }
  }
  return pos;
};
