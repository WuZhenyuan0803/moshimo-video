/**
 * テーマの登録。新しいテーマを作ったらここに1行追加するだけ。
 * Studio / レンダーではテーマ id がコンポジション名になる。
 */
import type {ThemeConfig} from '../engine/types';
import {sampleTheme} from './sample/theme';
import {gravityTheme} from './gravity/theme';
import {antsTheme} from './ants/theme';

export const THEMES: ThemeConfig[] = [sampleTheme, gravityTheme, antsTheme];

export const getTheme = (id: string) => {
  const t = THEMES.find((x) => x.id === id);
  if (!t) throw new Error(`テーマ "${id}" が見つかりません`);
  return t;
};
