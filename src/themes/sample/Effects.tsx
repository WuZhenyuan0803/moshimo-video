/** サンプルテーマ固有の3D：交差点に出現する巨大スピーカーと音波 */
import React from 'react';
import {clamp, ease, sample} from '../../engine/math';
import type {EffectsProps} from '../../engine/types';

export const SpeakerEffects: React.FC<EffectsProps> = ({t, stage, metrics, source}) => {
  if (stage !== 'ground') return null;
  const rise = ease('out', clamp((t - 6) / 2));
  const db = metrics.db ?? 0;
  const thump = Math.max(0, Math.sin(t * 18)) * clamp((db - 70) / 60) * 0.12;
  const y = -6.5 + rise * 6.5;
  const rings = [];
  if (db > 75) {
    for (let i = 0; i < 6; i++) {
      const ph = (t * 1.6 + i / 6) % 1;
      const r = 3 + ph * (20 + db * 0.6);
      rings.push(
        <mesh key={i} position={[source[0], 3, source[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r, 0.08 + ph * 0.25, 6, 64]} />
          <meshBasicMaterial color="#ffe23d" transparent opacity={(1 - ph) * 0.35 * clamp((db - 75) / 30)} depthWrite={false} toneMapped={false} />
        </mesh>,
      );
    }
  }
  return (
    <group>
      <group position={[source[0], y, source[2]]} scale={[1 + thump, 1 + thump * 0.5, 1 + thump]}>
        {/* 本体 */}
        <mesh position={[0, 3.2, 0]} castShadow>
          <boxGeometry args={[4.2, 6.4, 4.2]} />
          <meshStandardMaterial color="#1b1b1e" roughness={0.6} />
        </mesh>
        {/* 4面のスピーカーコーン */}
        {[0, 1, 2, 3].map((k) => (
          <group key={k} rotation={[0, (k * Math.PI) / 2, 0]}>
            <mesh position={[0, 4.2, 2.12]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[1.5, 1.1, 0.25 + thump * 3, 24]} />
              <meshStandardMaterial color="#2c2c30" roughness={0.9} />
            </mesh>
            <mesh position={[0, 4.2, 2.3 + thump * 1.5]}>
              <sphereGeometry args={[0.45, 16, 12]} />
              <meshStandardMaterial color="#77777d" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[0, 1.6, 2.12]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.7, 0.5, 0.2, 20]} />
              <meshStandardMaterial color="#2c2c30" />
            </mesh>
            <mesh position={[1.6, 0.5, 2.13]}>
              <boxGeometry args={[0.5, 0.18, 0.02]} />
              <meshBasicMaterial color={db > 120 ? '#ff3030' : '#30ff80'} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
      {/* せり上がった地面の割れ目 */}
      <mesh position={[source[0], 0.02, source[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.9, 3.4 + sample([[6, 0], [8, 0.8]], t), 32]} />
        <meshBasicMaterial color="#1a1a1a" />
      </mesh>
      {rings}
      {/* 影響範囲の円（空撮で見える大きさ） */}
      {(metrics.range ?? 0) > 0.05 ? (
        <mesh position={[source[0], 1.5, source[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.min(1900, metrics.range * 1000) * 0.97, Math.min(1900, metrics.range * 1000), 96]} />
          <meshBasicMaterial color="#ff9a1f" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
};
