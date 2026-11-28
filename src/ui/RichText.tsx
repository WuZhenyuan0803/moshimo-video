/** {{黄色}} と [[オレンジ]] で重要な数字だけ色を変えるテキスト */
import React from 'react';
import {COLORS} from './style';

export const RichText: React.FC<{text: string; emphasisScale?: number}> = ({text, emphasisScale = 1.18}) => {
  const parts: React.ReactNode[] = [];
  const re = /\{\{(.+?)\}\}|\[\[(.+?)\]\]|\n/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(<span key={i++}>{text.slice(last, m.index)}</span>);
    if (m[0] === '\n') parts.push(<br key={i++} />);
    else
      parts.push(
        <span key={i++} style={{color: m[1] ? COLORS.yellow : COLORS.orange, fontSize: `${emphasisScale}em`, fontWeight: 900}}>
          {m[1] ?? m[2]}
        </span>,
      );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(<span key={i++}>{text.slice(last)}</span>);
  return <>{parts}</>;
};
