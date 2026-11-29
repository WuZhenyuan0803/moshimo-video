/**
 * 人物のポーズ計算（テンプレート共通）。
 * - 歩き/走りの足の位相は「実際に進んだ距離」から決める → 足が地面を滑らない
 * - 腰の高さは「伸びている方の脚の長さ」から逆算 → 足が地面にめり込まない／浮かない
 * - 接地中の足首は地面と平行に保つ
 * - リアクションは重みで滑らかにブレンド
 * 足の動きや反応のポーズを直したい時はこのファイルだけ直せば全テーマに効く。
 */
import {clamp, lerp, noise1} from '../engine/math';
import type {PersonState} from '../engine/simulation';
import type {ReactionType} from '../engine/types';

export const BODY = {
  thigh: 0.44,
  shin: 0.43,
  foot: 0.07,
  hipWidth: 0.1,
  torso: 0.5,
  shoulderWidth: 0.2,
  upperArm: 0.28,
  foreArm: 0.26,
  head: 0.12,
};

export interface Pose {
  lean: number; // 上体の前傾（+で前）
  headPitch: number; // +で上を向く
  headYaw: number;
  hipL: number; // 股関節の屈曲（+で前）
  hipR: number;
  kneeL: number; // 膝の曲げ（+）
  kneeR: number;
  shFlexL: number; // 肩：前方挙上（+で前→上）
  shFlexR: number;
  shAbdL: number; // 肩：外転（+で外へ）
  shAbdR: number;
  elbowL: number;
  elbowR: number;
  phone: number; // スマホ表示
}

type Partial2 = Partial<Pose>;

const UPPER: (keyof Pose)[] = ['lean', 'headPitch', 'headYaw', 'shFlexL', 'shFlexR', 'shAbdL', 'shAbdR', 'elbowL', 'elbowR', 'phone'];
const LOWER: (keyof Pose)[] = ['hipL', 'hipR', 'kneeL', 'kneeR'];

/** リアクションごとの目標ポーズ。legs:true なら下半身も上書き */
const REACTION_POSES: Record<ReactionType, {pose: (time: number, seed: number) => Partial2; legs?: boolean}> = {
  coverEars: {
    pose: (tm, s) => ({lean: 0.18, headPitch: -0.3 + noise1(tm * 2, s * 9) * 0.06, headYaw: noise1(tm * 1.5, s * 3) * 0.15, shFlexL: 2.15, shFlexR: 2.15, shAbdL: 0.75, shAbdR: 0.75, elbowL: 2.35, elbowR: 2.35, hipL: 0.25, hipR: 0.25, kneeL: 0.45, kneeR: 0.45}),
    legs: true,
  },
  flinch: {
    pose: () => ({lean: 0.3, headPitch: -0.35, shFlexL: 1.1, shFlexR: 1.1, shAbdL: 0.05, shAbdR: 0.05, elbowL: 1.9, elbowR: 1.9, hipL: 0.45, hipR: 0.45, kneeL: 0.75, kneeR: 0.75}),
    legs: true,
  },
  crouch: {
    pose: () => ({lean: 0.75, headPitch: -0.4, shFlexL: 2.5, shFlexR: 2.5, shAbdL: 0.45, shAbdR: 0.45, elbowL: 1.9, elbowR: 1.9, hipL: 1.45, hipR: 1.45, kneeL: 2.3, kneeR: 2.3}),
    legs: true,
  },
  lookUp: {pose: (tm, s) => ({lean: -0.12, headPitch: 0.6, headYaw: noise1(tm * 0.7, s * 5) * 0.25, shFlexL: 0.1, shFlexR: 0.1, shAbdL: 0.1, shAbdR: 0.1, elbowL: 0.2, elbowR: 0.2})},
  panic: {
    pose: (tm, s) => ({
      lean: 0.32,
      headPitch: 0.1,
      shFlexL: 2.4 + Math.sin(tm * 14 + s * 6) * 0.35,
      shFlexR: 2.4 + Math.sin(tm * 14 + s * 6 + 2) * 0.35,
      shAbdL: 0.5,
      shAbdR: 0.5,
      elbowL: 0.5,
      elbowR: 0.5,
    }),
  },
  cheer: {
    pose: (tm, s) => {
      const b = Math.max(0, Math.sin(tm * 9 + s * 6));
      return {lean: -0.08, headPitch: 0.35, shFlexL: 2.9, shFlexR: 2.9, shAbdL: 0.35, shAbdR: 0.35, elbowL: 0.2 + b * 0.3, elbowR: 0.2 + b * 0.3, hipL: 0.15 + b * 0.35, hipR: 0.15 + b * 0.35, kneeL: 0.3 + b * 0.7, kneeR: 0.3 + b * 0.7};
    },
    legs: true,
  },
  phone: {pose: () => ({lean: -0.02, headPitch: 0.15, shFlexL: 1.05, shFlexR: 1.35, shAbdL: -0.2, shAbdR: -0.15, elbowL: 1.1, elbowR: 0.75, phone: 1})},
  shield: {
    pose: () => ({lean: -0.18, headPitch: -0.45, shFlexL: 1.9, shFlexR: 1.9, shAbdL: -0.25, shAbdR: -0.25, elbowL: 1.75, elbowR: 1.75, hipL: 0.2, hipR: -0.05, kneeL: 0.35, kneeR: 0.15}),
    legs: true,
  },
  point: {pose: () => ({headPitch: 0.25, shFlexR: 1.65, shAbdR: 0.05, elbowR: 0.05, shFlexL: 0.1, elbowL: 0.3})},
  eat: {pose: () => ({headPitch: -0.05, shFlexR: 1.75, shAbdR: -0.35, elbowR: 2.35})},
  throw: {
    pose: (tm) => {
      // 振りかぶって前へ（反応の時間内で腕が大きく前へ振れる）
      const k = (Math.sin(tm * 9) + 1) / 2;
      return {lean: 0.15, shFlexR: 2.9 - k * 1.6, shAbdR: 0.2, elbowR: 0.9 - k * 0.7, hipL: 0.3, kneeL: 0.3};
    },
  },
  heavy: {
    pose: (tm, s) => ({lean: 0.42, headPitch: -0.45, shFlexL: 0.15, shFlexR: 0.15, shAbdL: 0.02, shAbdR: 0.02, elbowL: 0.15, elbowR: 0.15, hipL: 0.3 + noise1(tm, s) * 0.05, hipR: 0.3, kneeL: 0.55, kneeR: 0.55}),
    legs: true,
  },
  crawl: {
    pose: (tm, s) => {
      const c = Math.sin(tm * 2.2 + s * 6) * 0.25;
      return {lean: 1.3, headPitch: 0.35, shFlexL: 1.25 + c, shFlexR: 1.25 - c, shAbdL: 0.1, shAbdR: 0.1, elbowL: 0.15, elbowR: 0.15, hipL: 1.35 - c * 0.5, hipR: 1.35 + c * 0.5, kneeL: 2.35, kneeR: 2.35};
    },
    legs: true,
  },
  surprised: {
    pose: () => ({lean: -0.28, headPitch: 0.25, shFlexL: 0.55, shFlexR: 0.55, shAbdL: 0.7, shAbdR: 0.7, elbowL: 1.1, elbowR: 1.1, hipL: -0.15, hipR: 0.25, kneeL: 0.2, kneeR: 0.45}),
    legs: true,
  },
};

