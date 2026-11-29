/** アリのテーマ固有の3D：巨大アリの群れ・遠景のアリ・パンくず・ドーナツ */
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {Insect, insectFarParts} from '../../characters/Insect';
import {mulberry32, noise1, sample, smoothstep} from '../../engine/math';
import {swarmAt} from '../../engine/swarm';
import type {EffectsProps} from '../../engine/types';
import {EXTENT} from '../../world/layout';
import {antsChoreo, CRUMB, LINE_OFFSETS, lenAt, WEAK} from './choreo';

/** ドーナツ（主人公が持つ小物）。原点が持ち手 */
export const Donut: React.FC = () => (
  <group rotation={[Math.PI / 2.4, 0, 0]} position={[0, 0, 0.02]}>
    <mesh castShadow>
      <torusGeometry args={[0.045, 0.024, 12, 24]} />
      <meshStandardMaterial color="#c98a4b" roughness={0.7} />
    </mesh>
    <mesh position={[0, 0, 0.008]}>
      <torusGeometry args={[0.045, 0.02, 10, 24, Math.PI * 1.6]} />
      <meshStandardMaterial color="#f29bbd" roughness={0.4} />
    </mesh>
  </group>
);

/** 遠景（街全体）のアリ：インスタンスで数千匹 */
const FarAnts: React.FC<{visible: number; weak: number; t: number}> = ({visible, weak, t}) => {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const items = useMemo(() => {
    const r = mulberry32(77);
    const out: {x: number; z: number; yaw: number}[] = [];
    // 交差点の外側の通り（近景の群れの外）
    for (let i = 0; i < 260; i++) {
      const along = r() < 0.5;
      const u = (r() < 0.5 ? -1 : 1) * (40 + r() * (EXTENT - 40));
      const v = (r() - 0.5) * 12;
      out.push({x: along ? u : v, z: along ? v : u, yaw: r() * Math.PI * 2});
    }
    // 遠景の街の道（建物の間の通りに沿ってびっしり）
    for (let g = -22; g <= 22; g++) {
      const line = g * 32 + 16;
      for (let u = -650; u <= 650; u += 10) {
        for (const axis of [0, 1]) {
          const x = axis ? line + (r() - 0.5) * 3 : u + (r() - 0.5) * 4;
          const z = axis ? u + (r() - 0.5) * 4 : line + (r() - 0.5) * 3;
          if (Math.abs(x) < EXTENT + 8 && Math.abs(z) < EXTENT + 8) continue;
          if (Math.hypot(x, z) > 650 || r() < 0.25) continue;
          out.push({x, z, yaw: axis ? (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.6 : (r() < 0.5 ? 1 : -1) * Math.PI / 2 + (r() - 0.5) * 0.6});
        }
      }
    }
    return out;
  }, []);
  const geo = useMemo(() => new THREE.SphereGeometry(1, 10, 8), []);
  // 遠景では道路（濃い灰色）に埋もれないよう少し赤茶色に
  const mats = useMemo(() => [new THREE.MeshStandardMaterial({color: '#4a2514', roughness: 0.35}), new THREE.MeshStandardMaterial({color: '#3a1d10', roughness: 0.5})], []);
  const L = 4;
  const key = `${visible.toFixed(2)},${Math.floor(t * 4)}`;
  useLayoutEffect(() => {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    insectFarParts.forEach((part, pi) => {
      const mesh = refs.current[pi];
      if (!mesh) return;
      items.forEach((it, i) => {
        const wig = noise1(t * 0.8 + i, 3) * 0.15 * (1 - weak);
        e.set(0, it.yaw + wig, 0);
        q.setFromEuler(e);
        const s = visible * L;
        v.set(part.p[0] * s, (part.p[1] - weak * 0.1) * s, part.p[2] * s).applyQuaternion(q).add(new THREE.Vector3(it.x, 0, it.z));
        sc.set(part.s[0] * s, part.s[1] * s, part.s[2] * s);
        m4.compose(v, q, sc);
        mesh.setMatrixAt(i, m4);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, items]);
  if (visible <= 0.01) return null;
  return (
    <>
      {insectFarParts.map((_, pi) => (
        <instancedMesh key={pi} ref={(el) => (refs.current[pi] = el)} args={[geo, mats[pi === 3 ? 1 : 0], items.length]} castShadow frustumCulled={false} />
      ))}
    </>
  );
};

export const AntsEffects: React.FC<EffectsProps> = ({t, stage}) => {
  const ch = useMemo(() => antsChoreo(), []);
  if (stage !== 'ground') return null;
  const L = lenAt(t);
  const weak = sample(WEAK, t, 0);
  const states = swarmAt(ch.swarm, t, L > 0.6 ? L * 0.3 : 0, ch.obstacles);
  const nLine = LINE_OFFSETS.length;
  return (
    <group>
      {/* パンくず */}
      {t < 60
        ? [0, 1, 2, 3, 4, 5, 6].map((k) => (
            <mesh key={k} position={[CRUMB.x + (k % 3) * 0.005 - 0.004 + Math.sin(k * 7) * 0.002, 0.1215, CRUMB.z + Math.floor(k / 3) * 0.006 - 0.005]} scale={[0.0016 + (k % 3) * 0.0004, 0.0011, 0.0013]} rotation={[0, k, 0.3]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color="#c98a4b" roughness={0.8} />
            </mesh>
          ))
        : null}
      {states.map((s, i) => {
        let x = s.x;
        let z = s.z;
        let yaw = s.yaw;
        let dist = s.dist;
        let speed = s.speed;
        // 足元の6匹：小さい間は行列、成長中はパンくずから押し広がるように
        if (i < nLine && t < 46) {
          const [ox, oz] = LINE_OFFSETS[i];
          if (t < 15.5) {
            // 5mm の行列：パンくずへ向かって歩く
            const prog = ((t * 0.006 + i * 0.011) % 0.07) - 0.07;
            x = CRUMB.x + prog;
            z = CRUMB.z + 0.004 * Math.sin(i * 2.1) + (i % 2 ? 0.003 : -0.003);
            yaw = Math.PI / 2;
            dist = t * 0.006;
            speed = 0.006;
          } else {
            const k = L / 4;
            x = CRUMB.x + ox * k;
            z = CRUMB.z + oz * k;
            yaw = Math.atan2(ox, oz) + Math.sin(i) * 0.6;
            dist = 0;
            speed = 0;
          }
        }
        // 通りの奥の群れは、大きくなりきるまで画面の外で待機
        if (i >= nLine && t < 27) return null;
        const w = weak * (0.85 + 0.15 * Math.sin(i * 1.7));
        return <Insect key={i} s={{x, z, yaw, length: L, dist, speed, weakness: w, seed: s.seed}} time={t} spiracles={i === 1} />;
      })}
      <FarAnts visible={smoothstep(30, 34, t)} weak={weak} t={t} />
    </group>
  );
};
