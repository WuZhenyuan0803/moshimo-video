/**
 * 全動画共通のエンディング（チャンネル登録の呼びかけ・約4秒）。
 * 登録者数カウンターが 99,991 → 100,000 へ一気に増え、指が「チャンネル登録」ボタンを押すと「登録済み」になる。
 * 設定は src/config/outro.ts。
 */
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {OUTRO} from '../config/outro';
import {clamp, ease, lerp, smoothstep} from '../engine/math';
import {COLORS, text} from './style';

const BTN = {cx: 540, cy: 1090, w: 620, h: 150};

/** 指さしの手（SVG）。指先が (0,0) */
const Finger: React.FC<{x: number; y: number; press: number; opacity: number}> = ({x, y, press, opacity}) => (
  <svg
    width={260}
    height={420}
    viewBox="-130 -10 260 420"
    style={{position: 'absolute', left: x - 130, top: y - 10, opacity, transform: `scale(${1 - press * 0.08}) rotate(-14deg)`, transformOrigin: '130px 10px', filter: 'drop-shadow(0 18px 24px rgba(0,0,0,0.45))'}}
  >
    <g stroke="#5a3a2a" strokeWidth={7} strokeLinejoin="round" fill="#f6cfae">
      {/* 人差し指 */}
      <rect x={-34} y={0} width={68} height={210} rx={34} />
      {/* 手のひら */}
      <rect x={-60} y={150} width={190} height={190} rx={60} />
      {/* 折り曲げた指 */}
      <rect x={28} y={170} width={62} height={80} rx={30} />
      <rect x={70} y={190} width={58} height={78} rx={28} />
      {/* 親指 */}
      <rect x={-112} y={200} width={70} height={120} rx={35} transform="rotate(-28 -77 260)" />
      {/* 爪 */}
      <rect x={-20} y={14} width={40} height={44} rx={16} fill="#fbe3d0" strokeWidth={4} />
    </g>
    <rect x={-60} y={330} width={190} height={80} rx={20} fill="#2f6fd6" stroke="#1d3f7a" strokeWidth={7} />
  </svg>
);

export const EndCard: React.FC<{local: number; voiceCredit: boolean}> = ({local, voiceCredit}) => {
  const O = OUTRO;
  const fadeIn = smoothstep(0, 0.25, local);
  // ---- カウンター ----
  const kc = ease('out', clamp((local - O.countStart) / (O.countEnd - O.countStart)));
  const value = Math.round(lerp(O.counterFrom, O.counterTo, kc));
  const reached = local >= O.countEnd;
  const pk = clamp((local - O.countEnd) / 0.45);
  const pop = reached ? 1 + 0.28 * Math.sin(Math.PI * pk) : 1;
  // 到達の瞬間の光の粒
  const burst = reached && pk < 1
    ? Array.from({length: 16}, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        const d = 120 + ease('out', pk) * 260;
        return <div key={i} style={{position: 'absolute', left: 540 + Math.cos(a) * d - 9, top: 760 + Math.sin(a) * d * 0.6 - 9, width: 18, height: 18, borderRadius: 9, background: i % 2 ? COLORS.yellow : COLORS.orange, opacity: 1 - pk}} />;
      })
    : null;
  // ---- 指とボタン ----
  const fin = ease('out', clamp((local - O.fingerIn) / (O.tap - 0.15 - O.fingerIn)));
  const fout = ease('in', clamp((local - O.fingerOut) / 0.5));
  const tipX = BTN.cx + 150;
  const tipY = BTN.cy + 20;
  const fx = lerp(1000, tipX, fin) + fout * 300;
  const fy = lerp(1900, tipY, fin) + fout * 600;
  const press = Math.max(0, 1 - Math.abs(local - O.tap) / 0.12);
  const tapped = local >= O.tap;
  const btnScale = 1 - press * 0.05 + (tapped ? 0.06 * Math.sin(Math.PI * clamp((local - O.tap) / 0.3)) : 0);
  const ripple = clamp((local - O.tap) / 0.5);
  return (
    <AbsoluteFill style={{opacity: fadeIn, pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 45%, rgba(20,24,40,0.82), rgba(0,0,0,0.92))'}} />
      <div style={{position: 'absolute', top: 560, left: 0, right: 0, textAlign: 'center', ...text(48, 700)}}>{O.counterLabel}</div>
      {burst}
      <div
        style={{
          position: 'absolute',
          top: 640,
          left: 0,
          right: 0,
          textAlign: 'center',
          ...text(190, 900),
          color: reached ? COLORS.yellow : COLORS.white,
          fontVariantNumeric: 'tabular-nums',
          letterSpacing: '0.02em',
          transform: `scale(${pop})`,
        }}
      >
        {value.toLocaleString('ja-JP')}
      </div>
      {/* ボタン */}
      <div
        style={{
          position: 'absolute',
          left: BTN.cx - BTN.w / 2,
          top: BTN.cy - BTN.h / 2,
          width: BTN.w,
          height: BTN.h,
          borderRadius: BTN.h / 2,
          background: tapped ? '#5f5f5f' : '#e3241b',
          boxShadow: tapped ? '0 8px 0 #3a3a3a' : '0 8px 0 #9e1510',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `scale(${btnScale})`,
          overflow: 'hidden',
        }}
      >
        <span style={{...text(64, 800), textShadow: '0 3px 6px rgba(0,0,0,0.35)'}}>{tapped ? O.buttonDoneLabel : O.buttonLabel}</span>
        {tapped && ripple < 1 ? (
          <div style={{position: 'absolute', left: tipX - (BTN.cx - BTN.w / 2) - 400 * ripple, top: tipY - (BTN.cy - BTN.h / 2) - 400 * ripple, width: 800 * ripple, height: 800 * ripple, borderRadius: '50%', background: `rgba(255,255,255,${0.45 * (1 - ripple)})`}} />
        ) : null}
      </div>
      <Finger x={fx} y={fy} press={press} opacity={clamp(fin * 3) * (1 - fout)} />
      {voiceCredit ? <div style={{position: 'absolute', left: 64, bottom: 56, ...text(26, 600), opacity: 0.85}}>{O.voiceCredit}</div> : null}
    </AbsoluteFill>
  );
};
