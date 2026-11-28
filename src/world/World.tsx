/**
 * 地上ステージ：交差点周辺の詳細な街（layout）＋遠景の都市＋車＋空と光。
 */
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {clamp, lerp, mulberry32} from '../engine/math';
import {carPos, type Sim} from '../engine/simulation';
import {deformAt, type FieldState} from '../engine/field';
import {hash1} from '../engine/math';
import {PrimRenderer, RENDER_ORDER} from './PrimRenderer';
import {cityGroundTexture, facadeTexture} from './textures';
import {EXTENT} from './layout';

// ---- 空の色（0=昼 1=夕方 2=夜） ----
const SKY = [
  {top: '#4f8fd6', hor: '#cfe4f5', sun: '#fff6e0', sunI: 2.6, hemi: 1.7, fog: '#c4d8e8'},
  {top: '#2f3f75', hor: '#f29e5c', sun: '#ffb070', sunI: 1.7, hemi: 1.1, fog: '#d79a78'},
  {top: '#03060f', hor: '#16203a', sun: '#8fa8ff', sunI: 0.4, hemi: 0.55, fog: '#141b30'},
];
const mixC = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k);
export const skyAt = (v: number) => {
  const i = Math.min(1, Math.floor(clamp(v, 0, 1.999)));
  const k = clamp(v - i);
  const A = SKY[i];
  const B = SKY[i + 1];
  return {top: mixC(A.top, B.top, k), hor: mixC(A.hor, B.hor, k), sun: mixC(A.sun, B.sun, k), sunI: lerp(A.sunI, B.sunI, k), hemi: lerp(A.hemi, B.hemi, k), fog: mixC(A.fog, B.fog, k)};
};

