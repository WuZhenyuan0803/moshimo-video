/**
 * シミュレーション本体。
 * 「時刻 t → 全員の位置・ポーズ・数値・カメラ揺れ」を純粋関数で求める。
 * 状態を持たないので、どのフレームから描いても同じ絵になる（巻き戻し・先見せ・分割レンダーが可能）。
 * 積分が必要な量（歩いた距離・逃げた距離・車の位置）は buildSim で一度だけテーブル化する。
 */
import {buildLayout, EXTENT, ROAD, WALK, type Layout} from '../world/layout';
import {buildDeformInfo, type DeformInfo} from '../world/deform';
import {clamp, lerpAngle, mulberry32, noise1, sample, smoothstep, windowed} from './math';
import {PERSON_RADIUS, pushOutOfBoxes, separate} from './collision';
import {fieldAt, localStrength} from './field';
import type {ReactionType, ThemeConfig, Vec3, Who} from './types';

export const DT = 1 / 30;
export const ALL_REACTIONS: ReactionType[] = ['coverEars', 'flinch', 'crouch', 'lookUp', 'panic', 'cheer', 'phone', 'shield', 'point', 'surprised', 'heavy', 'crawl', 'eat', 'throw'];
/** 歩くのを止めないリアクション */
const NON_STOPPING: ReactionType[] = ['lookUp', 'panic', 'eat', 'throw'];
/** 発生源の方を向くリアクション */
const FACE_SOURCE: ReactionType[] = ['lookUp', 'phone', 'point', 'cheer', 'surprised', 'shield', 'flinch'];

export type Weights = Record<ReactionType, number>;

export interface PersonState {
  id: number;
  x: number;
  z: number;
  yaw: number;
  /** 歩いた累積距離（足の位相に使う＝足が滑らない） */
  dist: number;
  speed: number;
  /** 0=歩き 1=走り */
  run: number;
  w: Weights;
  seed: number;
  look: Vec3;
  colors: {shirt: string; pants: string; hair: string; skin: string};
  scale: number;
  bag: boolean;
}

interface Interval {
  a: number;
  b: number;
  type: ReactionType;
  who: Who;
}

interface Agent {
  id: number;
  axis: 'x' | 'z';
  side: 1 | -1;
  half: 1 | -1;
  center: number;
  lateral: number;
  amp: number;
  speed: number;
  phase0: number;
  standing: boolean;
  standYaw: number;
  delay: number;
  alt: boolean;
  colors: PersonState['colors'];
  scale: number;
  bag: boolean;
}

interface Table {
  move: Float32Array; // ∫(1-stop)
  flee: Float32Array; // ∫panic
}

export interface Sim {
  theme: ThemeConfig;
  layout: Layout;
  deform: DeformInfo;
  agents: Agent[];
  intervals: Interval[];
  tables: {crowd: Table; crowdAlt: Table};
  hero: {x: Float32Array; z: Float32Array; dist: Float32Array; yaw: Float32Array; speed: Float32Array};
  traffic: Float32Array;
  n: number;
}

const PALETTE = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#ecf0f1', '#34495e', '#9b59b6', '#e67e22', '#1abc9c', '#95a5a6', '#2c3e50', '#d35400', '#c0392b', '#7f8c8d', '#f5f5dc', '#556b2f'];
const PANTS = ['#2c3e50', '#1f1f1f', '#4a5568', '#3b3b58', '#6b5b45', '#1e3a5f', '#cfcfcf'];
const HAIR = ['#1a1a1a', '#2b1d14', '#3d2b1f', '#5a3e2b', '#111', '#7a6a5a', '#c9b48a'];
const SKIN = ['#f1c6a5', '#e6b590', '#d9a07a', '#f5d0b5', '#c98c62'];

/** 代替リアクション（全員が同じ動きにならないように一部の人は別の反応をする） */
const altOf = (t: ReactionType): ReactionType => (t === 'lookUp' ? 'phone' : t === 'panic' ? 'crouch' : t === 'cheer' ? 'point' : t);

const metricCrossings = (theme: ThemeConfig, metric: string, above: number, end: number) => {
  const def = theme.metrics.find((m) => m.id === metric);
  if (!def) throw new Error(`reactionRule: metric "${metric}" が metrics にありません`);
  const out: {a: number; b: number}[] = [];
  let start: number | null = null;
  for (let t = 0; t <= end; t += DT) {
    const v = sample(def.track, t);
    if (v > above && start === null) start = t;
    if (v <= above && start !== null) {
      out.push({a: start, b: t});
      start = null;
    }
  }
  if (start !== null) out.push({a: start, b: end + 10});
  return out;
};

