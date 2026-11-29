/**
 * 単純な人型モデル（共通部品）。PersonState を渡すだけで歩く・走る・反応する。
 * 見た目を変えたい場合もここを直せば全テーマ・全員に反映される。
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {PersonState} from '../engine/simulation';
import {BODY, computePose, pelvisHeight} from './pose';

const geo = {
  limb: new THREE.CapsuleGeometry(0.055, 1, 3, 8),
  arm: new THREE.CapsuleGeometry(0.045, 1, 3, 8),
  torso: new THREE.CapsuleGeometry(0.15, 0.32, 4, 10),
  hips: new THREE.BoxGeometry(0.3, 0.16, 0.18),
  head: new THREE.SphereGeometry(BODY.head, 14, 12),
  hair: new THREE.SphereGeometry(BODY.head * 1.06, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
  hand: new THREE.SphereGeometry(0.05, 8, 6),
  foot: new THREE.BoxGeometry(0.1, 0.07, 0.24),
  eye: new THREE.BoxGeometry(0.025, 0.03, 0.01),
  phone: new THREE.BoxGeometry(0.08, 0.15, 0.012),
  bag: new THREE.BoxGeometry(0.26, 0.32, 0.12),
};
const matCache = new Map<string, THREE.Material>();
export const mat = (c: string, emissive = false) => {
  const key = c + (emissive ? '_e' : '');
  let m = matCache.get(key);
  if (!m) {
    m = emissive ? new THREE.MeshBasicMaterial({color: c}) : new THREE.MeshLambertMaterial({color: c});
    matCache.set(key, m);
  }
  return m;
};

const Limb: React.FC<{len: number; g: THREE.BufferGeometry; m: THREE.Material}> = ({len, g, m}) => (
  // カプセルは中心原点・縦1なので、関節から下に伸びるようにずらす
  <mesh geometry={g} material={m} position={[0, -len / 2, 0]} scale={[1, len / (1 + 0.11), 1]} castShadow />
);

/** held：右手に持たせる小物（ドーナツ・スマホ・旗など。手のひらの位置が原点） */
export const Person: React.FC<{p: PersonState; time: number; hero?: boolean; groundY?: number; held?: React.ReactNode}> = ({p, time, hero, groundY = 0, held}) => {
  const pose = computePose(p, time);
  const py = pelvisHeight(pose);
  const m = useMemo(
    () => ({shirt: mat(p.colors.shirt), pants: mat(p.colors.pants), skin: mat(p.colors.skin), hair: mat(p.colors.hair), shoe: mat('#222222'), eye: mat('#111111'), phone: mat('#cfe8ff', true), bag: mat(hero ? '#c0392b' : '#3b3b3b')}),
    [p.colors, hero],
  );
  const leg = (side: 1 | -1, hip: number, knee: number) => (
    <group position={[side * BODY.hipWidth, 0, 0]} rotation={[-hip, 0, 0]}>
      <Limb len={BODY.thigh} g={geo.limb} m={m.pants} />
      <group position={[0, -BODY.thigh, 0]} rotation={[knee, 0, 0]}>
        <Limb len={BODY.shin} g={geo.limb} m={m.pants} />
        {/* 足首は常に地面と平行（-(hip - knee) で打ち消す） */}
        <group position={[0, -BODY.shin, 0]} rotation={[hip - knee, 0, 0]}>
          <mesh geometry={geo.foot} material={m.shoe} position={[0, -BODY.foot / 2 + 0.005, 0.05]} castShadow />
        </group>
      </group>
    </group>
  );
  const arm = (side: 1 | -1, flex: number, abd: number, elbow: number, phone: boolean) => (
    <group position={[side * BODY.shoulderWidth, BODY.torso * 0.86, 0]} rotation={[-flex, 0, side * abd]} >
      <Limb len={BODY.upperArm} g={geo.arm} m={m.shirt} />
      <group position={[0, -BODY.upperArm, 0]} rotation={[-elbow, 0, 0]}>
        <Limb len={BODY.foreArm} g={geo.arm} m={m.skin} />
        <mesh geometry={geo.hand} material={m.skin} position={[0, -BODY.foreArm - 0.02, 0]} />
        {phone && pose.phone > 0.3 ? <mesh geometry={geo.phone} material={m.phone} position={[0, -BODY.foreArm - 0.06, 0.04]} rotation={[0.2, 0, 0]} /> : null}
        {phone && held ? <group position={[0, -BODY.foreArm - 0.06, 0.03]}>{held}</group> : null}
      </group>
    </group>
  );
  return (
    <group position={[p.x, groundY, p.z]} rotation={[0, p.yaw, 0]} scale={p.scale}>
      <group position={[0, py, 0]}>
        <mesh geometry={geo.hips} material={m.pants} position={[0, 0.02, 0]} castShadow />
        {leg(1, pose.hipL, pose.kneeL)}
        {leg(-1, pose.hipR, pose.kneeR)}
        <group rotation={[pose.lean, 0, 0]} position={[0, 0.05, 0]}>
          <mesh geometry={geo.torso} material={m.shirt} position={[0, BODY.torso * 0.5, 0]} castShadow />
          {p.bag ? <mesh geometry={geo.bag} material={m.bag} position={[0, BODY.torso * 0.55, -0.2]} castShadow /> : null}
          {arm(1, pose.shFlexL, pose.shAbdL, pose.elbowL, false)}
          {arm(-1, pose.shFlexR, pose.shAbdR, pose.elbowR, true)}
          <group position={[0, BODY.torso + 0.1, 0]} rotation={[-pose.headPitch, pose.headYaw, 0]}>
            <mesh geometry={geo.head} material={m.skin} position={[0, BODY.head, 0]} castShadow />
            <mesh geometry={geo.hair} material={m.hair} position={[0, BODY.head + 0.012, -0.012]} rotation={[-0.35, 0, 0]} />
            <mesh geometry={geo.eye} material={m.eye} position={[0.04, BODY.head + 0.02, BODY.head * 0.96]} />
            <mesh geometry={geo.eye} material={m.eye} position={[-0.04, BODY.head + 0.02, BODY.head * 0.96]} />
          </group>
        </group>
      </group>
    </group>
  );
};
