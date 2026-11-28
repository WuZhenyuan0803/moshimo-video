/**
 * 画面表示（共通部品）：経過時間・数値・スケール段階・字幕・タイトル・先見せ/巻き戻し・オチ。
 * 文字は白の明朝体、重要な数字だけ黄色/オレンジ。
 */
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {clamp, ease, hash1, sample, smoothstep} from '../engine/math';
import type {Segment} from '../engine/timemap';
import type {Shot, ThemeConfig} from '../engine/types';
import {formatClock, formatMetric} from './format';
import {RichText} from './RichText';
import {COLORS, MINCHO, outline, text} from './style';

const SAFE_X = 64;

/** 1行が画面幅に収まる文字サイズ（強調部分は1.18倍として計算） */
export const fitSize = (str: string, max: number, width = 940) => {
  const lines = str.split('\n').map((l) => {
    let n = 0;
    l.replace(/\{\{(.+?)\}\}|\[\[(.+?)\]\]|([^{}\[\]])/g, (_m, a, b, c) => {
      n += a ? a.length * 1.18 : b ? b.length * 1.18 : c ? (/[ -~]/.test(c) ? 0.6 : 1) : 0;
      return '';
    });
    return n;
  });
  return Math.min(max, Math.floor(width / Math.max(1, ...lines) / 1.04));
};

const Clock: React.FC<{theme: ThemeConfig; t: number; rewinding: boolean}> = ({theme, t, rewinding}) => {
  const sim = sample(theme.clock.track, t);
  return (
    <div style={{display: 'flex', alignItems: 'baseline', gap: 18}}>
      <span style={text(36)}>{theme.clock.label ?? '経過時間'}</span>
      <span style={{...text(84, 900), fontVariantNumeric: 'tabular-nums', color: rewinding ? COLORS.orange : COLORS.white}}>{formatClock(theme.clock, sim)}</span>
    </div>
  );
};

const Metrics: React.FC<{theme: ThemeConfig; t: number}> = ({theme, t}) => (
  <div style={{display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10}}>
    {theme.metrics.map((m) => {
      const show = smoothstep(m.showFrom ?? -1, (m.showFrom ?? -1) + 0.4, t) * (m.hideAt !== undefined ? 1 - smoothstep(m.hideAt, m.hideAt + 0.4, t) : 1);
      if (show <= 0.001) return null;
      const v = sample(m.track, t);
      const prev = sample(m.track, t - 0.25);
      const rate = Math.abs(v - prev) / Math.max(1e-6, Math.abs(v) + Math.abs(prev));
      const pop = 1 + clamp(rate * 3, 0, 0.12);
      return (
        <div key={m.id} style={{display: 'flex', alignItems: 'baseline', gap: 14, opacity: show, transform: `translateX(${(1 - show) * -40}px)`}}>
          <span style={text(34)}>{m.label}</span>
          <span style={{...text(66, 900), color: COLORS[m.color ?? 'yellow'], fontVariantNumeric: 'tabular-nums', display: 'inline-block', transform: `scale(${pop})`, transformOrigin: 'left bottom'}}>
            {formatMetric(m, v)}
          </span>
          {m.unit ? <span style={{...text(34), color: COLORS[m.color ?? 'yellow']}}>{m.unit}</span> : null}
        </div>
      );
    })}
  </div>
);