export const computePose = (p: PersonState, time: number): Pose => {
  const moveAmp = clamp(p.speed / 0.7);
  const run = p.run;
  const stride = lerp(1.35, 2.3, run); // 1周期で進む距離
  const ph = (p.dist / stride) * Math.PI * 2;
  const A = lerp(0.42, 0.85, run) * moveAmp;
  const K = lerp(0.95, 1.7, run) * moveAmp;
  const sw = Math.sin(ph);
  const cw = Math.cos(ph);
  const breathe = Math.sin(time * 2.2 + p.seed * 10) * 0.02;
  const sway = noise1(time * 0.4, p.seed * 31);

  const pose: Pose = {
    lean: lerp(0.04, 0.32, run) * moveAmp + breathe,
    headPitch: -0.05 + sway * 0.05,
    headYaw: sway * 0.3 * (1 - moveAmp),
    hipL: A * sw,
    hipR: -A * sw,
    kneeL: 0.08 + K * Math.max(0, cw) * (0.6 + 0.4 * Math.max(0, sw)),
    kneeR: 0.08 + K * Math.max(0, -cw) * (0.6 + 0.4 * Math.max(0, -sw)),
    shFlexL: -A * 0.9 * sw,
    shFlexR: A * 0.9 * sw,
    shAbdL: 0.08,
    shAbdR: 0.08,
    elbowL: lerp(0.25, 1.4, run) + Math.max(0, -sw) * 0.2,
    elbowR: lerp(0.25, 1.4, run) + Math.max(0, sw) * 0.2,
    phone: 0,
  };
  // 立ち止まり時の体重移動
  if (moveAmp < 0.5) {
    const shift = sway * 0.06 * (1 - moveAmp);
    pose.hipL += shift;
    pose.kneeL += Math.max(0, shift) * 1.5;
  }

  // 重みの小さい順に重ねる（強い反応ほど最後に勝つ）
  const order = (Object.keys(REACTION_POSES) as ReactionType[]).filter((r) => p.w[r] > 0.001).sort((a, b) => p.w[a] - p.w[b]);
  for (const r of order) {
    const def = REACTION_POSES[r];
    const target = def.pose(time, p.seed);
    const w = p.w[r];
    for (const k of UPPER) if (target[k] !== undefined) pose[k] = lerp(pose[k], target[k] as number, w);
    if (def.legs) for (const k of LOWER) if (target[k] !== undefined) pose[k] = lerp(pose[k], target[k] as number, w * (1 - moveAmp * 0.7));
  }
  return pose;
};

/** 脚の鉛直方向の長さ（腰から足裏まで） */
const legHeight = (hip: number, knee: number) => BODY.thigh * Math.cos(hip) + BODY.shin * Math.cos(hip - knee) + BODY.foot;

/** 低い方の足がちょうど地面に付く腰の高さ */
export const pelvisHeight = (pose: Pose) => Math.max(legHeight(pose.hipL, pose.kneeL), legHeight(pose.hipR, pose.kneeR));
