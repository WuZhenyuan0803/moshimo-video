/** ThreeCanvas の中身：カメラ適用・フォグ・ステージ切り替え・人物・テーマ固有エフェクト */
import React, {useLayoutEffect} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {getInputProps} from 'remotion';
const DBG = String((getInputProps() as {debug?: string}).debug ?? '');
import {Person} from '../characters/Person';
import type {CameraResult} from '../camera/shots';
import {EarthStage} from '../world/Earth';
import {GroundWorld, Lights, Sky, skyAt} from '../world/World';
import {groundY} from '../world/layout';
import {sample} from './math';
import type {Frame, Sim} from './simulation';
import {deformAt, fieldAt} from './field';
import {clamp, lerp} from './math';
import type {HeldItemDef} from './types';

const CameraApply: React.FC<{cam: CameraResult; fogColor: THREE.Color}> = ({cam, fogColor}) => {
  const {camera, scene} = useThree();
  useLayoutEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    c.position.set(...cam.pos);
    c.up.set(0, 1, 0);
    c.lookAt(...cam.look);
    if (cam.roll) c.rotateZ(cam.roll);
    c.fov = cam.fov ?? 45;
    if (cam.stage === 'earth') {
      c.near = 0.5;
      c.far = 8000;
      scene.fog = null;
      scene.background = new THREE.Color('#000005');
    } else {
      const h = Math.max(2, cam.pos[1]);
      // 接写（虫の目線など）でも欠けないよう、注視点までの距離に合わせて手前の描画限界を調整
      const dist = Math.hypot(cam.pos[0] - cam.look[0], cam.pos[1] - cam.look[1], cam.pos[2] - cam.look[2]);
      c.near = h > 100 ? 1 : Math.min(0.08, Math.max(0.002, dist * 0.05));
      c.far = 20000;
      scene.fog = new THREE.Fog(fogColor, 50 + h * 1.5, 280 + h * 7);
      scene.background = null;
    }
    c.updateProjectionMatrix();
  });
  return null;
};

/** 投げた小物の放物線（投げる前は手に持っているので描かない） */
const ThrownItem: React.FC<{item: HeldItemDef; t: number; from: [number, number, number]}> = ({item, t, from}) => {
  if (item.throwAt === undefined || t < item.throwAt || !item.to) return null;
  const dur = item.flight ?? 0.9;
  const k = clamp((t - item.throwAt) / dur);
  const to = item.to;
  const arc = item.arc ?? 3;
  const x = lerp(from[0], to[0], k);
  const z = lerp(from[2], to[2], k);
  const y = lerp(from[1], to[1] + 0.05, k) + arc * 4 * k * (1 - k);
  const spin = k < 1 ? t * 14 : 0;
  const M = item.Model;
  return (
    <group position={[x, y, z]} rotation={[spin, spin * 0.6, 0]}>
      <M />
    </group>
  );
};

export const Scene3D: React.FC<{sim: Sim; frame: Frame; cam: CameraResult}> = ({sim, frame, cam}) => {
  const {theme} = sim;
  const t = frame.t;
  const sky = sample(theme.world?.sky, t, 0);
  const s = skyAt(sky);
  const ground = cam.stage === 'ground';
  const Effects = theme.Effects;
  const field = fieldAt(theme, t, frame.hero, frame.metrics);
  const item = theme.hero.item;
  const HeldModel = item?.Model;
  const heldNow = HeldModel && (item?.throwAt === undefined || t < item.throwAt) ? <HeldModel /> : undefined;
  // 投げた位置（投げた瞬間の主人公の右手あたり）
  const throwFrom: [number, number, number] = (() => {
    if (!item?.throwAt) return [0, 0, 0];
    const h = sim.hero;
    const i = Math.min(sim.n - 1, Math.round(item.throwAt * 30));
    const yaw = h.yaw[i];
    return [h.x[i] + Math.sin(yaw) * 0.4 - Math.cos(yaw) * 0.25, 1.7, h.z[i] + Math.cos(yaw) * 0.4 + Math.sin(yaw) * 0.25];
  })();
  return (
    <>
      <CameraApply cam={cam} fogColor={s.fog} />
      <group visible={ground}>
        <Sky sky={sky} camPos={cam.pos} />
        {DBG.includes('nolights') ? null : <Lights sky={sky} focus={[cam.look[0], 0, cam.look[2]]} camHeight={cam.pos[1]} />}
        {DBG.includes('noworld') ? null : <GroundWorld sim={sim} t={t} night={sky / 2} field={field} />}
        <Person p={frame.hero} time={t} hero held={heldNow} groundY={groundY(frame.hero.x, frame.hero.z)} />
        {theme.hero.item ? <ThrownItem item={theme.hero.item} t={t} from={throwFrom} /> : null}
        {DBG.includes('nocrowd') ? null : frame.crowd.map((p) => (
          // 陥没の中にいる人は穴の底に立つ
          <Person key={p.id} p={p} time={t} groundY={groundY(p.x, p.z) + deformAt(field, p.x, p.z, 0, true).dy} />
        ))}
        {Effects ? <Effects t={t} stage="ground" metrics={frame.metrics} source={theme.source} /> : null}
      </group>
      {!ground ? (
        <>
          <EarthStage t={t} def={theme.earth} />
          {Effects ? <Effects t={t} stage="earth" metrics={frame.metrics} source={theme.source} /> : null}
        </>
      ) : null}
    </>
  );
};
