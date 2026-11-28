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
import {sample} from './math';
import type {Frame, Sim} from './simulation';
import {deformAt, fieldAt} from './field';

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
      c.near = h > 100 ? 1 : 0.08;
      c.far = 20000;
      scene.fog = new THREE.Fog(fogColor, 50 + h * 1.5, 280 + h * 7);
      scene.background = null;
    }
    c.updateProjectionMatrix();
  });
  return null;
};

export const Scene3D: React.FC<{sim: Sim; frame: Frame; cam: CameraResult}> = ({sim, frame, cam}) => {
  const {theme} = sim;
  const t = frame.t;
  const sky = sample(theme.world?.sky, t, 0);
  const s = skyAt(sky);
  const ground = cam.stage === 'ground';
  const Effects = theme.Effects;
  const field = fieldAt(theme, t, frame.hero, frame.metrics);
  return (
    <>
      <CameraApply cam={cam} fogColor={s.fog} />
      <group visible={ground}>
        <Sky sky={sky} camPos={cam.pos} />
        {DBG.includes('nolights') ? null : <Lights sky={sky} focus={[cam.look[0], 0, cam.look[2]]} camHeight={cam.pos[1]} />}
        {DBG.includes('noworld') ? null : <GroundWorld sim={sim} t={t} night={sky / 2} field={field} />}
        <Person p={frame.hero} time={t} hero />
        {DBG.includes('nocrowd') ? null : frame.crowd.map((p) => (
          // 陥没の中にいる人は穴の底に立つ
          <Person key={p.id} p={p} time={t} groundY={deformAt(field, p.x, p.z, 0, true).dy} />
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
