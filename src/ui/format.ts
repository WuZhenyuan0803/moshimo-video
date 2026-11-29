import type {ClockDef, MetricDef} from '../engine/types';

const pad = (n: number, l = 2) => String(Math.floor(n)).padStart(l, '0');

export const formatJa = (v: number, decimals = 0) => {
  const a = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  const fix = (x: number, d: number) => x.toLocaleString('ja-JP', {minimumFractionDigits: d, maximumFractionDigits: d});
  if (a >= 1e16) return sign + fix(a / 1e16, a >= 1e17 ? 0 : 1) + '京';
  if (a >= 1e12) return sign + fix(a / 1e12, a >= 1e14 ? 0 : 1) + '兆';
  if (a >= 1e8) return sign + fix(a / 1e8, a >= 1e10 ? 0 : 1) + '億';
  if (a >= 1e4) return sign + fix(a / 1e4, a >= 1e6 ? 0 : 1) + '万';
  return sign + fix(a, decimals);
};

export const formatMetric = (m: MetricDef, v: number) => {
  if (typeof m.format === 'function') return m.format(v);
  if (m.format === 'comma') return v.toLocaleString('ja-JP', {minimumFractionDigits: m.decimals ?? 0, maximumFractionDigits: m.decimals ?? 0});
  return formatJa(v, m.decimals ?? 0);
};

export const formatClock = (c: ClockDef, s: number) => {
  s = Math.max(0, s);
  const f = c.format ?? 'auto';
  if (typeof f === 'function') return f(s);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const mi = Math.floor((s % 3600) / 60);
  const se = s % 60;
  const y = s / (365.25 * 86400);
  if (f === 'ms') return `${pad(mi + h * 60)}:${pad(se)}`;
  if (f === 'hms') return `${pad(h + d * 24)}:${pad(mi)}:${pad(se)}`;
  if (f === 'dh') return `${d}日 ${pad(h)}時間`;
  if (f === 'years') return y >= 1 ? `${Math.floor(y).toLocaleString()}年` : `${Math.floor(s / 86400)}日`;
  // auto
  if (s < 3600) return `${pad(mi)}分${pad(se)}秒`;
  if (s < 86400) return `${h}時間${pad(mi)}分`;
  if (s < 86400 * 365) return `${d}日${pad(h)}時間`;
  if (y < 1000) return `${Math.floor(y)}年${Math.floor((y % 1) * 12)}ヶ月`;
  return `${Math.floor(y).toLocaleString()}年`;
};
