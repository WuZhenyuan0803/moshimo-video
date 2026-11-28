#!/usr/bin/env node
/**
 * 効果音・BGMをプログラムで合成して public/audio/ に WAV で書き出す（外部素材不要・著作権フリー）。
 *   npm run audio
 * 市販/フリー素材を使いたい場合は同じファイル名（sfx_<名前>.wav / bgm_<名前>.wav）で置き換えればOK。
 */
import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;
const OUT = path.resolve(process.argv[2] ?? 'public/audio');
fs.mkdirSync(OUT, {recursive: true});

// ---------- 基本部品 ----------
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const noise = () => rnd() * 2 - 1;
const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
const TAU = Math.PI * 2;
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

const lowpass = (x, cutoff) => {
  const y = new Float32Array(x.length);
  let v = 0;
  for (let i = 0; i < x.length; i++) {
    const fc = typeof cutoff === 'function' ? cutoff(i / SR) : cutoff;
    const a = 1 - Math.exp((-TAU * fc) / SR);
    v += a * (x[i] - v);
    y[i] = v;
  }
  return y;
};
const highpass = (x, fc) => {
  const lp = lowpass(x, fc);
  return x.map((v, i) => v - lp[i]);
};
const env = (t, a, d, s, r, len) => {
  if (t < a) return t / a;
  if (t < a + d) return 1 - ((t - a) / d) * (1 - s);
  if (t < len) return s;
  return Math.max(0, s * (1 - (t - len) / r));
};
const mixInto = (dst, src, at = 0, gain = 1) => {
  const o = Math.floor(at * SR);
  for (let i = 0; i < src.length && o + i < dst.length; i++) if (o + i >= 0) dst[o + i] += src[i] * gain;
};
const reverb = (x, mix = 0.25, size = 1) => {
  const combs = [1557, 1617, 1491, 1422].map((d) => Math.floor(d * size));
  const out = new Float32Array(x.length);
  for (const d of combs) {
    const b = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < x.length; i++) {
      const y = b[idx];
      b[idx] = x[i] + y * 0.82;
      idx = (idx + 1) % d;
      out[i] += y * 0.25;
    }
  }
  for (const d of [225, 556]) {
    const b = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < out.length; i++) {
      const bo = b[idx];
      const y = -out[i] + bo;
      b[idx] = out[i] + bo * 0.5;
      out[i] = y;
      idx = (idx + 1) % d;
    }
  }
  return x.map((v, i) => v * (1 - mix) + out[i] * mix);
};
const normalize = (x, peak = 0.89) => {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  return m > 0 ? x.map((v) => Math.tanh((v / m) * 1.2) * peak) : x;
};
const fadeEdges = (x, fin = 0.005, fout = 0.05) => {
  const a = Math.floor(fin * SR);
  const b = Math.floor(fout * SR);
  for (let i = 0; i < a; i++) x[i] *= i / a;
  for (let i = 0; i < b; i++) x[x.length - 1 - i] *= i / b;
  return x;
};
const writeWav = (name, data) => {
  const n = data.length;
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVE', 8);
  b.write('fmt ', 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data[i])) * 32767), 44 + i * 2);
  fs.writeFileSync(path.join(OUT, name + '.wav'), b);
  console.log('  ' + name + '.wav', (n / SR).toFixed(2) + 's');
};

