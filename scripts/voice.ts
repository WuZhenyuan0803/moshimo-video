#!/usr/bin/env tsx
/**
 * ナレーション音声を VOICEVOX で生成する。
 *   1. VOICEVOX アプリ（またはエンジン）を起動しておく（http://127.0.0.1:50021）
 *   2. npm run voice -- sample
 *   → public/voice/sample/*.wav と manifest.json ができ、動画に自動で入る
 *
 * - 台本はテーマの captions[].say / teaser.say / titleSay / ending.say / narration から作る
 * - 字幕の間隔に収まらない行は、話速を自動で上げて収める（上限 voice.maxSpeed）
 * - それでも収まらない行は一覧で警告（字幕の t をずらすか、台本を短くする）
 * - 文と設定が同じ行は再生成しない（台本を1行直したら、その行だけ作り直す）
 * 別のエンジンを使う時: VOICEVOX_URL=http://host:50021 npm run voice -- sample
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {narrationItems, type VoiceManifest} from '../src/engine/narration';
import {getTheme} from '../src/themes';

const URL_BASE = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021';
const id = process.argv[2];
if (!id) {
  console.log('usage: npm run voice -- <themeId>');
  process.exit(1);
}
const theme = getTheme(id);
const voice = theme.voice;
if (!voice) {
  console.log(`テーマ "${id}" に voice が設定されていません`);
  process.exit(1);
}
const outDir = path.resolve('public/voice', id);
fs.mkdirSync(outDir, {recursive: true});

const wavDuration = (buf: Buffer) => {
  // RIFF ヘッダから長さを読む
  const rate = buf.readUInt32LE(24);
  const bits = buf.readUInt16LE(34);
  const ch = buf.readUInt16LE(22);
  let off = 12;
  while (off < buf.length - 8) {
    const tag = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (tag === 'data') return size / (rate * ch * (bits / 8));
    off += 8 + size;
  }
  return 0;
};

const synth = async (text: string, speed: number) => {
  const q = await fetch(`${URL_BASE}/audio_query?speaker=${voice.speaker}&text=${encodeURIComponent(text)}`, {method: 'POST'});
  if (!q.ok) throw new Error(`audio_query 失敗 ${q.status}`);
  const query = await q.json();
  query.speedScale = speed;
  query.pitchScale = voice.pitchScale ?? 0;
  query.intonationScale = voice.intonationScale ?? 1;
  query.volumeScale = voice.volumeScale ?? 1;
  query.prePhonemeLength = 0.05;
  query.postPhonemeLength = 0.1;
  query.outputSamplingRate = 44100;
  const r = await fetch(`${URL_BASE}/synthesis?speaker=${voice.speaker}`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(query)});
  if (!r.ok) throw new Error(`synthesis 失敗 ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
};

try {
  const v = await fetch(`${URL_BASE}/version`);
  console.log(`VOICEVOX ${await v.text()} に接続（話者 ${voice.speaker}）`);
} catch {
  console.error(`VOICEVOX に接続できません: ${URL_BASE}\nVOICEVOX アプリを起動してからもう一度実行してください。`);
  process.exit(1);
}

const base = voice.speedScale ?? 1.1;
const maxSpeed = voice.maxSpeed ?? 1.35;
const manifest: VoiceManifest = {speaker: voice.speaker, lines: []};
const problems: string[] = [];
const keep = new Set<string>();
let prevEnd = 0;
for (const it of narrationItems(theme)) {
  const slot = it.slotEnd - it.at;
  const key = crypto.createHash('sha1').update(JSON.stringify([it.text, voice, slot.toFixed(2)])).digest('hex').slice(0, 10);
  const file = `${it.id}_${key}.wav`;
  keep.add(file);
  const fp = path.join(outDir, file);
  let buf: Buffer;
  let speed = base;
  if (fs.existsSync(fp)) {
    buf = fs.readFileSync(fp);
  } else {
    buf = await synth(it.text, speed);
    // 収まらなければ話速を上げて作り直す（最大3回）
    for (let k = 0; k < 3 && wavDuration(buf) > slot && speed < maxSpeed; k++) {
      speed = Math.min(maxSpeed, speed * (wavDuration(buf) / slot) * 1.04);
      buf = await synth(it.text, speed);
    }
    fs.writeFileSync(fp, buf);
  }
  const duration = wavDuration(buf);
  // 前の行がまだ喋っていたら、重ならないように少し後ろへずらす
  const at = Math.max(it.at, prevEnd + 0.12);
  prevEnd = at + duration;
  const over = at + duration - it.slotEnd;
  const mark = over > 0.05 ? `✖ ${over.toFixed(1)}秒はみ出し` : '○';
  console.log(`${mark.padEnd(10)} ${at.toFixed(1).padStart(6)}s  ${duration.toFixed(1)}/${slot.toFixed(1)}s  ${it.text}`);
  if (over > 0.05) problems.push(`「${it.text}」が ${over.toFixed(1)} 秒長い → 次の行を自動で後ろにずらしました（気になる場合は台本を短くするか retime で間を広げる）`);
  manifest.lines.push({id: it.id, at, file, duration, text: it.text});
}
// 使わなくなった古い音声を削除
for (const f of fs.readdirSync(outDir)) if (f.endsWith('.wav') && !keep.has(f)) fs.unlinkSync(path.join(outDir, f));
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`\n✔ ${manifest.lines.length}行 → ${outDir}`);
if (problems.length) {
  console.log('\n⚠ 収まらなかった行:');
  for (const p of problems) console.log('  - ' + p);
}
