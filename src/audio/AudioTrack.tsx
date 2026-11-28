/**
 * 音（共通部品）。テーマの sfx / bgm を動画のタイムライン（先見せ→巻き戻し→本編）に自動配置する。
 * 字幕が出るたびの小さな効果音、巻き戻し音、タイトル音、オチの音もここで自動付与。
 * 音素材は public/audio/ （scripts/gen-audio.mjs で生成。好きな素材に差し替え可）
 */
import React, {useEffect, useState} from 'react';
import {Audio, Sequence, continueRender, delayRender, interpolate, staticFile} from 'remotion';
import type {VoiceManifest} from '../engine/narration';
import {OUTRO} from '../config/outro';
import {FPS, mainFrameOf, outroStartFrame, segmentLengths} from '../engine/timemap';
import type {ThemeConfig} from '../engine/types';

/**
 * ナレーション音声の一覧（scripts/voice.ts が public/voice/<id>/manifest.json に書き出す）。
 * まだ生成していなければ null（ナレーションなしで動く）。
 */
export const useVoiceManifest = (theme: ThemeConfig): VoiceManifest | null => {
  const [m, setM] = useState<VoiceManifest | null>(null);
  const [handle] = useState(() => (theme.voice ? delayRender('voice manifest') : null));
  useEffect(() => {
    if (handle === null) return;
    fetch(staticFile(`voice/${theme.id}/manifest.json`))
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setM(j && j.speaker === theme.voice?.speaker ? j : null))
      .catch(() => setM(null))
      .finally(() => continueRender(handle));
  }, [handle, theme.id, theme.voice?.speaker]);
  return m;
};

/** public/ にファイルがあるか（無ければ false。エンディングの音声などに使う） */
export const useStaticExists = (file: string): boolean => {
  const [ok, setOk] = useState(false);
  const [handle] = useState(() => delayRender(`check ${file}`));
  useEffect(() => {
    fetch(staticFile(file), {method: 'HEAD'})
      .then((r) => setOk(r.ok))
      .catch(() => setOk(false))
      .finally(() => continueRender(handle));
  }, [file, handle]);
  return ok;
};

/** ナレーション中は BGM を下げる（ダッキング） */
const duckAt = (manifest: VoiceManifest | null, frame: number, duck: number) => {
  if (!manifest) return 1;
  const sec = frame / FPS;
  let k = 1;
  for (const l of manifest.lines) {
    const a = l.at - 0.15;
    const b = l.at + l.duration + 0.25;
    if (sec < a - 0.25 || sec > b + 0.35) continue;
    const w = sec < a ? (sec - (a - 0.25)) / 0.25 : sec > b ? 1 - (sec - b) / 0.35 : 1;
    k = Math.min(k, 1 - (1 - duck) * Math.max(0, Math.min(1, w)));
  }
  return k;
};

const sfxSrc = (name: string) => staticFile(`audio/sfx_${name}.wav`);
const bgmSrc = (name: string) => staticFile(`audio/bgm_${name}.wav`);

const Sfx: React.FC<{at: number; name: string; volume?: number}> = ({at, name, volume = 1}) => (
  <Sequence from={Math.max(0, at)} durationInFrames={FPS * 8} layout="none">
    <Audio src={sfxSrc(name)} volume={volume} />
  </Sequence>
);

const BgmSection: React.FC<{from: number; len: number; name: string; volume: number; trim?: number; duck?: (f: number) => number}> = ({from, len, name, volume, trim = 0, duck = () => 1}) => {
  if (len <= 0) return null;
  const fade = Math.min(15, Math.floor(len / 3));
  return (
    <Sequence from={from} durationInFrames={len} layout="none">
      <Audio
        src={bgmSrc(name)}
        loop
        trimBefore={trim}
        volume={(f) => interpolate(f, [0, fade, len - fade, len], [0, volume, volume, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) * duck(from + f)}
      />
    </Sequence>
  );
};

export const AudioTrack: React.FC<{theme: ThemeConfig; voice: VoiceManifest | null; outroVoice?: boolean}> = ({theme, voice, outroVoice}) => {
  const seg = segmentLengths(theme);
  const duckK = theme.voice?.duck ?? 0.4;
  const duck = (f: number) => duckAt(voice, f, duckK);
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
      {teaserBgm ? <BgmSection duck={duck} from={0} len={teaserFrames} name={teaserBgm.name} volume={teaserBgm.volume ?? 0.5} trim={Math.round((from - teaserBgm.t) * FPS) % (FPS * 8)} /> : null}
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
        return <BgmSection duck={duck} key={`b${i}`} from={start} len={end - start} name={b.name} volume={b.volume ?? 0.5} />;
      })}
      {sfx.map((s, i) => (
        <Sfx key={`s${i}`} at={mainFrameOf(theme, s.t)} name={s.name} volume={s.volume} />
      ))}
      {theme.captions.map((c, i) => (c.t > 2.8 ? <Sfx key={`c${i}`} at={mainFrameOf(theme, c.t)} name="pop" volume={0.25} /> : null))}
      {(theme.scale ?? []).map((s, i) => (i > 0 ? <Sfx key={`sc${i}`} at={mainFrameOf(theme, s.t)} name="levelup" volume={0.6} /> : null))}
      <Sfx at={mainFrameOf(theme, theme.ending.t)} name="ending" volume={0.9} />
      {/* ---- 共通エンディング ---- */}
      {seg.outro > 0 ? (
        <>
          {Array.from({length: 9}, (_, i) => (
            <Sfx key={`ot${i}`} at={outroStartFrame(theme) + Math.round((OUTRO.countStart + (i / 9) * (OUTRO.countEnd - OUTRO.countStart) * 0.8) * FPS)} name="tick" volume={0.5} />
          ))}
          <Sfx at={outroStartFrame(theme) + Math.round(OUTRO.countEnd * FPS)} name="levelup" volume={0.7} />
          <Sfx at={outroStartFrame(theme) + Math.round(OUTRO.tap * FPS)} name="pop" volume={0.9} />
          {outroVoice ? (
            <Sequence from={outroStartFrame(theme) + Math.round(OUTRO.voiceAt * FPS)} durationInFrames={Math.round((seg.outro - OUTRO.voiceAt) * FPS)} layout="none">
              <Audio src={staticFile(OUTRO.voiceFile)} volume={OUTRO.voiceVolume} />
            </Sequence>
          ) : null}
        </>
      ) : null}
      {/* ---- ナレーション ---- */}
      {(voice?.lines ?? []).map((l) => (
        <Sequence key={l.id} from={Math.round(l.at * FPS)} durationInFrames={Math.ceil((l.duration + 0.5) * FPS)} layout="none">
          <Audio src={staticFile(`voice/${theme.id}/${l.file}`)} />
        </Sequence>
      ))}
    </>
  );
};