// 音色
const tone = (sec, f, {type = 'sine', a = 0.005, d = 0.1, s = 0.6, r = 0.2, len, detune = 0, gain = 1} = {}) => {
  const x = buf(sec + r);
  let ph = 0;
  let ph2 = 0;
  const L = len ?? sec;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    const ff = typeof f === 'function' ? f(t) : f;
    ph += ff / SR;
    ph2 += (ff * (1 + detune)) / SR;
    const w = (p) => {
      const q = p % 1;
      if (type === 'saw') return 2 * q - 1;
      if (type === 'square') return q < 0.5 ? 1 : -1;
      if (type === 'tri') return 1 - 4 * Math.abs(q - 0.5);
      return Math.sin(TAU * p);
    };
    const v = detune ? (w(ph) + w(ph2)) * 0.5 : w(ph);
    x[i] = v * env(t, a, d, s, r, L) * gain;
  }
  return x;
};
const noiseBurst = (sec, {a = 0.002, d = 0.2, s = 0, r = 0.1, lp = 8000, hp = 0} = {}) => {
  let x = buf(sec + r);
  for (let i = 0; i < x.length; i++) x[i] = noise() * env(i / SR, a, d, s, r, sec);
  x = lowpass(x, lp);
  if (hp) x = highpass(x, hp);
  return x;
};
const kick = () => {
  const x = tone(0.45, (t) => 45 + 120 * Math.exp(-t * 30), {a: 0.001, d: 0.35, s: 0, r: 0.05});
  mixInto(x, noiseBurst(0.01, {d: 0.01, lp: 3000}), 0, 0.3);
  return x;
};
const snare = () => {
  const x = noiseBurst(0.18, {d: 0.18, lp: 7000, hp: 900});
  mixInto(x, tone(0.12, 190, {d: 0.1, s: 0, r: 0.02}), 0, 0.5);
  return x;
};
const hat = (open = false) => noiseBurst(open ? 0.18 : 0.04, {d: open ? 0.18 : 0.04, lp: 14000, hp: 7000});
const pluck = (f, sec = 0.8) => {
  const x = tone(sec, f, {type: 'tri', a: 0.002, d: sec * 0.8, s: 0, r: 0.1});
  mixInto(x, tone(sec, f * 2, {a: 0.002, d: sec * 0.4, s: 0, r: 0.1}), 0, 0.25);
  return x;
};
const pad = (notes, sec, cutoff = 1200, gain = 0.25) => {
  const x = buf(sec + 0.5);
  for (const n of notes) mixInto(x, tone(sec, midi(n), {type: 'saw', a: 0.4, d: 0.3, s: 0.8, r: 0.5, detune: 0.006}), 0, gain);
  return lowpass(x, cutoff);
};