const skyVert = `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const skyFrag = `uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.7)),1.0); }`;

export const Sky: React.FC<{sky: number; camPos: [number, number, number]}> = ({sky, camPos}) => {
  const s = skyAt(sky);
  const mat = useMemo(() => new THREE.ShaderMaterial({uniforms: {top: {value: new THREE.Color()}, hor: {value: new THREE.Color()}}, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false}), []);
  mat.uniforms.top.value.copy(s.top);
  mat.uniforms.hor.value.copy(s.hor);
  return (
    <mesh position={camPos} material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[9000, 24, 12]} />
    </mesh>
  );
};

export const Lights: React.FC<{sky: number; focus: [number, number, number]; camHeight: number}> = ({sky, focus, camHeight}) => {
  const s = skyAt(sky);
  const light = useRef<THREE.DirectionalLight>(null);
  const {scene} = useThree();
  // 影のカメラは見ている場所に追従（高度が上がれば範囲を広げる）
  const span = clamp(camHeight * 1.5, 40, 600);
  useLayoutEffect(() => {
    const l = light.current;
    if (!l) return;
    l.target.position.set(focus[0], 0, focus[2]);
    l.target.updateMatrixWorld();
    const cam = l.shadow.camera as THREE.OrthographicCamera;
    cam.left = -span;
    cam.right = span;
    cam.top = span;
    cam.bottom = -span;
    cam.near = 1;
    cam.far = span * 6;
    cam.updateProjectionMatrix();
    if (!l.target.parent) scene.add(l.target);
  });
  const sunDir = new THREE.Vector3(0.55, lerp(1, 0.35, clamp(sky)), 0.35).normalize();
  return (
    <>
      <ambientLight intensity={0.25 + s.hemi * 0.15} />
      {/* args を毎フレーム変えるとライトが作り直されて重くなるので、色は props で渡す */}
      <hemisphereLight color={s.top.clone().lerp(new THREE.Color('#ffffff'), 0.5)} groundColor="#8a8070" intensity={s.hemi} />
      <directionalLight
        ref={light}
        color={s.sun}
        intensity={s.sunI}
        position={[focus[0] + sunDir.x * span * 2, sunDir.y * span * 2, focus[2] + sunDir.z * span * 2]}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
    </>
  );
};

/** 遠景の都市（空撮で地平線まで街が続く） */
const FarCity: React.FC<{field: FieldState | null}> = ({field}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => {
    const r = mulberry32(21);
    const out: {x: number; z: number; w: number; d: number; h: number}[] = [];
    const cell = 32;
    for (let gx = -60; gx <= 60; gx++) {
      for (let gz = -60; gz <= 60; gz++) {
        const cx = gx * cell;
        const cz = gz * cell;
        if (Math.abs(cx) < EXTENT + 10 && Math.abs(cz) < EXTENT + 10) continue;
        const dist = Math.hypot(cx, cz);
        if (dist > 1900) continue;
        if (r() < 0.12) continue; // 公園・空き地
        // 中心ほど高層。ところどころに超高層
        const base = 10 + 60 * Math.exp(-dist / 500) + r() * 25;
        const h = r() < 0.03 ? base * 3.2 : base * (0.5 + r());
        const n = r() < 0.5 ? 1 : 2;
        for (let i = 0; i < n; i++) {
          const w = n === 1 ? cell * (0.55 + r() * 0.25) : cell * 0.35;
          out.push({x: cx + (n === 1 ? 0 : (i - 0.5) * cell * 0.45), z: cz + (r() - 0.5) * 4, w, d: cell * (0.5 + r() * 0.25), h: h * (0.7 + r() * 0.5)});
        }
      }
    }
    return out;
  }, []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({map: facadeTexture()}), []);
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const c = new THREE.Color();
    const r = mulberry32(4);
    items.forEach((_, i) => m.setColorAt(i, c.setHSL(0.08 + r() * 0.5, 0.05 + r() * 0.08, 0.6 + r() * 0.3)));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [items]);
  // 場が街全体に広がった時は遠景のビルも潰れる
  const fk = field && field.crush && field.r > EXTENT ? `${field.r.toFixed(0)},${field.g.toFixed(1)}` : 'none';
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const mtx = new THREE.Matrix4();
    items.forEach((b, i) => {
      const th = 40 + hash1(i * 1.37) * 160;
      const s = fk === 'none' ? 1 : deformAt(field, b.x, b.z, th, false).s;
      mtx.makeScale(b.w, b.h * s, b.d);
      mtx.setPosition(b.x, (b.h * s) / 2, b.z);
      m.setMatrixAt(i, mtx);
    });
    m.instanceMatrix.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, fk]);
  const ground = useMemo(() => cityGroundTexture(), []);
  return (
    <>
      <instancedMesh ref={ref} args={[box, mat, items.length]} frustumCulled={false} receiveShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, 0]} receiveShadow renderOrder={RENDER_ORDER.ground}>
        <planeGeometry args={[5000, 5000]} />
        <meshLambertMaterial map={ground} />
      </mesh>
      {/* 海（遠景の端） */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.3, 0]} renderOrder={RENDER_ORDER.ground}>
        <ringGeometry args={[2300, 12000, 64]} />
        <meshLambertMaterial color="#29506e" />
      </mesh>
    </>
  );
};

/** 走行車（動的インスタンス） */
const Cars: React.FC<{sim: Sim; t: number; night: number; field: FieldState | null}> = ({sim, t, night, field}) => {
  const cars = sim.layout.cars;
  const body = useRef<THREE.InstancedMesh>(null);
  const cabin = useRef<THREE.InstancedMesh>(null);
  const wheel = useRef<THREE.InstancedMesh>(null);
  const lamp = useRef<THREE.InstancedMesh>(null);
  const geos = useMemo(() => ({box: new THREE.BoxGeometry(1, 1, 1), wheel: new THREE.CylinderGeometry(0.33, 0.33, 0.25, 10).rotateZ(Math.PI / 2)}), []);
  const mats = useMemo(() => ({paint: new THREE.MeshStandardMaterial({color: '#fff', metalness: 0.4, roughness: 0.35}), glass: new THREE.MeshStandardMaterial({color: '#1c2630', metalness: 0.8, roughness: 0.1}), tire: new THREE.MeshLambertMaterial({color: '#151515'}), lamp: new THREE.MeshBasicMaterial({color: '#fff', toneMapped: false})}), []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const c = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    cars.forEach((car, i) => {
      const p = carPos(sim, i, t);
      const L = car.kind === 'bus' ? 10 : car.kind === 'van' ? 4.8 : 4.4;
      const H = car.kind === 'bus' ? 2.6 : car.kind === 'van' ? 1.6 : 0.8;
      q.setFromAxisAngle(up, p.yaw);
      // 場の中では車も押しつぶされる（耐えられる強さ 8〜18）
      const df = deformAt(field, p.x, p.z, 8 + hash1(i * 3.1) * 10, true);
      const k = df.s;
      const local = (x: number, y: number, z: number) => v.set(x, y * k, z).applyQuaternion(q).add(new THREE.Vector3(p.x, df.dy, p.z));
      m.compose(local(0, 0.35 + H / 2, 0), q, sc.set(1.8, H * k, L));
      body.current!.setMatrixAt(i, m);
      body.current!.setColorAt(i, c.set(car.color));
      const cabH = car.kind === 'bus' ? 0.6 : 0.65;
      const cabL = car.kind === 'bus' ? L * 0.96 : car.kind === 'van' ? L * 0.7 : L * 0.5;
      m.compose(local(0, 0.35 + H + cabH / 2 - (car.kind === 'bus' ? 0.9 : 0), car.kind === 'sedan' || car.kind === 'taxi' ? -0.2 : 0.1), q, sc.set(1.62, cabH * k, cabL));
      cabin.current!.setMatrixAt(i, m);
      let w = 0;
      for (const fx of [-0.85, 0.85]) {
        for (const fz of [-L * 0.33, L * 0.33]) {
          m.compose(local(fx, 0.33, fz), q, sc.set(1, Math.max(0.4, k), 1));
          wheel.current!.setMatrixAt(i * 4 + w++, m);
        }
      }
      // ヘッドライト(前)とテールランプ(後)
      m.compose(local(0, 0.6, L / 2 + 0.01), q, sc.set(1.5, 0.15, 0.04));
      lamp.current!.setMatrixAt(i * 2, m);
      lamp.current!.setColorAt(i * 2, c.set('#fff6d8'));
      m.compose(local(0, 0.7, -L / 2 - 0.01), q, sc.set(1.5, 0.15, 0.04));
      lamp.current!.setMatrixAt(i * 2 + 1, m);
      lamp.current!.setColorAt(i * 2 + 1, c.set('#ff2a2a'));
    });
    for (const r of [body, cabin, wheel, lamp]) {
      r.current!.instanceMatrix.needsUpdate = true;
      if (r.current!.instanceColor) r.current!.instanceColor.needsUpdate = true;
    }
  });
  mats.lamp.color.setScalar(0.5 + night * 0.5);
  return (
    <>
      <instancedMesh ref={body} args={[geos.box, mats.paint, cars.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={cabin} args={[geos.box, mats.glass, cars.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={wheel} args={[geos.wheel, mats.tire, cars.length * 4]} frustumCulled={false} />
      <instancedMesh ref={lamp} args={[geos.box, mats.lamp, cars.length * 2]} frustumCulled={false} />
    </>
  );
};

/**
 * 円形の陥没。地面の板を描いたあと、穴の開口部だけをステンシルで型抜きし、
 * その中に穴の壁と底を描く（巨大な道路の板を切り抜かずに、穴が開いて見える）。
 */
const Crater: React.FC<{field: FieldState}> = ({field}) => {
  const mats = useMemo(() => {
    const mask = new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: true});
    Object.assign(mask, {stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp});
    const mk = (color: string, side: THREE.Side) => {
      const m = new THREE.MeshLambertMaterial({color, side, depthTest: false, depthWrite: true});
      Object.assign(m, {stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp});
      return m;
    };
    return {mask, wall: mk('#8a6f55', THREE.BackSide), floor: mk('#6e5a46', THREE.FrontSide)};
  }, []);
  const rubble = useMemo(() => {
    const r = mulberry32(99);
    return Array.from({length: 70}, () => {
      const a = r() * Math.PI * 2;
      const d = 0.12 + Math.sqrt(r()) * 0.8;
      return {x: Math.cos(a) * d, z: Math.sin(a) * d, s: 0.6 + r() * 2.2, rx: r() * 0.6, ry: r() * 3, c: ['#9b958a', '#7d776d', '#b1a99b', '#5e5850'][Math.floor(r() * 4)]};
    });
  }, []);
  const R = field.craterR;
  const D = field.craterD;
  if (R < 0.5 || D < 0.02) return null;
  return (
    <group position={[field.cx, 0, field.cz]}>
      <mesh material={mats.mask} position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={RENDER_ORDER.mask}>
        <circleGeometry args={[R, 96]} />
      </mesh>
      <mesh material={mats.wall} position={[0, -D / 2 + 0.16, 0]} renderOrder={RENDER_ORDER.pit}>
        <cylinderGeometry args={[R, R, D + 0.32, 96, 1, true]} />
      </mesh>
      <mesh material={mats.floor} position={[0, -D, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={RENDER_ORDER.pit} receiveShadow>
        <circleGeometry args={[R, 96]} />
      </mesh>
      {/* 底のがれき */}
      {rubble.map((b, i) => (
        <mesh key={i} position={[b.x * R, -D + b.s * 0.4, b.z * R]} rotation={[b.rx, b.ry, 0]} castShadow receiveShadow>
          <boxGeometry args={[b.s, b.s * 0.6, b.s * 1.3]} />
          <meshLambertMaterial color={b.c} />
        </mesh>
      ))}
      {/* 中心（主人公の足元）だけ元の高さで残る柱 */}
      <mesh position={[0, -D / 2 + 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.9, 1.1, D + 0.12, 24]} />
        <meshLambertMaterial color="#8f8a80" />
      </mesh>
      {/* 縁のひび割れ */}
      <mesh position={[0, 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[R, R + 0.6, 96]} />
        <meshLambertMaterial color="#4a3c30" transparent opacity={0.8} />
      </mesh>
    </group>
  );
};

export const GroundWorld: React.FC<{sim: Sim; t: number; night: number; field: FieldState | null}> = ({sim, t, night, field}) => (
  <>
    <PrimRenderer prims={sim.layout.prims} night={night} deform={sim.deform} field={field} />
    <Cars sim={sim} t={t} night={night} field={field} />
    <FarCity field={field} />
    {field ? <Crater field={field} /> : null}
  </>
);