const groupWeight = (intervals: Interval[], group: 'hero' | 'crowd', t: number, alt: boolean): Weights => {
  const w = {} as Weights;
  for (const r of ALL_REACTIONS) w[r] = 0;
  for (const iv of intervals) {
    if (iv.who !== 'all' && iv.who !== group) continue;
    const type = alt ? altOf(iv.type) : iv.type;
    const fin = type === 'flinch' || type === 'surprised' ? 0.12 : 0.35;
    w[type] = Math.max(w[type], windowed(t, iv.a, iv.b, fin, 0.6));
  }
  return w;
};

const stopOf = (w: Weights) => {
  let s = 0;
  for (const r of ALL_REACTIONS) if (!NON_STOPPING.includes(r)) s = Math.max(s, w[r]);
  return clamp(s);
};

export const buildSim = (theme: ThemeConfig): Sim => {
  const layout = buildLayout(theme.world);
  const end = theme.duration + 2;
  const n = Math.ceil(end / DT) + 2;

  // ---- リアクション区間（イベント＋数値ルール） ----
  const intervals: Interval[] = [];
  for (const e of theme.reactions ?? []) intervals.push({a: e.t, b: e.until ?? e.t + 3, type: e.type, who: e.who ?? 'all'});
  for (const r of theme.reactionRules ?? []) {
    for (const c of metricCrossings(theme, r.metric, r.above, end)) intervals.push({...c, type: r.type, who: r.who ?? 'all'});
  }

  // ---- 群衆の積分テーブル ----
  const mkTable = (alt: boolean): Table => {
    const move = new Float32Array(n);
    const flee = new Float32Array(n);
    for (let k = 1; k < n; k++) {
      const w = groupWeight(intervals, 'crowd', k * DT, alt);
      move[k] = move[k - 1] + (1 - stopOf(w)) * DT;
      flee[k] = flee[k - 1] + w.panic * DT;
    }
    return {move, flee};
  };
  const tables = {crowd: mkTable(false), crowdAlt: mkTable(true)};

  // ---- 車の流れ ----
  const traffic = new Float32Array(n);
  for (let k = 1; k < n; k++) traffic[k] = traffic[k - 1] + sample(theme.world?.traffic, k * DT, 1) * DT;

  // ---- 群衆エージェント ----
  const rnd = mulberry32(theme.crowd.seed ?? 11);
  const palette = theme.crowd.palette ?? PALETTE;
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const agents: Agent[] = [];
  const src = theme.source;
  for (let i = 0; i < theme.crowd.count; i++) {
    const axis: 'x' | 'z' = rnd() < 0.62 ? 'x' : 'z';
    const side: 1 | -1 = rnd() < 0.5 ? 1 : -1;
    const half: 1 | -1 = rnd() < 0.5 ? 1 : -1;
    const standing = rnd() < (theme.crowd.standingRatio ?? 0.3);
    const amp = standing ? 0 : 3 + rnd() * 14;
    const minU = ROAD + 1 + amp;
    const maxU = 70 - amp;
    // 交差点（発生源）の近くほど人を多めに配置
    const center = half * (minU + Math.pow(rnd(), 1.7) * Math.max(1, maxU - minU));
    const lateral = side * (ROAD + 0.9 + rnd() * (WALK - ROAD - 1.6));
    const px = axis === 'x' ? center : lateral;
    const pz = axis === 'x' ? lateral : center;
    const d = Math.hypot(px - src[0], pz - src[2]);
    agents.push({
      id: i,
      axis,
      side,
      half,
      center,
      lateral,
      amp,
      speed: 1.0 + rnd() * 0.6,
      phase0: rnd() * Math.PI * 2,
      standing,
      standYaw: rnd() * Math.PI * 2,
      // 音や衝撃は遠い人ほど遅れて届く＋個人差
      delay: d / 120 + rnd() * 0.45,
      alt: rnd() < 0.3,
      colors: {shirt: pick(palette), pants: pick(PANTS), hair: pick(HAIR), skin: pick(SKIN)},
      scale: 0.9 + rnd() * 0.18,
      bag: rnd() < 0.35,
    });
  }
  // 立ち話グループ：近くの立ち止まり客をお互いに向き合わせる
  for (const a of agents) {
    if (!a.standing) continue;
    const ax = a.axis === 'x' ? a.center : a.lateral;
    const az = a.axis === 'x' ? a.lateral : a.center;
    let best: Agent | null = null;
    let bd = 3.5;
    for (const b of agents) {
      if (b === a || !b.standing) continue;
      const bx = b.axis === 'x' ? b.center : b.lateral;
      const bz = b.axis === 'x' ? b.lateral : b.center;
      const dd = Math.hypot(bx - ax, bz - az);
      if (dd < bd) {
        bd = dd;
        best = b;
      }
    }
    if (best) {
      const bx = best.axis === 'x' ? best.center : best.lateral;
      const bz = best.axis === 'x' ? best.lateral : best.center;
      a.standYaw = Math.atan2(bx - ax, bz - az);
    }
  }

  // ---- 主人公の経路テーブル ----
  const path = theme.hero.path;
  const hx = new Float32Array(n);
  const hz = new Float32Array(n);
  const hd = new Float32Array(n);
  const hyaw = new Float32Array(n);
  const hs = new Float32Array(n);
  const posAt = (t: number): [number, number] => {
    if (t <= path[0].t) return [path[0].x, path[0].z];
    for (let i = 1; i < path.length; i++) {
      if (t <= path[i].t) {
        const a = path[i - 1];
        const b = path[i];
        const k = smoothstep(a.t, b.t, t);
        return [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k];
      }
    }
    const l = path[path.length - 1];
    return [l.x, l.z];
  };
  let yaw = 0;
  {
    const [x1, z1] = posAt(0.5);
    const [x0, z0] = posAt(0);
    if (Math.hypot(x1 - x0, z1 - z0) > 0.01) yaw = Math.atan2(x1 - x0, z1 - z0);
  }
  for (let k = 0; k < n; k++) {
    const t = k * DT;
    let [x, z] = posAt(t);
    [x, z] = pushOutOfBoxes(x, z, PERSON_RADIUS, layout.obstacles);
    hx[k] = x;
    hz[k] = z;
    if (k > 0) {
      const dx = x - hx[k - 1];
      const dz = z - hz[k - 1];
      const step = Math.hypot(dx, dz);
      hd[k] = hd[k - 1] + step;
      hs[k] = step / DT;
      let desired = yaw;
      if (hs[k] > 0.15) desired = Math.atan2(dx, dz);
      else if (theme.hero.faceWhenIdle) {
        const f = theme.hero.faceWhenIdle === 'source' ? src : theme.hero.faceWhenIdle;
        desired = Math.atan2(f[0] - x, f[2] - z);
      }
      yaw = lerpAngle(yaw, desired, 1 - Math.exp(-DT * 7));
    }
    hyaw[k] = yaw;
  }

  return {theme, layout, deform: buildDeformInfo(layout), agents, intervals, tables, hero: {x: hx, z: hz, dist: hd, yaw: hyaw, speed: hs}, traffic, n};
};