// ---------- 効果音 ----------
console.log('SFX:');
const sfx = {
  boom: () => {
    const x = tone(2.2, (t) => 38 + 70 * Math.exp(-t * 6), {a: 0.002, d: 2, s: 0, r: 0.3});
    mixInto(x, noiseBurst(1.8, {d: 1.8, lp: (t) => 3000 * Math.exp(-t * 2.5) + 120}), 0, 0.9);
    return reverb(x, 0.3, 1.4);
  },
  impact: () => {
    const x = tone(0.9, (t) => 55 + 90 * Math.exp(-t * 18), {a: 0.001, d: 0.8, s: 0, r: 0.1});
    mixInto(x, noiseBurst(0.35, {d: 0.35, lp: 5000}), 0, 0.6);
    return reverb(x, 0.2);
  },
  rumble: () => {
    let x = buf(5);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      x[i] = noise() * env(t, 1.2, 0.5, 0.8, 1.5, 3.5) * (0.6 + 0.4 * Math.sin(TAU * 7 * t));
    }
    x = lowpass(lowpass(x, 140), 160);
    mixInto(x, tone(4.5, 32, {a: 1, d: 0.5, s: 0.8, r: 1}), 0, 0.5);
    return x;
  },
  whoosh: () => {
    let x = buf(1.4);
    for (let i = 0; i < x.length; i++) x[i] = noise() * Math.sin((Math.PI * i) / x.length) ** 2;
    return lowpass(x, (t) => 300 + 5000 * Math.sin((Math.PI * t) / 1.4) ** 2);
  },
  riser: () => {
    const x = buf(3.2);
    mixInto(x, tone(3, (t) => 120 * Math.pow(8, t / 3), {type: 'saw', a: 2.6, d: 0.1, s: 1, r: 0.2, detune: 0.01}), 0, 0.35);
    let n = noiseBurst(3, {a: 2.8, d: 0.1, s: 1, r: 0.2, lp: 9000});
    mixInto(x, highpass(n, 2000), 0, 0.4);
    return reverb(x, 0.3);
  },
  glass: () => {
    const x = buf(1.6);
    for (let k = 0; k < 28; k++) mixInto(x, tone(0.4 + rnd() * 0.6, 2500 + rnd() * 5000, {a: 0.001, d: 0.3 + rnd() * 0.5, s: 0, r: 0.1}), rnd() * 0.5, 0.15);
    mixInto(x, highpass(noiseBurst(0.2, {d: 0.2, lp: 12000}), 3000), 0, 0.7);
    return reverb(x, 0.25);
  },
  crowd: () => {
    // ざわめき：帯域を絞ったノイズの集まり
    const x = buf(4);
    for (let v = 0; v < 30; v++) {
      const f0 = 180 + rnd() * 260;
      const st = rnd() * 2.5;
      mixInto(x, lowpass(tone(1 + rnd() * 1.2, (t) => f0 * (1 + 0.15 * Math.sin(TAU * (3 + rnd()) * t)), {type: 'saw', a: 0.1, d: 0.3, s: 0.6, r: 0.3}), 1200), st, 0.08);
    }
    mixInto(x, lowpass(noiseBurst(3.8, {a: 0.5, d: 0.5, s: 0.7, r: 0.5, lp: 1500}), 900), 0, 0.3);
    return reverb(x, 0.35);
  },
  scream: () => {
    const x = buf(2.5);
    for (let v = 0; v < 12; v++) mixInto(x, lowpass(tone(1.2, (t) => (700 + rnd() * 500) * (1 + 0.04 * Math.sin(TAU * 6 * t)) * (1 - t * 0.15), {type: 'saw', a: 0.05, d: 0.3, s: 0.7, r: 0.5}), 2500), rnd() * 0.8, 0.1);
    return reverb(x, 0.4);
  },
  alarm: () => {
    const x = buf(3);
    for (let k = 0; k < 6; k++) mixInto(x, tone(0.45, (t) => 900 + 400 * Math.sin(TAU * 2.2 * t), {type: 'square', a: 0.01, d: 0.1, s: 0.8, r: 0.05}), k * 0.5, 0.25);
    return lowpass(x, 4000);
  },
  tick: () => noiseBurst(0.02, {d: 0.02, lp: 9000, hp: 2000}),
  beep: () => tone(0.18, 1320, {a: 0.002, d: 0.05, s: 0.7, r: 0.05}),
  heartbeat: () => {
    const x = buf(1.2);
    mixInto(x, tone(0.25, 55, {a: 0.005, d: 0.2, s: 0, r: 0.05}), 0, 1);
    mixInto(x, tone(0.25, 50, {a: 0.005, d: 0.2, s: 0, r: 0.05}), 0.28, 0.8);
    return lowpass(x, 300);
  },
  wind: () => {
    let x = buf(5);
    for (let i = 0; i < x.length; i++) x[i] = noise() * env(i / SR, 1, 0.5, 0.8, 1, 4);
    return lowpass(x, (t) => 500 + 400 * Math.sin(TAU * 0.4 * t));
  },
  splash: () => reverb(lowpass(noiseBurst(0.8, {a: 0.005, d: 0.8, lp: 6000}), (t) => 6000 * Math.exp(-t * 3) + 300), 0.3),
  // ---- エンジンが自動で使う音 ----
  rewind: () => {
    const x = buf(1.4);
    mixInto(x, tone(1.3, (t) => 300 + 2400 * Math.pow(t / 1.3, 1.5) + 80 * Math.sin(TAU * 30 * t), {type: 'saw', a: 0.05, d: 0.1, s: 0.6, r: 0.1}), 0, 0.3);
    mixInto(x, highpass(noiseBurst(1.3, {a: 0.05, d: 0.1, s: 0.5, r: 0.1, lp: 8000}), 1500), 0, 0.4);
    return lowpass(x, 6000);
  },
  title: () => {
    const x = buf(3);
    mixInto(x, tone(2.5, 55, {a: 0.002, d: 2.4, s: 0, r: 0.2}), 0, 0.9);
    for (const n of [57, 64, 69, 72]) mixInto(x, tone(2.5, midi(n), {type: 'tri', a: 0.002, d: 2.3, s: 0, r: 0.2}), 0, 0.12);
    return reverb(x, 0.4, 1.3);
  },
  pop: () => tone(0.12, (t) => 900 + 600 * Math.exp(-t * 40), {a: 0.001, d: 0.1, s: 0, r: 0.02}),
  levelup: () => {
    const x = buf(1.6);
    [69, 73, 76, 81].forEach((n, i) => mixInto(x, pluck(midi(n), 0.9), i * 0.07, 0.5));
    mixInto(x, sfx.whoosh(), 0, 0.4);
    return reverb(x, 0.35);
  },
  ending: () => {
    const x = buf(4.5);
    [64, 67, 72, 76].forEach((n, i) => mixInto(x, tone(3.5, midi(n), {a: 0.002, d: 3.4, s: 0, r: 0.3}), i * 0.12, 0.3));
    mixInto(x, tone(3, midi(88), {a: 0.002, d: 2.5, s: 0, r: 0.3}), 0.5, 0.12);
    return reverb(x, 0.45, 1.5);
  },
};
for (const [name, f] of Object.entries(sfx)) writeWav('sfx_' + name, normalize(fadeEdges(f())));

