/** UIの見た目の共通設定。色・書体を変えるならここだけ直す。 */
import type {CSSProperties} from 'react';
import type {HighlightColor} from '../engine/types';

export const MINCHO = '"Noto Serif JP", "Noto Serif CJK JP", "Hiragino Mincho ProN", "Yu Mincho", "YuMincho", "BIZ UDPMincho", serif';

export const COLORS: Record<HighlightColor, string> = {
  white: '#ffffff',
  yellow: '#ffe23d',
  orange: '#ff9a1f',
};

/** 背景が明るくても読める縁取り（黒の多重シャドウ） */
export const outline = (px = 4, alpha = 0.85): CSSProperties => {
  const s: string[] = [];
  for (let a = 0; a < 16; a++) {
    const r = (a / 16) * Math.PI * 2;
    s.push(`${(Math.cos(r) * px).toFixed(1)}px ${(Math.sin(r) * px).toFixed(1)}px 0 rgba(0,0,0,${alpha})`);
  }
  s.push(`0 0 ${px * 4}px rgba(0,0,0,0.6)`);
  return {textShadow: s.join(',')};
};

export const text = (size: number, weight = 700): CSSProperties => ({
  fontFamily: MINCHO,
  fontWeight: weight,
  fontSize: size,
  color: COLORS.white,
  lineHeight: 1.35,
  letterSpacing: '0.04em',
  ...outline(Math.max(2, size / 14)),
});
