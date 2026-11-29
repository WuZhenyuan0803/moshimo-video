#!/usr/bin/env tsx
/**
 * 外部で作ったナレーション音声を取り込む（VOICEVOX アプリ・TTS Quest など、どこで作った音声でもOK）。
 *   npm run voice:import -- ants ./narration           ← フォルダ
 *   npm run voice:import -- ants ./ants_narration.zip  ← zip
 * ファイル名は行のID（teaser.wav / title.wav / cap0.wav … / nar0.wav / ending.wav）。
 * 行の一覧は `npm run voice:list -- ants` で確認できる。
 *
 * - 話速はテーマの voice.speedScale に合わせて調整（元の音声は等速 1.0 とみなす）
 * - 字幕の間隔に収まらない行は voice.maxSpeed まで速める。それでも長ければ次の行を後ろへずらす
 * - 出力は scripts/voice.ts と同じ形式（public/voice/<id>/ と manifest.json）
 */
import {execFileSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {narrationItems, type VoiceManifest} from '../src/engine/narration';
import {getTheme} from '../src/themes';

const [id, src] = process.argv.slice(2);
if (!id || !src) {
  console.log('usage: npm run voice:import -- <themeId> <folder|zip>');
  process.exit(1);
}
const theme = getTheme(id);
if (!theme.voice) throw new Error(`テーマ "${id}" に voice がありません`);
const voice = theme.voice;

let dir = path.resolve(src);
if (dir.endsWith('.zip')) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'voice-'));
  execFileSync('unzip', ['-q', '-o', dir, '-d', tmp]);
  // zip の中にフォルダが1つだけある場合はその中
  const entries = fs.readdirSync(tmp);
  dir = entries.length === 1 && fs.statSync(path.join(tmp, entries[0])).isDirectory() ? path.join(tmp, entries[0]) : tmp;
}

const dur = (f: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
/** 無音の頭と終わりを詰めて、指定の倍速にする */
const render = (input: string, out: string, speed: number) => {
  const filters = [
    'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03',
    'areverse',
    'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.08',
    'areverse',
    `atempo=${speed.toFixed(4)}`,
    'aresample=44100',
  ].join(',');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', input, '-af', filters, '-ac', '1', '-c:a', 'pcm_s16le', out]);
};

const outDir = path.resolve('public/voice', id);
fs.mkdirSync(outDir, {recursive: true});
const base = voice.speedScale ?? 1.1;
const maxSpeed = voice.maxSpeed ?? 1.35;
const manifest: VoiceManifest = {speaker: voice.speaker, lines: []};
const keep = new Set<string>();
let prevEnd = 0;
const problems: string[] = [];
for (const it of narrationItems(theme)) {
  const input = path.join(dir, `${it.id}.wav`);
  if (!fs.existsSync(input)) {
    problems.push(`${it.id}.wav がありません（「${it.text}」）`);
    continue;
  }
  const slot = it.slotEnd - it.at;
  const key = crypto.createHash('sha1').update(fs.readFileSync(input)).update(JSON.stringify([base, maxSpeed, slot.toFixed(2)])).digest('hex').slice(0, 10);
  const file = `${it.id}_${key}.wav`;
  keep.add(file);
  const fp = path.join(outDir, file);
  if (!fs.existsSync(fp)) {
    let speed = base;
    render(input, fp, speed);
    for (let k = 0; k < 3 && dur(fp) > slot && speed < maxSpeed; k++) {
      speed = Math.min(maxSpeed, speed * (dur(fp) / slot) * 1.03);
      render(input, fp, speed);
    }
  }
  const d = dur(fp);
  const at = Math.max(it.at, prevEnd + 0.12);
  prevEnd = at + d;
  const over = at + d - it.slotEnd;
  console.log(`${over > 0.05 ? `✖ ${over.toFixed(1)}秒はみ出し` : '○'.padEnd(10)} ${at.toFixed(1).padStart(6)}s  ${d.toFixed(1)}/${slot.toFixed(1)}s  ${it.text}`);
  if (over > 0.05) problems.push(`「${it.text}」が ${over.toFixed(1)} 秒長い → 次の行を自動で後ろへずらしました`);
  manifest.lines.push({id: it.id, at, file, duration: d, text: it.text});
}
for (const f of fs.readdirSync(outDir)) if (f.endsWith('.wav') && !keep.has(f)) fs.unlinkSync(path.join(outDir, f));
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`\n✔ ${manifest.lines.length}行 → ${outDir}`);
if (problems.length) {
  console.log('\n⚠');
  for (const p of problems) console.log('  - ' + p);
}
