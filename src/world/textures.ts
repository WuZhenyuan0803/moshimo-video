/** キャンバスで生成するテクスチャ（外部画像なし・決定論的） */
import * as THREE from 'three';
import {geoEquirectangular, geoPath} from 'd3-geo';
import {feature} from 'topojson-client';
import land50 from 'world-atlas/land-50m.json';
import {mulberry32} from '../engine/math';

const cache = new Map<string, THREE.Texture>();
const memo = (key: string, make: () => THREE.Texture) => {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
};

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
};

/** 遠景ビル用：窓の格子 */
export const facadeTexture = () =>
  memo('facade', () => {
    const [c, g] = canvas(256, 512);
    const r = mulberry32(3);
    g.fillStyle = '#8a8f96';
    g.fillRect(0, 0, 256, 512);
    for (let y = 8; y < 512; y += 24) {
      for (let x = 8; x < 256; x += 22) {
        const lit = r() < 0.45;
        g.fillStyle = lit ? `rgba(255,${220 + r() * 30},${150 + r() * 60},1)` : '#2b333d';
        g.fillRect(x, y, 14, 14);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

/** 遠景の地面：道路の格子 */
export const cityGroundTexture = () =>
  memo('ground', () => {
    const [c, g] = canvas(1024, 1024);
    g.fillStyle = '#56585a';
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = '#2f3134';
    for (let i = 0; i < 1024; i += 64) {
      g.fillRect(i, 0, 10, 1024);
      g.fillRect(0, i, 1024, 10);
    }
    g.fillStyle = '#4c6b45';
    const r = mulberry32(5);
    for (let i = 0; i < 40; i++) g.fillRect(Math.floor(r() * 16) * 64 + 14, Math.floor(r() * 16) * 64 + 14, 46, 46);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(40, 40);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

/** 地球（実際の海岸線：world-atlas） */
export const earthTexture = () =>
  memo('earth', () => {
    const W = 4096;
    const H = 2048;
    const [c, g] = canvas(W, H);
    const ocean = g.createLinearGradient(0, 0, 0, H);
    ocean.addColorStop(0, '#0b2a4a');
    ocean.addColorStop(0.5, '#104a7c');
    ocean.addColorStop(1, '#0b2a4a');
    g.fillStyle = ocean;
    g.fillRect(0, 0, W, H);
    const proj = geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]);
    const path = geoPath(proj, g);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const land = feature(land50 as any, (land50 as any).objects.land);
    g.beginPath();
    path(land as never);
    const lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, '#e8eef2');
    lg.addColorStop(0.12, '#6f8a5a');
    lg.addColorStop(0.35, '#4d7a3e');
    lg.addColorStop(0.45, '#9c8a5a');
    lg.addColorStop(0.55, '#4f8a3e');
    lg.addColorStop(0.7, '#8a7a50');
    lg.addColorStop(0.88, '#dfe7ec');
    lg.addColorStop(1, '#ffffff');
    g.fillStyle = lg;
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 1.5;
    g.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  });

/** 雲 */
export const cloudTexture = () =>
  memo('cloud', () => {
    const [c, g] = canvas(1024, 512);
    const r = mulberry32(9);
    g.clearRect(0, 0, 1024, 512);
    for (let i = 0; i < 900; i++) {
      const x = r() * 1024;
      const y = 40 + r() * 432;
      const rad = 6 + r() * 26;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, 'rgba(255,255,255,0.35)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.ellipse(x, y, rad * 2, rad, 0, 0, Math.PI * 2);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

/** 陸地だけ白・海は透明のマスク（陸地を何かで覆う表現に使う） */
export const landMaskTexture = () =>
  memo('landmask', () => {
    const W = 2048;
    const H = 1024;
    const [c, g] = canvas(W, H);
    g.clearRect(0, 0, W, H);
    const proj = geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]);
    const path = geoPath(proj, g);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const land = feature(land50 as any, (land50 as any).objects.land);
    g.beginPath();
    path(land as never);
    g.fillStyle = '#ffffff';
    g.fill();
    // ざらざらした質感（群れ・集まりに見えるように）
    const r = mulberry32(13);
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 60000; i++) {
      const v = 120 + Math.floor(r() * 135);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * W, r() * H, 2, 2);
    }
    g.globalCompositeOperation = 'source-over';
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
