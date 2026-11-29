#!/usr/bin/env tsx
/**
 * ナレーション台本の一覧（ID・開始秒・使える秒数・読み上げ文）を表示する。
 *   npm run voice:list -- ants          ← 表で表示
 *   npm run voice:list -- ants --json   ← 音声を外部で作る時の入力用
 */
import {narrationItems} from '../src/engine/narration';
import {getTheme} from '../src/themes';

const [id, flag] = process.argv.slice(2);
if (!id) {
  console.log('usage: npm run voice:list -- <themeId> [--json]');
  process.exit(1);
}
const items = narrationItems(getTheme(id));
if (flag === '--json') {
  console.log(JSON.stringify(items.map((i) => ({id: i.id, text: i.text}))));
} else {
  for (const i of items) console.log(`${i.id.padEnd(8)} ${i.at.toFixed(1).padStart(6)}s  ${(i.slotEnd - i.at).toFixed(1).padStart(5)}s  ${i.text}`);
}
