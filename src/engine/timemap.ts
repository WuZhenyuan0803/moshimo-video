/**
 * 動画の構成：
 *   [先見せ teaser] → [巻き戻し rewind] → [本編 main（タイトルカードから開始）]
 * 動画上のフレームを「本編の時刻 t」に変換する。シーンは t の純関数なので、
 * 先見せも巻き戻しも同じ描画コードで作れる。
 */
import {ease} from './math';
import type {ThemeConfig} from './types';

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const MAX_SECONDS = 180;

export type Segment = 'teaser' | 'rewind' | 'main';

export const segmentLengths = (theme: ThemeConfig) => {
  const teaser = theme.teaser.length;
  const rewind = theme.teaser.rewindLength ?? 1.2;
  return {teaser, rewind, main: theme.duration, total: teaser + rewind + theme.duration};
};

export const totalFrames = (theme: ThemeConfig) => {
  const s = segmentLengths(theme);
  const frames = Math.round(s.total * FPS);
  if (frames > MAX_SECONDS * FPS) {
    throw new Error(`「${theme.title}」の尺が ${s.total.toFixed(1)} 秒です。ショートの上限 ${MAX_SECONDS} 秒以内にしてください。`);
  }
  return frames;
};

export const mapFrame = (theme: ThemeConfig, frame: number): {segment: Segment; t: number; local: number; progress: number} => {
  const s = segmentLengths(theme);
  const sec = frame / FPS;
  if (sec < s.teaser) {
    return {segment: 'teaser', t: theme.teaser.from + sec, local: sec, progress: sec / s.teaser};
  }
  if (sec < s.teaser + s.rewind) {
    const local = sec - s.teaser;
    const k = local / s.rewind;
    const startT = theme.teaser.from + s.teaser;
    // 巻き戻しは加速→減速して t=0 に着地
    return {segment: 'rewind', t: startT * (1 - ease('inOut', k)), local, progress: k};
  }
  const local = sec - s.teaser - s.rewind;
  return {segment: 'main', t: local, local, progress: local / s.main};
};

/** 本編の時刻 t が動画上の何フレーム目か（音の配置に使う） */
export const mainFrameOf = (theme: ThemeConfig, t: number) => {
  const s = segmentLengths(theme);
  return Math.round((s.teaser + s.rewind + t) * FPS);
};
