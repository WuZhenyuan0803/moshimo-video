/**
 * Prim のリストを素材ごとに InstancedMesh へまとめて描画する。
 * 数千個の小物でも描画呼び出しは数回で済む（ソフトウェアGLでも軽い）。
 */
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import type {MatKey, Prim, PrimKind} from './layout';

const GEO: Record<PrimKind, THREE.BufferGeometry> = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  sphere: new THREE.SphereGeometry(0.5, 10, 8),
  cone: new THREE.ConeGeometry(0.5, 1, 10),
};

export const useMaterials = (night: number) => {
  const mats = useMemo(
    () => ({
      std: new THREE.MeshLambertMaterial({color: '#ffffff'}),
      foliage: new THREE.MeshLambertMaterial({color: '#ffffff'}),
      metal: new THREE.MeshStandardMaterial({color: '#ffffff', metalness: 0.5, roughness: 0.45}),
      glow: new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}),
      window: new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}),
      glass: new THREE.MeshStandardMaterial({color: '#ffffff', metalness: 0.6, roughness: 0.15}),
    }),
    [],
  );
  // 昼は窓明かりを控えめに、夜は明るく
  const k = 0.35 + 0.75 * Math.min(1, night);
  mats.window.color.setScalar(k);
  mats.glow.color.setScalar(0.6 + 0.6 * Math.min(1, night));
  return mats as Record<MatKey, THREE.Material>;
};

const Group: React.FC<{prims: Prim[]; kind: PrimKind; material: THREE.Material; shadows: boolean}> = ({prims, kind, material, shadows}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    prims.forEach((p, i) => {
      e.set(p.rx ?? 0, p.r ?? 0, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(...p.p), q, new THREE.Vector3(...p.s));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(p.c));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [prims]);
  return <instancedMesh ref={ref} args={[GEO[kind], material, prims.length]} castShadow={shadows} receiveShadow frustumCulled={false} />;
};

export const PrimRenderer: React.FC<{prims: Prim[]; night: number}> = ({prims, night}) => {
  const mats = useMaterials(night);
  const groups = useMemo(() => {
    const g = new Map<string, Prim[]>();
    for (const p of prims) {
      const k = `${p.kind}|${p.mat}`;
      if (!g.has(k)) g.set(k, []);
      g.get(k)!.push(p);
    }
    return [...g.entries()];
  }, [prims]);
  return (
    <>
      {groups.map(([k, list]) => {
        const [kind, mk] = k.split('|') as [PrimKind, MatKey];
        const shadows = mk === 'std' || mk === 'metal' || mk === 'foliage';
        return <Group key={k} prims={list} kind={kind} material={mats[mk]} shadows={shadows} />;
      })}
    </>
  );
};
