#!/usr/bin/env node
/**
 * 本番レンダー
 *   npm run render -- sample                 全体を書き出し → out/sample.mp4
 *   npm run render -- sample --chunk 20      20秒ごとに分割（既定）
 *   npm run render -- sample --only 3        3番目の区間だけ描き直して再結合（修正時に速い）
 *   npm run render -- sample --force         既存の区間を全部描き直す
 *
 * 仕組み：映像は区間ごとに無音MP4として書き出し（同じエンコード設定）、
 * concat で -c copy 結合 → 音声だけ別に書き出して -c:v copy で合成。
 * 音だけ直したい時は --audio-only で数秒で終わる。
 */
import path from 'node:path';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {browserExecutable, chromiumOptions, makeBundle, parseArgs, ROOT} from './common.mjs';

const {flags, pos} = parseArgs(process.argv.slice(2));
const id = pos[0];
if (!id) {
  console.log('usage: npm run render -- <themeId> [--chunk 20] [--only N] [--force] [--audio-only] [--concurrency 2]');
  process.exit(1);
}
const outDir = path.join(ROOT, 'out');
const partDir = path.join(outDir, 'parts', id);
fs.mkdirSync(partDir, {recursive: true});

const serveUrl = await makeBundle();
const inputProps = {themeId: id};
const comp = await selectComposition({serveUrl, id, inputProps, browserExecutable, chromiumOptions});
const fps = comp.fps;
const chunk = Math.round(Number(flags.chunk ?? 20) * fps);
const n = Math.ceil(comp.durationInFrames / chunk);
// GPUなし環境では 1 が最速（GPUプロセスが1つのため）。GPU付きのMacなどでは --concurrency 4 程度に
const concurrency = Number(flags.concurrency ?? 1);
const common = {composition: comp, serveUrl, inputProps, browserExecutable, chromiumOptions, concurrency, timeoutInMilliseconds: 180000};

const started = Date.now();
if (!flags['audio-only']) {
  for (let i = 0; i < n; i++) {
    const file = path.join(partDir, `part_${String(i + 1).padStart(2, '0')}.mp4`);
    const want = flags.only ? Number(flags.only) === i + 1 : flags.force || !fs.existsSync(file);
    if (!want) continue;
    const from = i * chunk;
    const to = Math.min(comp.durationInFrames - 1, from + chunk - 1);
    const tmp = file.replace(/\.mp4$/, '.tmp.mp4');
    const t0 = Date.now();
    process.stdout.write(`区間 ${i + 1}/${n}（${(from / fps).toFixed(1)}〜${((to + 1) / fps).toFixed(1)}秒）… `);
    await renderMedia({
      ...common,
      codec: 'h264',
      muted: true,
      crf: 18,
      x264Preset: 'veryfast',
      pixelFormat: 'yuv420p',
      imageFormat: 'jpeg',
      jpegQuality: 92,
      frameRange: [from, to],
      outputLocation: tmp,
      onProgress: ({progress}) => process.stdout.write(`\r区間 ${i + 1}/${n} ${(progress * 100).toFixed(0)}%   `),
    });
    fs.renameSync(tmp, file); // 書き出しが最後まで成功した時だけ正式な名前にする
    console.log(`\r区間 ${i + 1}/${n} 完了 ${((Date.now() - t0) / 1000).toFixed(0)}秒          `);
  }
}

// 音声（全体を一度に）
const audio = path.join(partDir, 'audio.wav');
{
  const tmp = audio.replace('.wav', '.tmp.wav');
  process.stdout.write('音声… ');
  await renderMedia({...common, codec: 'wav', outputLocation: tmp});
  fs.renameSync(tmp, audio);
  console.log('完了');
}

// 結合
const list = path.join(partDir, 'list.txt');
const parts = Array.from({length: n}, (_, i) => path.join(partDir, `part_${String(i + 1).padStart(2, '0')}.mp4`));
for (const p of parts) if (!fs.existsSync(p)) throw new Error(`区間ファイルがありません: ${p}`);
fs.writeFileSync(list, parts.map((p) => `file '${p}'`).join('\n'));
const video = path.join(partDir, 'video.mp4');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', video]);
const final = path.join(outDir, `${id}.mp4`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', final]);
console.log(`\n✔ ${final}  (${((Date.now() - started) / 1000).toFixed(0)}秒)`);
