#!/usr/bin/env node
/**
 * 確認用の静止画を書き出す（本番レンダー前のチェック用）
 *   npm run still -- sample 1.5 6 12.3        ← 動画上の秒
 *   npm run still -- sample --main 8 13       ← 本編の t（タイトル後の秒）
 * 出力: out/stills/<id>_<秒>.jpg
 */
import path from 'node:path';
import fs from 'node:fs';
import {renderStill, selectComposition} from '@remotion/renderer';
import {browserExecutable, chromiumOptions, makeBundle, parseArgs, ROOT} from './common.mjs';

const {flags, pos} = parseArgs(process.argv.slice(2));
const [id, ...times] = pos;
if (!id || times.length === 0) {
  console.log('usage: npm run still -- <themeId> [--main] <sec> [sec...]');
  process.exit(1);
}
const serveUrl = await makeBundle();
const comp = await selectComposition({serveUrl, id, inputProps: {themeId: id}, browserExecutable, chromiumOptions});
const outDir = path.join(ROOT, 'out/stills');
fs.mkdirSync(outDir, {recursive: true});

// 本編 t → 動画フレーム（先見せ＋巻き戻しの長さを足す）
const offset = flags.main ? Number(comp.props.mainOffset ?? 0) : 0;
for (const s of times) {
  const frame = Math.min(comp.durationInFrames - 1, Math.round((Number(s) + offset) * comp.fps));
  const output = path.join(outDir, `${id}_${flags.main ? 'm' : 'v'}${s}.jpg`);
  const t0 = Date.now();
  await renderStill({composition: comp, serveUrl, frame, output, inputProps: {themeId: id}, imageFormat: 'jpeg', jpegQuality: 90, browserExecutable, chromiumOptions, timeoutInMilliseconds: 120000});
  console.log(`${output}  (frame ${frame}, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}
