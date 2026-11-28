/**
 * ナレーション台本の組み立て（共通）。
 * テーマから「いつ・何を読むか」の一覧を作る。音声生成スクリプト（scripts/voice.ts）と
 * 動画側（AudioTrack）の両方がこれを使うので、タイミングが必ず一致する。
 */
import {segmentLengths} from './timemap';
import type {ThemeConfig} from './types';

export interface NarrationItem {
  id: string; // 'teaser' | 'title' | 'cap3' | 'nar0' | 'ending'
  /** 動画上の開始秒 */
  at: number;
  /** この秒までに読み終えたい（次の読み上げの直前） */
  slotEnd: number;
  text: string;
}

/** 字幕の装飾記号と改行を外して読み上げ用の文にする */
export const toSpeech = (s: string) =>
  s
    .replace(/\{\{(.+?)\}\}/g, '$1')
    .replace(/\[\[(.+?)\]\]/g, '$1')
    .replace(/\n/g, '')
    .trim();

const GAP = 0.15;

export const narrationItems = (theme: ThemeConfig): NarrationItem[] => {
  const seg = segmentLengths(theme);
  const off = seg.teaser + seg.rewind;
  const items: Omit<NarrationItem, 'slotEnd'>[] = [];
  const add = (id: string, at: number, say: string | false | undefined, fallback: string) => {
    if (say === false) return;
    const text = toSpeech(say ?? fallback);
    if (text) items.push({id, at, text});
  };
  add('teaser', 0.25, theme.teaser.say, theme.teaser.caption);
  add('title', off + 0.35, theme.titleSay, theme.title);
  theme.captions.forEach((c, i) => {
    if (c.t < theme.ending.t) add(`cap${i}`, off + c.t + 0.1, c.say, c.text);
  });
  (theme.narration ?? []).forEach((n, i) => add(`nar${i}`, off + n.t, n.say, ''));
  const e = theme.ending;
  add('ending', off + e.t + 0.4, e.say, e.text + (e.sub ? '。' + e.sub : ''));
  items.sort((a, b) => a.at - b.at);
  return items.map((it, i) => {
    let slotEnd = i + 1 < items.length ? items[i + 1].at - GAP : seg.total - 0.3;
    // 先見せの読み上げは巻き戻しの途中まで
    if (it.id === 'teaser') slotEnd = Math.min(slotEnd, seg.teaser + seg.rewind * 0.4);
    return {...it, slotEnd};
  });
};

export interface VoiceManifest {
  speaker: number;
  lines: {id: string; at: number; file: string; duration: number; text: string}[];
}
