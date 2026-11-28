/**
 * 「場」（共通部品）：ある点を中心に、半径の内側だけ何かが強くなる現象。
 * 重力・熱・磁力・時間の速さなど、「範囲内だけ」系のもしもに使い回せる。
 *   - 範囲内の人だけが反応する（rules: 強さが above を超えたら type の反応）
 *   - 範囲内の建物・小物・車を押しつぶす（crush: true）
 *   - 中心を円形に陥没させる（crater）
 */
import {clamp, sample, smoothstep} from './math';
import type {FieldDef, ThemeConfig} from './types';

export interface FieldState {
  cx: number;
  cz: number;
  r: number;
  g: number;
  craterR: number;
  craterD: number;
  crush: boolean;
}

export const fieldAt = (theme: ThemeConfig, t: number, hero: {x: number; z: number}, metrics: Record<string, number>): FieldState | null => {
  const f: FieldDef | undefined = theme.field;
  if (!f) return null;
  const c = f.center === undefined || f.center === 'hero' ? [hero.x, 0, hero.z] : f.center;
  return {
    cx: c[0],
    cz: c[2],
    r: metrics[f.radius] ?? 0,
    g: metrics[f.strength] ?? 1,
    craterR: sample(f.crater?.radius, t, 0),
    craterD: sample(f.crater?.depth, t, 0),
    crush: f.crush ?? false,
  };
};

/** 点 (x,z) での場の強さ（範囲の縁は1mかけてなめらかに） */
export const localStrength = (fs: FieldState, x: number, z: number) => {
  const d = Math.hypot(x - fs.cx, z - fs.cz);
  const inside = 1 - smoothstep(fs.r - 0.8, fs.r + 0.8, d);
  return 1 + (fs.g - 1) * inside;
};

/**
 * 押しつぶしの縦倍率。耐えられる強さ th を超えると、強さが8倍になるまでに minS まで潰れる。
 */
export const crushScale = (g: number, th: number, minS = 0.12) => {
  if (th <= 0 || g <= th) return 1;
  return Math.max(minS, 1 - (1 - minS) * clamp(Math.log(g / th) / Math.log(8)));
};

/** 物体の中心 (x,z) に対する、縦倍率と沈み込み量 */
export const deformAt = (fs: FieldState | null, x: number, z: number, th: number, sinkable: boolean): {s: number; dy: number} => {
  if (!fs) return {s: 1, dy: 0};
  const d = Math.hypot(x - fs.cx, z - fs.cz);
  let s = 1;
  if (fs.crush && th > 0 && d < fs.r + 1) s = crushScale(localStrength(fs, x, z), th);
  let dy = 0;
  if (sinkable && fs.craterD > 0 && d > 1.2) dy = -fs.craterD * (1 - smoothstep(fs.craterR - 0.8, fs.craterR, d));
  return {s, dy};
};
