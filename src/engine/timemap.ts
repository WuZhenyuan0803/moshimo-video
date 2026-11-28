/**
 * 動画の構成：
 *   [先見せ teaser] → [巻き戻し rewind] → [本編 main（タイトルカードから開始）] → [共通エンディング outro]
 * 動画上のフレームを「本編の時刻 t」に変換する。シーンは t の純関数なので、
 * 先見せも巻き戻しも同じ描画コードで作れる。
 */
import {OUTRO} from '../config/outro';
import {ease} from './math';
import type {ThemeConfig} from './types';

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const MAX_SECONDS = 180;

export type Segment = 'teaser' | 'rewind' | 'main' | 'outro';

export const segmentLengths = (theme: ThemeConfig) => {
  const teaser = theme.teaser.length;
  const rewind = theme.teaser.rewindLength ?? 1.2;
  const outro = theme.outro === false ? 0 : OUTRO.length;
  return {teaser, rewind, main: theme.duration, outro, total: teaser + rewind + theme.duration + outro};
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
  if (local >= s.main && s.outro > 0) {
    // エンディング中は本編の最後の場面で止める
    const ol = local - s.main;
    return {segment: 'outro', t: s.main - 0.001, local: ol, progress: ol / s.outro};
  }
  return {segment: 'main', t: local, local, progress: local / s.main};
};

/** エンディングが始まる動画上のフレーム */
export const outroStartFrame = (theme: ThemeConfig) => {
  const s = segmentLengths(theme);
  return Math.round((s.teaser + s.rewind + s.main) * FPS);
};

/** 本編の時刻 t が動画上の何フレーム目か（音の配置に使う） */
export const mainFrameOf = (theme: ThemeConfig, t: number) => {
  const s = segmentLengths(theme);
  return Math.round((s.teaser + s.rewind + t) * FPS);
};
