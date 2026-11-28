import path from 'node:path';
import fs from 'node:fs';
import {bundle} from '@remotion/bundler';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

/** ブラウザ：環境変数 REMOTION_BROWSER があればそれ、無ければ Remotion が自動で用意する */
export const browserExecutable = process.env.REMOTION_BROWSER || null;

export const chromiumOptions = {
  // GPUなしサーバーでも WebGL を描けるように（Mac/Win のローカルなら 'angle' のままでOK）
  gl: process.env.REMOTION_GL || 'angle',
};

export const makeBundle = async () => {
  const cache = path.join(ROOT, '.cache');
  fs.mkdirSync(cache, {recursive: true});
  return bundle({
    entryPoint: path.join(ROOT, 'src/index.ts'),
    publicDir: path.join(ROOT, 'public'),
    onProgress: () => undefined,
  });
};

const BOOL = ['main', 'force', 'audio-only', 'no-audio'];
export const parseArgs = (argv) => {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      flags[k] = v ?? (BOOL.includes(k) ? true : argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true);
    } else pos.push(a);
  }
  return {flags, pos};
};