// ---------- BGM（ループ素材） ----------
console.log('BGM:');
const song = ({bpm, bars, chords, render}) => {
  const beat = 60 / bpm;
  const sec = bars * 4 * beat;
  const x = buf(sec);
  for (let bar = 0; bar < bars; bar++) render(x, bar, bar * 4 * beat, beat, chords[bar % chords.length]);
  return {x, sec};
};
const loopify = (x) => {
  // 末尾をわずかにフェードして頭とつながるように
  const f = Math.floor(0.03 * SR);
  for (let i = 0; i < f; i++) {
    x[i] *= i / f;
    x[x.length - 1 - i] *= i / f;
  }
  return x;
};
const bgm = {
  calm: () =>
    song({
      bpm: 92,
      bars: 8,
      chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
      render: (x, bar, t0, b, ch) => {
        mixInto(x, pad(ch.map((n) => n - 12), b * 4, 900, 0.18), t0);
        for (let k = 0; k < 8; k++) mixInto(x, pluck(midi(ch[k % 3] + (k >= 3 ? 12 : 0)), 0.7), t0 + k * b * 0.5, 0.22);
        mixInto(x, tone(b * 3.8, midi(ch[0] - 24), {a: 0.05, d: 0.5, s: 0.7, r: 0.2}), t0, 0.35);
        for (let k = 0; k < 4; k++) mixInto(x, hat(), t0 + k * b + b * 0.5, 0.08);
      },
    }),
  tension: () =>
    song({
      bpm: 112,
      bars: 8,
      chords: [[50, 53, 57], [50, 53, 57], [46, 50, 53], [48, 52, 55]],
      render: (x, bar, t0, b, ch) => {
        mixInto(x, pad([ch[0] - 12, ch[0], ch[2]], b * 4, 700 + bar * 120, 0.16), t0);
        for (let k = 0; k < 8; k++) mixInto(x, lowpass(tone(b * 0.45, midi(ch[0] - 24), {type: 'saw', a: 0.005, d: 0.2, s: 0.4, r: 0.05}), 500), t0 + k * b * 0.5, 0.45);
        for (let k = 0; k < 16; k++) mixInto(x, hat(), t0 + k * b * 0.25, k % 4 === 2 ? 0.14 : 0.06);
        mixInto(x, kick(), t0, 0.6);
        mixInto(x, kick(), t0 + b * 2, 0.6);
        if (bar % 2 === 1) mixInto(x, tone(b * 2, midi(ch[2] + 12), {type: 'saw', a: b * 1.5, d: 0.1, s: 1, r: 0.2, detune: 0.01}), t0 + b * 2, 0.08);
      },
    }),
  epic: () =>
    song({
      bpm: 128,
      bars: 8,
      chords: [[50, 57, 62], [46, 53, 58], [53, 60, 65], [48, 55, 60]],
      render: (x, bar, t0, b, ch) => {
        mixInto(x, pad([...ch, ch[0] + 12], b * 4, 1800, 0.16), t0);
        for (let k = 0; k < 4; k++) mixInto(x, kick(), t0 + k * b, 0.75);
        mixInto(x, snare(), t0 + b, 0.5);
        mixInto(x, snare(), t0 + b * 3, 0.5);
        for (let k = 0; k < 8; k++) mixInto(x, hat(k % 2 === 1), t0 + k * b * 0.5, 0.1);
        for (let k = 0; k < 8; k++) mixInto(x, lowpass(tone(b * 0.45, midi(ch[0] - 24), {type: 'saw', a: 0.005, d: 0.25, s: 0.5, r: 0.05}), 700), t0 + k * b * 0.5, 0.4);
        for (let k = 0; k < 16; k++) mixInto(x, pluck(midi(ch[k % 3] + 12 + (k % 8 >= 4 ? 12 : 0)), 0.3), t0 + k * b * 0.25, 0.1);
      },
    }),
  sad: () =>
    song({
      bpm: 72,
      bars: 8,
      chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]],
      render: (x, bar, t0, b, ch) => {
        mixInto(x, pad(ch, b * 4, 700, 0.12), t0);
        ch.forEach((n, i) => mixInto(x, pluck(midi(n + 12), 1.8), t0 + i * b * 0.66, 0.25));
        mixInto(x, pluck(midi(ch[1] + 24), 1.4), t0 + b * 2.5, 0.15);
      },
    }),
};
for (const [name, f] of Object.entries(bgm)) {
  const {x} = f();
  writeWav('bgm_' + name, normalize(loopify(reverb(x, 0.22)), 0.8));
}
console.log('done ->', OUT);
