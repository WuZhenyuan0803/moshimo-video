/**
 * 音（共通部品）。テーマの sfx / bgm を動画のタイムライン（先見せ→巻き戻し→本編）に自動配置する。
 * 字幕が出るたびの小さな効果音、巻き戻し音、タイトル音、オチの音もここで自動付与。
 * 音素材は public/audio/ （scripts/gen-audio.mjs で生成。好きな素材に差し替え可）
 */
import React from 'react';
import {Audio, Sequence, interpolate, staticFile} from 'remotion';
import {FPS, mainFrameOf, segmentLengths} from '../engine/timemap';
import type {ThemeConfig} from '../engine/types';

const sfxSrc = (name: string) => staticFile(`audio/sfx_${name}.wav`);
const bgmSrc = (name: string) => staticFile(`audio/bgm_${name}.wav`);

const Sfx: React.FC<{at: number; name: string; volume?: number}> = ({at, name, volume = 1}) => (
  <Sequence from={Math.max(0, at)} durationInFrames={FPS * 8} layout="none">
    <Audio src={sfxSrc(name)} volume={volume} />
  </Sequence>
);

const BgmSection: React.FC<{from: number; len: number; name: string; volume: number; trim?: number}> = ({from, len, name, volume, trim = 0}) => {
  if (len <= 0) return null;
  const fade = Math.min(15, Math.floor(len / 3));
  return (
    <Sequence from={from} durationInFrames={len} layout="none">
      <Audio
        src={bgmSrc(name)}
        loop
        trimBefore={trim}
        volume={(f) => interpolate(f, [0, fade, len - fade, len], [0, volume, volume, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}
      />
    </Sequence>
  );
};

export const AudioTrack: React.FC<{theme: ThemeConfig}> = ({theme}) => {
  const seg = segmentLengths(theme);
  const teaserFrames = Math.round(seg.teaser * FPS);
  const rewindFrames = Math.round(seg.rewind * FPS);
  const mainStart = teaserFrames + rewindFrames;
  const from = theme.teaser.from;
  const bgm = theme.bgm ?? [];
  const sfx = theme.sfx ?? [];
  const bgmAt = (t: number) => {
    let c = bgm[0];
    for (const b of bgm) if (b.t <= t) c = b;
    return c;
  };
  const teaserBgm = bgmAt(from);
  return (
    <>
      {/* ---- 先見せ ---- */}
      {teaserBgm ? <BgmSection from={0} len={teaserFrames} name={teaserBgm.name} volume={teaserBgm.volume ?? 0.5} trim={Math.round((from - teaserBgm.t) * FPS)} /> : null}
      {sfx
        .filter((s) => s.t >= from && s.t < from + seg.teaser)
        .map((s, i) => (
          <Sfx key={`ts${i}`} at={Math.round((s.t - from) * FPS)} name={s.name} volume={s.volume} />
        ))}
      {/* ---- 巻き戻し ---- */}
      <Sfx at={teaserFrames} name="rewind" volume={0.9} />
      {/* ---- 本編 ---- */}
      <Sfx at={mainStart + 2} name="title" volume={0.8} />
      {bgm.map((b, i) => {
        const start = mainFrameOf(theme, b.t);
        const end = i + 1 < bgm.length ? mainFrameOf(theme, bgm[i + 1].t) + 10 : mainFrameOf(theme, theme.duration);
        return <BgmSection key={`b${i}`} from={start} len={end - start} name={b.name} volume={b.volume ?? 0.5} />;
      })}
      {sfx.map((s, i) => (
        <Sfx key={`s${i}`} at={mainFrameOf(theme, s.t)} name={s.name} volume={s.volume} />
      ))}
      {theme.captions.map((c, i) => (c.t > 2.8 ? <Sfx key={`c${i}`} at={mainFrameOf(theme, c.t)} name="pop" volume={0.25} /> : null))}
      {(theme.scale ?? []).map((s, i) => (i > 0 ? <Sfx key={`sc${i}`} at={mainFrameOf(theme, s.t)} name="levelup" volume={0.6} /> : null))}
      <Sfx at={mainFrameOf(theme, theme.ending.t)} name="ending" volume={0.9} />
    </>
  );
};
