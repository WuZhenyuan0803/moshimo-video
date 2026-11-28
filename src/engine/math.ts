import type {Ease, Track} from './types';

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smoothstep = (a: number, b: number, v: number) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

export const ease = (name: Ease | undefined, k: number): number => {
  k = clamp(k);
  switch (name ?? 'inOut') {
    case 'linear':
      return k;
    case 'in':
      return k * k * k;
    case 'out':
      return 1 - Math.pow(1 - k, 3);
    case 'step':
      return k < 1 ? 0 : 1;
    case 'expoIn':
      return k === 0 ? 0 : Math.pow(2, 10 * k - 10);
    case 'expoOut':
      return k === 1 ? 1 : 1 - Math.pow(2, -10 * k);
    default:
      return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  }
};

/** キーフレームトラックを時刻 t で評価 */
export const sample = (track: Track | undefined, t: number, fallback = 0): number => {
  if (!track || track.length === 0) return fallback;
  if (t <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [t1, v1, e] = track[i];
    if (t <= t1) {
      const [t0, v0] = track[i - 1];
      const k = t1 === t0 ? 1 : (t - t0) / (t1 - t0);
      return lerp(v0, v1, ease(e, k));
    }
  }
  return track[track.length - 1][1];
};

/** [a,b] の区間で 0→1→0 になる窓（フェード付き） */
export const windowed = (t: number, a: number, b: number, fadeIn = 0.3, fadeOut = 0.3) => {
  if (t < a || t > b + fadeOut) return 0;
  const i = fadeIn > 0 ? smoothstep(a, a + fadeIn, t) : 1;
  const o = fadeOut > 0 ? 1 - smoothstep(b, b + fadeOut, t) : t <= b ? 1 : 0;
  return Math.min(i, o);
};

/** 角度の最短補間 */
export const lerpAngle = (a: number, b: number, k: number) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

// ---- 決定論的乱数（同じ seed なら毎回同じ街・同じ群衆になる） ----
export const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const hash1 = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** 1次元バリューノイズ（-1..1）。カメラの手ブレ・揺れに使う */
export const noise1 = (x: number, seed = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash1(i + seed * 57.3), hash1(i + 1 + seed * 57.3), u) * 2 - 1;
};

export const fbm1 = (x: number, seed = 0) =>
  noise1(x, seed) * 0.6 + noise1(x * 2.1, seed + 3) * 0.3 + noise1(x * 4.3, seed + 7) * 0.1;
