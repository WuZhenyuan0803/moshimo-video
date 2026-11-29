/** 地球ステージ：実際の海岸線＋雲＋大気＋星空＋影響範囲（ホットスポット） */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {latLonToVec, EARTH_R} from '../camera/shots';
import {mulberry32, sample} from '../engine/math';
import type {EarthDef} from '../engine/types';
import {cloudTexture, earthTexture, landMaskTexture} from './textures';

const atmoVert = `varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
const atmoFrag = `varying vec3 vN; varying vec3 vV; uniform vec3 color; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5); gl_FragColor = vec4(color, f*0.9); }`;

/** 地表に貼り付く円形の影響範囲 */
const Hotspot: React.FC<{lat: number; lon: number; radiusDeg: number; color: string; t: number}> = ({lat, lon, radiusDeg, color, t}) => {
  const p = latLonToVec(lat, lon, EARTH_R);
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...p).normalize()), [p[0], p[1], p[2]]);
  if (radiusDeg <= 0.01) return null;
  const capH = 1 - Math.cos((Math.min(radiusDeg, 179) * Math.PI) / 180);
  const pulse = 0.75 + 0.25 * Math.sin(t * 6);
  return (
    <group quaternion={q}>
      {/* 球冠（影響範囲） */}
      <mesh>
        <sphereGeometry args={[EARTH_R * 1.004, 96, 48, 0, Math.PI * 2, 0, Math.acos(1 - capH)]} />
        <meshBasicMaterial color={color} transparent opacity={0.38 * pulse} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* 縁の光る輪 */}
      <mesh position={[0, EARTH_R * 1.005 * Math.cos((radiusDeg * Math.PI) / 180), 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[EARTH_R * Math.sin((Math.min(radiusDeg, 179) * Math.PI) / 180) * 0.985, EARTH_R * Math.sin((Math.min(radiusDeg, 179) * Math.PI) / 180) * 1.01, 128]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* 発生地点の光柱 */}
      <mesh position={[0, EARTH_R * 1.06, 0]}>
        <cylinderGeometry args={[0.25, 0.6, EARTH_R * 0.12, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** 陸地だけを色で覆う（雲の下） */
const LandCover: React.FC<{color: string; amount: number}> = ({color, amount}) => {
  const map = useMemo(() => landMaskTexture(), []);
  return (
    <mesh>
      <sphereGeometry args={[EARTH_R * 1.004, 128, 64]} />
      <meshStandardMaterial map={map} color={color} transparent opacity={Math.min(1, amount)} alphaTest={0.01} roughness={0.6} depthWrite={false} />
    </mesh>
  );
};

export const EarthStage: React.FC<{t: number; def?: EarthDef}> = ({t, def}) => {
  const earthMap = useMemo(() => earthTexture(), []);
  const clouds = useMemo(() => cloudTexture(), []);
  const atmo = useMemo(() => new THREE.ShaderMaterial({uniforms: {color: {value: new THREE.Color('#6fb6ff')}}, vertexShader: atmoVert, fragmentShader: atmoFrag, transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending}), []);
  const stars = useMemo(() => {
    const r = mulberry32(77);
    const arr = new Float32Array(4000 * 3);
    for (let i = 0; i < 4000; i++) {
      const u = r() * 2 - 1;
      const th = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const R = 3000;
      arr.set([R * s * Math.cos(th), R * u, R * s * Math.sin(th)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);
  // 地球が影響の中心へ向かって縮む（中心点は固定して縮小）
  const col = def ? sample(def.collapse, t, 0) : 0;
  const k = 1 - Math.min(0.999, col);
  const F = def ? latLonToVec(def.lat, def.lon, EARTH_R) : ([0, 0, 0] as const);
  return (
    <group>
      <points geometry={stars}>
        <pointsMaterial color="#ffffff" size={2.2} sizeAttenuation={false} fog={false} />
      </points>
      <ambientLight intensity={0.25} />
      {/* 太陽は常に注目地点の昼側から（夜側で真っ暗にならないように） */}
      <directionalLight position={latLonToVec((def?.lat ?? 35) + 15, (def?.lon ?? 139) - 35, 500)} intensity={2.8} color="#fff8ee" />
      <group position={[F[0] * (1 - k), F[1] * (1 - k), F[2] * (1 - k)]} scale={k}>
      <mesh>
        <sphereGeometry args={[EARTH_R, 128, 64]} />
        <meshStandardMaterial map={earthMap} roughness={0.85} metalness={0} />
      </mesh>
      <mesh rotation={[0, t * 0.01, 0]}>
        <sphereGeometry args={[EARTH_R * 1.012, 96, 48]} />
        <meshLambertMaterial map={clouds} transparent opacity={0.8} depthWrite={false} />
      </mesh>
      <mesh material={atmo}>
        <sphereGeometry args={[EARTH_R * 1.12, 64, 32]} />
      </mesh>
      {def?.landCover && sample(def.landCover.amount, t) > 0.005 ? <LandCover color={def.landCover.color} amount={sample(def.landCover.amount, t)} /> : null}
      {def ? <Hotspot lat={def.lat} lon={def.lon} radiusDeg={sample(def.spread, t)} color={def.color ?? '#ffb020'} t={t} /> : null}
      </group>
      {col > 0.02 ? (
        <group position={F as unknown as [number, number, number]}>
          <mesh>
            <sphereGeometry args={[EARTH_R * 0.012 * (0.4 + col), 24, 16]} />
            <meshBasicMaterial color="#fff6dd" toneMapped={false} />
          </mesh>
          <mesh>
            <sphereGeometry args={[EARTH_R * 0.04 * (0.4 + col), 24, 16]} />
            <meshBasicMaterial color="#9fc8ff" transparent opacity={0.25 * col} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
};