const ScaleMeter: React.FC<{theme: ThemeConfig; t: number}> = ({theme, t}) => {
  const stages = theme.scale ?? [];
  if (stages.length === 0) return null;
  let cur = 0;
  stages.forEach((s, i) => {
    if (t >= s.t) cur = i;
  });
  const sinceChange = t - stages[cur].t;
  const pop = 1 + 0.25 * (1 - smoothstep(0, 0.5, sinceChange));
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap'}}>
      <span style={text(30)}>規模</span>
      {stages.map((s, i) => (
        <React.Fragment key={i}>
          {i > 0 ? <span style={{...text(26), opacity: i <= cur ? 0.9 : 0.35}}>▸</span> : null}
          <span
            style={{
              ...text(i === cur ? 38 : 30, i === cur ? 900 : 600),
              color: i === cur ? COLORS.orange : COLORS.white,
              opacity: i <= cur ? 1 : 0.35,
              display: 'inline-block',
              transform: i === cur ? `scale(${pop})` : undefined,
            }}
          >
            {s.label}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
};

const CaptionView: React.FC<{theme: ThemeConfig; t: number}> = ({theme, t}) => {
  const caps = theme.captions;
  let idx = -1;
  caps.forEach((c, i) => {
    if (t >= c.t) idx = i;
  });
  if (idx < 0) return null;
  const c = caps[idx];
  const end = c.dur !== undefined ? c.t + c.dur : (caps[idx + 1]?.t ?? theme.ending.t);
  if (t > end || t >= theme.ending.t) return null;
  const local = t - c.t;
  const inK = ease('out', clamp(local / 0.35));
  const outK = 1 - smoothstep(end - 0.25, end, t);
  const o = inK * outK;
  return (
    <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 1150, textAlign: 'center', opacity: o, transform: `translateY(${(1 - inK) * 30}px) scale(${0.96 + 0.04 * inK})`}}>
      <div style={{...text(fitSize(c.text, 64), 800), lineHeight: 1.45}}>
        <RichText text={c.text} />
      </div>
      {c.sub ? (
        <div style={{...text(fitSize(c.sub, 38), 600), marginTop: 14, opacity: 0.92}}>
          <RichText text={c.sub} emphasisScale={1.1} />
        </div>
      ) : null}
    </div>
  );
};

const TopShade = () => (
  <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 760, background: 'linear-gradient(to bottom, rgba(0,0,0,0.55), rgba(0,0,0,0.25) 60%, rgba(0,0,0,0))'}} />
);
const BottomShade = () => (
  <div style={{position: 'absolute', left: 0, right: 0, top: 1000, height: 920, background: 'linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.35) 40%, rgba(0,0,0,0.5))'}} />
);

export const HUD: React.FC<{theme: ThemeConfig; t: number; segment: Segment}> = ({theme, t, segment}) => {
  const titleCard = segment === 'main' && t < 2.8;
  const hudIn = segment === 'main' ? smoothstep(2.4, 3.0, t) : 1;
  const ending = segment === 'main' && t >= theme.ending.t;
  const hudOut = ending ? 1 - smoothstep(theme.ending.t, theme.ending.t + 0.6, t) : 1;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <TopShade />
      <BottomShade />
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 120, opacity: hudIn * hudOut}}>
        <div style={{...text(Math.min(40, Math.floor(940 / Math.max(1, theme.title.replace(/\n/g, '').length))), 700), opacity: 0.95, marginBottom: 8, whiteSpace: 'nowrap'}}>{theme.title.replace(/\n/g, '')}</div>
        <Clock theme={theme} t={t} rewinding={segment === 'rewind'} />
        <Metrics theme={theme} t={t} />
        <ScaleMeter theme={theme} t={t} />
      </div>
      {segment === 'main' && !titleCard ? <CaptionView theme={theme} t={t} /> : null}
    </AbsoluteFill>
  );
};

// ---------------- オーバーレイ ----------------

export const TeaserOverlay: React.FC<{theme: ThemeConfig; local: number}> = ({theme, local}) => {
  const k = ease('out', clamp(local / 0.5));
  const blink = Math.floor(local * 2) % 2 === 0 ? 1 : 0.4;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{position: 'absolute', top: 720, left: 0, right: 0, textAlign: 'center'}}>
        <span style={{...text(40, 800), color: COLORS.orange, opacity: blink, border: `3px solid ${COLORS.orange}`, padding: '6px 22px', borderRadius: 8}}>● 結果</span>
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 1380, textAlign: 'center', opacity: k, transform: `scale(${0.9 + 0.1 * k})`}}>
        <div style={{...text(fitSize(theme.teaser.caption, 76), 900), lineHeight: 1.4}}>
          <RichText text={theme.teaser.caption} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const RewindOverlay: React.FC<{progress: number; frame: number}> = ({progress, frame}) => {
  const bands = Array.from({length: 6}, (_, i) => {
    const y = (hash1(frame * 3.1 + i * 17) * 1920) | 0;
    const h = 6 + hash1(frame + i) * 40;
    return <div key={i} style={{position: 'absolute', left: 0, right: 0, top: y, height: h, background: 'rgba(255,255,255,0.18)', transform: `translateX(${(hash1(frame * 7 + i) - 0.5) * 60}px)`}} />;
  });
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: 'repeating-linear-gradient(to bottom, rgba(0,0,0,0.25) 0px, rgba(0,0,0,0.25) 2px, rgba(0,0,0,0) 3px, rgba(0,0,0,0) 6px)'}} />
      {bands}
      <div style={{position: 'absolute', top: 860, left: 0, right: 0, textAlign: 'center'}}>
        <div style={{...text(110, 900), letterSpacing: '0.1em'}}>◀◀</div>
        <div style={{...text(64, 800), marginTop: 10}}>時間を巻き戻す</div>
      </div>
      <AbsoluteFill style={{background: `rgba(255,255,255,${progress > 0.9 ? (progress - 0.9) * 8 : 0})`}} />
    </AbsoluteFill>
  );
};

