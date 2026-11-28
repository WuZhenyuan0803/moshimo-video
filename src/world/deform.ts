/**
 * 押しつぶし・陥没のための下準備（共通）。
 * 建物に付いている窓・看板・室外機は建物と同じ強さで潰れるように「グループ」にまとめ、
 * グループごとに耐えられる強さ（しきい値）を決める。
 */
import {hash1} from '../engine/math';
import type {Layout, Prim} from './layout';

export interface DeformInfo {
  /** 耐えられる強さ（0 = 潰れない：道路など） */
  th: Float32Array;
  /** 陥没で一緒に沈むか（巨大な道路・歩道の板は沈まない） */
  sink: Uint8Array;
}

export const isGroundSlab = (p: Prim) => p.p[1] <= 0.2 && p.s[1] <= 0.25;

export const buildDeformInfo = (layout: Layout): DeformInfo => {
  const n = layout.prims.length;
  const th = new Float32Array(n);
  const sink = new Uint8Array(n);
  const bs = layout.buildings;
  const groupTh = new Map<string, number>();
  layout.prims.forEach((p, i) => {
    const big = Math.max(p.s[0], p.s[2]) > 6;
    const ground = isGroundSlab(p);
    sink[i] = ground && big ? 0 : 1;
    if (ground) {
      th[i] = 0;
      return;
    }
    // 建物（＋その窓や看板）か？
    let key = '';
    for (let b = 0; b < bs.length; b++) {
      const B = bs[b];
      if (Math.abs(p.p[0] - B.x) <= B.w / 2 + 1.0 && Math.abs(p.p[2] - B.z) <= B.d / 2 + 1.0) {
        key = `b${b}`;
        break;
      }
    }
    const isBuilding = key !== '';
    if (!isBuilding) key = `c${Math.round(p.p[0] / 2)},${Math.round(p.p[2] / 2)}`;
    let v = groupTh.get(key);
    if (v === undefined) {
      const h = hash1(key.length * 31.7 + p.p[0] * 0.37 + p.p[2] * 1.91);
      // 建物は 40〜200、街灯・木・自販機などは 5〜40（強さの倍率）
      v = isBuilding ? 40 + h * 160 : p.mat === 'foliage' ? 4 + h * 10 : 6 + h * 34;
      groupTh.set(key, v);
    }
    th[i] = v;
  });
  return {th, sink};
};