const at = (arr: Float32Array, t: number) => {
  const f = clamp(t / DT, 0, arr.length - 1);
  const i = Math.floor(f);
  const k = f - i;
  return arr[i] + ((arr[Math.min(i + 1, arr.length - 1)] ?? arr[i]) - arr[i]) * k;
};
/** 遅延 d だけずらした積分値 */
const shifted = (arr: Float32Array, t: number, d: number, base: number) => (t < d ? t * base : d * base + at(arr, t - d));

const flat = (a: number) => {
  const k = Math.floor(a / Math.PI);
  const r = a - k * Math.PI;
  return 2 * k + (r <= Math.PI / 2 ? Math.sin(r) : 2 - Math.sin(r));
};

export interface Frame {
  t: number;
  hero: PersonState;
  crowd: PersonState[];
  metrics: Record<string, number>;
  shake: number;
}

const zeroW = (): Weights => {
  const w = {} as Weights;
  for (const r of ALL_REACTIONS) w[r] = 0;
  return w;
};

export const frameAt = (sim: Sim, t: number): Frame => {
  const {theme, layout} = sim;
  const src = theme.source;
  const metrics: Record<string, number> = {};
  for (const m of theme.metrics) metrics[m.id] = sample(m.track, t);

  // 主人公
  const hw = groupWeight(sim.intervals, 'hero', t, false);
  const hspeed = at(sim.hero.speed, t);
  const hxv = at(sim.hero.x, t);
  const hzv = at(sim.hero.z, t);
  const heroLookAway = FACE_SOURCE.reduce((m, r) => Math.max(m, hw[r]), 0);
  const heroYaw = lerpAngle(at(sim.hero.yaw, t), Math.atan2(src[0] - hxv, src[2] - hzv), heroLookAway * (hspeed < 0.3 ? 1 : 0.3));
  const hero: PersonState = {
    id: -1,
    x: hxv,
    z: hzv,
    yaw: heroYaw,
    dist: at(sim.hero.dist, t),
    speed: hspeed,
    run: smoothstep(1.8, 3.0, hspeed),
    w: hw,
    seed: 0.5,
    look: src,
    colors: {shirt: theme.hero.shirt, pants: theme.hero.pants ?? '#2d3e50', hair: theme.hero.hair ?? '#1a1a1a', skin: theme.hero.skin ?? '#f1c6a5'},
    scale: 1,
    bag: true,
  };

  // 群衆
  const crowd: PersonState[] = [];
  for (const a of sim.agents) {
    const tl = a.alt ? sim.tables.crowdAlt : sim.tables.crowd;
    const tt = Math.max(0, t - a.delay);
    const w = a.delay > t ? zeroW() : groupWeight(sim.intervals, 'crowd', tt, a.alt);
    const mv = shifted(tl.move, t, a.delay, 1);
    const fl = t < a.delay ? 0 : at(tl.flee, t - a.delay);
    let u = a.center;
    let walkYaw = a.standYaw;
    let dist = 0;
    let speed = 0;
    if (!a.standing) {
      const th = (mv * a.speed) / a.amp + a.phase0;
      u = a.center + a.amp * Math.sin(th);
      const c = Math.cos(th);
      const dirYaw = a.axis === 'x' ? Math.PI / 2 : 0;
      walkYaw = dirYaw + Math.PI * (1 - smoothstep(-0.22, 0.22, c));
      dist = a.amp * (flat(th) - flat(a.phase0));
      speed = a.speed * Math.abs(c) * (1 - stopOf(w));
    }
    // 逃げる：発生源と反対方向へ歩道沿いに走る
    const srcU = a.axis === 'x' ? src[0] : src[2];
    const away = Math.sign(u - srcU) || a.half;
    const fleeDist = fl * 5.2;
    u += away * fleeDist;
    if (a.half > 0) u = Math.max(u, ROAD + 0.7);
    else u = Math.min(u, -(ROAD + 0.7));
    u = clamp(u, -EXTENT - 30, EXTENT + 30);
    dist += fleeDist;
    const fleeYaw = (a.axis === 'x' ? Math.PI / 2 : 0) + (away > 0 ? 0 : Math.PI);
    let yawv = lerpAngle(walkYaw, fleeYaw, smoothstep(0, 0.4, w.panic));
    const x = a.axis === 'x' ? u : a.lateral;
    const z = a.axis === 'x' ? a.lateral : u;
    const face = FACE_SOURCE.reduce((m, r) => Math.max(m, w[r]), 0);
    yawv = lerpAngle(yawv, Math.atan2(src[0] - x, src[2] - z), face * (1 - w.panic));
    crowd.push({
      id: a.id,
      x,
      z,
      yaw: yawv,
      dist,
      speed: speed + w.panic * 5.2,
      run: smoothstep(0.2, 0.7, w.panic),
      w,
      seed: (a.id * 0.618) % 1,
      look: src,
      colors: a.colors,
      scale: a.scale,
      bag: a.bag,
    });
  }
  // 範囲内だけ強くなる場：中にいる人だけ反応（主人公は影響を受けない）
  const fs = fieldAt(theme, t, hero, metrics);
  if (fs && theme.field?.rules) {
    for (const c of crowd) {
      const g = localStrength(fs, c.x, c.z);
      if (g <= 1.01) continue;
      for (const r of theme.field.rules) {
        const w = smoothstep(r.above, r.above * 1.25 + 0.2, g);
        c.w[r.type] = Math.max(c.w[r.type], w);
      }
      // 這う・重い人は走れない
      c.run *= 1 - Math.max(c.w.crawl, c.w.heavy);
    }
  }

  // 貫通防止（人 vs 人、人 vs 建物）。主人公は優先して動かさない。
  const pts = [{x: hero.x, z: hero.z, fixed: true}, ...crowd.map((c) => ({x: c.x, z: c.z}))];
  separate(pts, PERSON_RADIUS, layout.obstacles, 3);
  crowd.forEach((c, i) => {
    c.x = pts[i + 1].x;
    c.z = pts[i + 1].z;
  });

  // カメラ揺れ量
  let shake = 0;
  for (const e of theme.shakes ?? []) {
    if (t >= e.t) shake += e.strength * Math.exp(-(t - e.t) / (e.decay ?? 0.6));
  }
  for (const r of theme.shakeRules ?? []) {
    shake += r.maxStrength * clamp((metrics[r.metric] - r.from) / (r.to - r.from));
  }
  return {t, hero, crowd, metrics, shake};
};

/** 車の位置（純関数） */
export const carPos = (sim: Sim, i: number, t: number): {x: number; z: number; yaw: number} => {
  const c = sim.layout.cars[i];
  if (c.speed === 0) return {x: c.lane, z: c.offset, yaw: c.axis === 'z' ? 0 : Math.PI / 2};
  const LOOP = 400;
  const s = c.offset + c.speed * at(sim.traffic, t);
  const u = ((((s % LOOP) + LOOP) % LOOP) - LOOP / 2) * c.dir;
  return {x: u, z: c.lane, yaw: c.dir > 0 ? Math.PI / 2 : -Math.PI / 2};
};

export const heroPosAt = (sim: Sim, t: number): Vec3 => [at(sim.hero.x, t), 0, at(sim.hero.z, t)];

export {noise1};