export const TitleCard: React.FC<{theme: ThemeConfig; t: number}> = ({theme, t}) => {
  const o = 1 - smoothstep(2.3, 2.8, t);
  if (o <= 0) return null;
  const k = ease('out', clamp(t / 0.6));
  return (
    <AbsoluteFill style={{pointerEvents: 'none', background: `rgba(0,0,0,${0.55 * o})`, opacity: o}}>
      <div style={{position: 'absolute', top: 700, left: SAFE_X, right: SAFE_X, textAlign: 'center', transform: `translateY(${(1 - k) * 40}px)`, opacity: k}}>
        <div style={{...text(44, 700), opacity: 0.9}}>シミュレーション</div>
        <div style={{...text(Math.min(72, Math.floor(900 / Math.max(...theme.title.replace(/\{\{|\}\}|\[\[|\]\]/g, '').split('\n').map((l) => l.length)))), 900), marginTop: 24, lineHeight: 1.4}}>
          <RichText text={theme.title} />
        </div>
        {theme.tagline ? <div style={{...text(42, 600), marginTop: 30}}><RichText text={theme.tagline} /></div> : null}
        <div style={{...text(40, 700), marginTop: 60, color: COLORS.yellow, opacity: smoothstep(0.8, 1.2, t)}}>経過時間 0秒 ― 開始</div>
      </div>
    </AbsoluteFill>
  );
};

export const EndingCard: React.FC<{theme: ThemeConfig; t: number}> = ({theme, t}) => {
  const e = theme.ending;
  if (t < e.t) return null;
  const local = t - e.t;
  const k = ease('out', clamp(local / 0.8));
  const k2 = ease('out', clamp((local - 1.2) / 0.8));
  return (
    <AbsoluteFill style={{pointerEvents: 'none', background: `rgba(0,0,0,${0.45 * k})`}}>
      <div style={{position: 'absolute', top: 760, left: SAFE_X, right: SAFE_X, textAlign: 'center'}}>
        <div style={{...text(fitSize(e.text, 84), 900), lineHeight: 1.45, opacity: k, transform: `scale(${1.15 - 0.15 * k})`}}>
          <RichText text={e.text} />
        </div>
        {e.sub ? <div style={{...text(fitSize(e.sub, 46), 700), marginTop: 40, opacity: k2}}><RichText text={e.sub} /></div> : null}
      </div>
    </AbsoluteFill>
  );
};

/** カット切り替え演出 */
export const TransitionOverlay: React.FC<{shot: Shot; local: number}> = ({shot, local}) => {
  const tr = shot.transition ?? 'cut';
  if (tr === 'flash') {
    const o = 1 - smoothstep(0, 0.4, local);
    return o > 0 ? <AbsoluteFill style={{background: `rgba(255,255,255,${o})`}} /> : null;
  }
  if (tr === 'fade') {
    const o = 1 - smoothstep(0, 0.6, local);
    return o > 0 ? <AbsoluteFill style={{background: `rgba(0,0,0,${o})`}} /> : null;
  }
  return null;
};

export const whipFilter = (shot: Shot, local: number) => {
  if (shot.transition !== 'whip') return undefined;
  const k = 1 - smoothstep(0, 0.3, local);
  return k > 0 ? `blur(${k * 14}px)` : undefined;
};

export {MINCHO, outline};

/** 音声クレジット（VOICEVOX の利用規約で表記が必要） */
export const VoiceCredit: React.FC<{text: string}> = ({text: t}) => (
  <div style={{position: 'absolute', left: SAFE_X, bottom: 56, ...text(26, 600), opacity: 0.85}}>{t}</div>
);
