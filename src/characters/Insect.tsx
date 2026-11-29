/**
 * 虫（アリ型）のモデル（共通部品）。体長 length(m) を渡すだけで大きさが変わる。
 * - 6本脚の「3本ずつ交互」歩行。脚の位相は進んだ距離から決める（滑らない）
 * - 足先は常に地面に付く（胴体の高さから脚の角度を逆算）
 * - weakness(0..1)：弱ると胴体が下がって腹を引きずり、脚が震え、触角が垂れる
 * - spiracles：体の横の呼吸用の小さな穴（気門）を見せる
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {noise1} from '../engine/math';
import {groundY} from '../world/layout';

export interface InsectState {
  x: number;
  z: number;
  yaw: number;
  /** 体長(m) */
  length: number;
  /** 歩いた距離(m)。脚の位相に使う */
  dist: number;
  speed: number;
  weakness: number;
  seed: number;
}

const G = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  seg: new THREE.CylinderGeometry(1, 0.8, 1, 8).translate(0, -0.5, 0), // 上端が関節
};
const matCache = new Map<string, THREE.Material>();
const mat = (c: string, rough = 0.32) => {
  const k = c + rough;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({color: c, roughness: rough, metalness: 0.15});
    matCache.set(k, m);
  }
  return m;
};

const FEMUR = 0.2;
const TIBIA = 0.32;
const LEG_Z = [0.17, 0.1, 0.03];

export const Insect: React.FC<{s: InsectState; time: number; color?: string; legColor?: string; spiracles?: boolean}> = ({s, time, color = '#1c1410', legColor = '#2b1f17', spiracles}) => {
  const body = mat(color);
  const legM = mat(legColor, 0.45);
  const eyeM = mat('#050505', 0.15);
  const holeM = mat('#c8782f', 0.6);
  const w = Math.max(0, Math.min(1, s.weakness));
  const move = Math.min(1, s.speed / Math.max(0.05, s.length * 0.25));
  const phase = (s.dist / Math.max(1e-4, s.length * 0.5)) * Math.PI * 2;
  const bodyY = 0.19 - w * 0.11;
  const tremble = (k: number) => noise1(time * 14 + k * 3.7, s.seed * 17) * w * 0.12;
  const bob = Math.abs(Math.sin(phase)) * 0.008 * move;
  const legs = useMemo(() => [0, 1, 2].flatMap((i) => [1, -1].map((side) => ({i, side}))), []);
  const antWig = noise1(time * 1.8, s.seed * 5) * 0.25 * (1 - w);
  return (
    <group position={[s.x, groundY(s.x, s.z), s.z]} rotation={[0, s.yaw, 0]} scale={s.length}>
      <group position={[0, bodyY + bob, 0]}>
        {/* 腹（ガスター） */}
        <mesh geometry={G.sphere} material={body} position={[0, 0.02 - w * 0.05, -0.27]} scale={[0.15, 0.14, 0.22]} rotation={[0.35 - w * 0.3, 0, 0]} castShadow />
        {/* 腹柄 */}
        <mesh geometry={G.sphere} material={body} position={[0, 0.01, -0.04]} scale={[0.04, 0.05, 0.04]} castShadow />
        {/* 胸 */}
        <mesh geometry={G.sphere} material={body} position={[0, 0.02, 0.1]} scale={[0.07, 0.07, 0.15]} rotation={[-0.15, 0, 0]} castShadow />
        {/* 頭 */}
        <group position={[0, 0.04 - w * 0.04, 0.31]} rotation={[0.15 + w * 0.3, 0, 0]}>
          <mesh geometry={G.sphere} material={body} scale={[0.1, 0.09, 0.1]} castShadow />
          <mesh geometry={G.sphere} material={eyeM} position={[0.075, 0.02, 0.03]} scale={0.03} />
          <mesh geometry={G.sphere} material={eyeM} position={[-0.075, 0.02, 0.03]} scale={0.03} />
          {/* 大あご */}
          {[1, -1].map((sd) => (
            <mesh key={sd} geometry={G.sphere} material={legM} position={[sd * 0.04, -0.03, 0.1]} scale={[0.025, 0.02, 0.06]} rotation={[0, sd * 0.5, 0]} />
          ))}
          {/* 触角（2節） */}
          {[1, -1].map((sd) => (
            <group key={`a${sd}`} position={[sd * 0.04, 0.06, 0.05]} rotation={[-0.9 + w * 1.2 + antWig * sd, sd * 0.4, 0]}>
              <mesh geometry={G.seg} material={legM} scale={[0.008, 0.16, 0.008]} rotation={[Math.PI, 0, 0]} />
              <group position={[0, 0.16, 0]} rotation={[1.6 - antWig, 0, 0]}>
                <mesh geometry={G.seg} material={legM} scale={[0.007, 0.18, 0.007]} rotation={[Math.PI, 0, 0]} />
              </group>
            </group>
          ))}
        </group>
        {/* 気門（呼吸の穴） */}
        {spiracles
          ? [0.14, 0.06, -0.2, -0.27, -0.34].map((z, k) =>
              [1, -1].map((sd) => (
                <mesh key={`${k}${sd}`} geometry={G.sphere} material={holeM} position={[sd * (z > 0 ? 0.068 : 0.145), z > 0 ? 0.03 : 0.02, z]} scale={[0.008, 0.02, 0.02]} />
              )),
            )
          : null}
        {/* 脚：3本ずつ交互（三脚歩行） */}
        {legs.map(({i, side}) => {
          const group = (i === 1 ? 1 : 0) ^ (side > 0 ? 0 : 1);
          const ph = phase + (group ? Math.PI : 0);
          const swing = Math.sin(ph);
          const lift = Math.max(0, Math.cos(ph)) * 0.35 * move;
          const baseYaw = (i - 1) * -0.55; // 前脚は前、後ろ脚は後ろへ
          const yaw = baseYaw + swing * 0.32 * move + tremble(i * 2 + side);
          const elev = 0.6 + lift + tremble(i * 3 + side + 9) * 2;
          // 足先が地面に届くように脛の角度を逆算
          const drop = bodyY + bob + FEMUR * Math.sin(elev);
          const tib = Math.acos(Math.max(-1, Math.min(1, drop / TIBIA)));
          return (
            <group key={`${i}${side}`} position={[side * 0.05, 0, LEG_Z[i]]} rotation={[0, side * yaw, 0]}>
              <group rotation={[0, 0, side * (Math.PI / 2 + elev)]}>
                <mesh geometry={G.seg} material={legM} scale={[0.016, FEMUR, 0.016]} castShadow />
                <group position={[0, -FEMUR, 0]} rotation={[0, 0, side * tib - side * (Math.PI / 2 + elev)]}>
                  <mesh geometry={G.seg} material={legM} scale={[0.012, TIBIA, 0.012]} castShadow />
                </group>
              </group>
            </group>
          );
        })}
      </group>
    </group>
  );
};

/** 遠景用の簡易なアリ（インスタンス描画で数千匹） */
export const insectFarParts = [
  {p: [0, 0.2, -0.27], s: [0.15, 0.14, 0.22]},
  {p: [0, 0.21, 0.1], s: [0.08, 0.07, 0.15]},
  {p: [0, 0.23, 0.31], s: [0.1, 0.09, 0.1]},
  {p: [0, 0.08, 0.05], s: [0.36, 0.02, 0.22]}, // 脚の広がり（平たい板で代用）
] as const;
