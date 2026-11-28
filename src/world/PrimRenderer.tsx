/**
 * Prim のリストを素材ごとに InstancedMesh へまとめて描画する。
 * 数千個の小物でも描画呼び出しは数回で済む（ソフトウェアGLでも軽い）。
 */
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {deformAt, type FieldState} from '../engine/field';
import {isGroundSlab, type DeformInfo} from './deform';
import type {MatKey, Prim, PrimKind} from './layout';

/** 描画順：地面 → 陥没の型抜き → 陥没の中 → その他すべて(0) */
export const RENDER_ORDER = {ground: -3, mask: -2, pit: -1};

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

interface Item {
  p: Prim;
  th: number;
  sink: boolean;
}

/**
 * 1つの素材・形のまとまり。場（FieldState）があれば毎フレーム押しつぶし・陥没を反映する。
 */
const Group: React.FC<{items: Item[]; kind: PrimKind; material: THREE.Material; shadows: boolean; field: FieldState | null; renderOrder: number}> = ({items, kind, material, shadows, field, renderOrder}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => ({m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color()}), []);
  // 色は一度だけ
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((it, i) => mesh.setColorAt(i, tmp.c.set(it.p.c)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items, tmp]);
  const key = field ? `${field.cx.toFixed(2)},${field.cz.toFixed(2)},${field.r.toFixed(2)},${field.g.toFixed(3)},${field.craterR.toFixed(2)},${field.craterD.toFixed(3)}` : 'none';
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const {m, q, e, v, s} = tmp;
    items.forEach((it, i) => {
      const p = it.p;
      e.set(p.rx ?? 0, p.r ?? 0, 0);
      q.setFromEuler(e);
      const d = deformAt(field, p.p[0], p.p[2], it.th, it.sink);
      // 地面に向かって潰れる（底面の高さはそのまま）
      v.set(p.p[0], p.p[1] * d.s + d.dy, p.p[2]);
      s.set(p.s[0], p.s[1] * d.s, p.s[2]);
      m.compose(v, q, s);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [items, key, tmp]);
  return <instancedMesh ref={ref} args={[GEO[kind], material, items.length]} castShadow={shadows} receiveShadow frustumCulled={false} renderOrder={renderOrder} />;
};

export const PrimRenderer: React.FC<{prims: Prim[]; night: number; deform: DeformInfo; field: FieldState | null}> = ({prims, night, deform, field}) => {
  const mats = useMaterials(night);
  const groups = useMemo(() => {
    const g = new Map<string, Item[]>();
    prims.forEach((p, i) => {
      // 地面の板は先に描く（陥没の穴をその上から描くため）
      const layer = isGroundSlab(p) ? 'ground' : 'obj';
      const k = `${p.kind}|${p.mat}|${layer}`;
      if (!g.has(k)) g.set(k, []);
      g.get(k)!.push({p, th: deform.th[i], sink: deform.sink[i] === 1});
    });
    return [...g.entries()];
  }, [prims, deform]);
  return (
    <>
      {groups.map(([k, list]) => {
        const [kind, mk, layer] = k.split('|') as [PrimKind, MatKey, string];
        const shadows = (mk === 'std' || mk === 'metal' || mk === 'foliage') && layer === 'obj';
        return <Group key={k} items={list} kind={kind} material={mats[mk]} shadows={shadows} field={field} renderOrder={layer === 'ground' ? RENDER_ORDER.ground : 0} />;
      })}
    </>
  );
};
