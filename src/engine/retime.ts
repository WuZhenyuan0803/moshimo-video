/**
 * 尺の付け替え：テーマ内のすべての時刻を、区分的な対応表 [[旧, 新], …] で一括変換する。
 * ナレーションを付けて「この字幕の間が足りない」となった時に、
 * 数値・カメラ・人物・音などを個別に直さず、まとめて伸び縮みさせるための道具。
 *   export const theme = retime(base, [[0, 0], [3, 4], [6, 8], …]);
 */
import type {Key, ThemeConfig, Track} from './types';

export const makeRemap = (pairs: [number, number][]) => {
  const p = [...pairs].sort((a, b) => a[0] - b[0]);
  return (t: number) => {
    if (t <= p[0][0]) return p[0][1] + (t - p[0][0]);
    for (let i = 1; i < p.length; i++) {
      if (t <= p[i][0]) {
        const [a0, b0] = p[i - 1];
        const [a1, b1] = p[i];
        return b0 + ((t - a0) / (a1 - a0)) * (b1 - b0);
      }
    }
    const [a, b] = p[p.length - 1];
    return b + (t - a);
  };
};

export const retime = (theme: ThemeConfig, pairs: [number, number][]): ThemeConfig => {
  const f = makeRemap(pairs);
  const tr = (track?: Track): Track | undefined => track?.map(([t, v, e]) => [f(t), v, e] as Key);
  const at = <T extends {t: number}>(list?: T[]) => list?.map((x) => ({...x, t: f(x.t)}));
  return {
    ...theme,
    duration: f(theme.duration),
    teaser: {...theme.teaser, from: f(theme.teaser.from)},
    clock: {...theme.clock, track: tr(theme.clock.track)!},
    metrics: theme.metrics.map((m) => ({
      ...m,
      track: tr(m.track)!,
      showFrom: m.showFrom === undefined ? undefined : f(m.showFrom),
      hideAt: m.hideAt === undefined ? undefined : f(m.hideAt),
    })),
    captions: theme.captions.map((c) => ({...c, t: f(c.t), dur: c.dur === undefined ? undefined : f(c.t + c.dur) - f(c.t)})),
    shots: at(theme.shots)!,
    shakes: at(theme.shakes),
    reactions: theme.reactions?.map((r) => ({...r, t: f(r.t), until: r.until === undefined ? undefined : f(r.until)})),
    sfx: at(theme.sfx),
    bgm: at(theme.bgm),
    scale: at(theme.scale),
    narration: at(theme.narration),
    hero: {...theme.hero, path: at(theme.hero.path)!},
    world: theme.world ? {...theme.world, sky: tr(theme.world.sky), traffic: tr(theme.world.traffic)} : undefined,
    earth: theme.earth ? {...theme.earth, spread: tr(theme.earth.spread)!} : undefined,
    ending: {...theme.ending, t: f(theme.ending.t)},
  };
};
