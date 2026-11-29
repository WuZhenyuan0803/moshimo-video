/** 1本の「もしも動画」コンポジション。テーマを渡すだけで全体を組み立てる。 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {AudioTrack, useStaticExists, useVoiceManifest} from '../audio/AudioTrack';
import {OUTRO} from '../config/outro';
import {EndCard} from '../ui/EndCard';
import {cameraAt} from '../camera/shots';
import {EndingCard, HUD, VoiceCredit, RewindOverlay, TeaserOverlay, TitleCard, TransitionOverlay, whipFilter} from '../ui/HUD';
import {hash1} from './math';
import {Scene3D} from './Scene3D';
import {buildSim, frameAt} from './simulation';
import {HEIGHT, mapFrame, WIDTH} from './timemap';
import type {ThemeConfig} from './types';

const simCache = new WeakMap<ThemeConfig, ReturnType<typeof buildSim>>();
export const getSim = (theme: ThemeConfig) => {
  let s = simCache.get(theme);
  if (!s) {
    s = buildSim(theme);
    simCache.set(theme, s);
  }
  return s;
};

export const MoshimoVideo: React.FC<{theme: ThemeConfig}> = ({theme}) => {
  const frame = useCurrentFrame();
  const sim = useMemo(() => getSim(theme), [theme]);
  const voice = useVoiceManifest(theme);
  const m = mapFrame(theme, frame);
  const f = frameAt(sim, m.t);
  const cam = cameraAt(sim, m.t, f.shake, f);
  const rewinding = m.segment === 'rewind';
  const outro = m.segment === 'outro';
  const outroVoice = useStaticExists(OUTRO.voiceFile);
  const filter = [rewinding ? 'saturate(0.35) contrast(1.25) brightness(1.1) hue-rotate(-12deg)' : '', outro ? `blur(${Math.min(8, m.local * 30)}px)` : '', whipFilter(cam.shot, cam.local) ?? ''].join(' ').trim() || undefined;
  const jitter = rewinding ? (hash1(frame) - 0.5) * 24 : 0;
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <AbsoluteFill style={{filter, transform: `translateX(${jitter}px)`}}>
        <ThreeCanvas
          width={WIDTH}
          height={HEIGHT}
          shadows
          gl={{antialias: true, preserveDrawingBuffer: true, stencil: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05}}
          camera={{fov: 45, near: 0.1, far: 20000, position: [0, 10, 30]}}
        >
          <Scene3D sim={sim} frame={f} cam={cam} />
        </ThreeCanvas>
      </AbsoluteFill>
      {m.segment === 'main' ? <TransitionOverlay shot={cam.shot} local={cam.local} /> : null}
      {!outro ? <HUD theme={theme} t={m.t} segment={m.segment} /> : null}
      {m.segment === 'teaser' ? <TeaserOverlay theme={theme} local={m.local} /> : null}
      {rewinding ? <RewindOverlay progress={m.progress} frame={frame} /> : null}
      {m.segment === 'main' ? <TitleCard theme={theme} t={m.t} /> : null}
      {m.segment === 'main' ? <EndingCard theme={theme} t={m.t} /> : null}
      {outro ? <EndCard local={m.local} voiceCredit={outroVoice} /> : null}
      <AudioTrack theme={theme} voice={voice} outroVoice={outroVoice} />
      {theme.voice && (voice || theme.voice.showCredit === 'always') && !outro ? <VoiceCredit text={theme.voice.credit} /> : null}
    </AbsoluteFill>
  );
};
