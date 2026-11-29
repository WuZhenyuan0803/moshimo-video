/**
 * テーマ定義の型。
 * 1本の動画 = ThemeConfig 1つ。テーマ側は「データ」と「そのテーマ固有の3D小物」だけを書き、
 * 人物・カメラ・UI・音・当たり判定などの挙動はすべてエンジン（テンプレート）側が持つ。
 *
 * 時間 t はすべて「本編シミュレーション開始からの秒数（動画上の秒）」。
 * 冒頭の「結果チラ見せ」→巻き戻し もこの t を使って自動で組み立てる。
 */
import type React from 'react';

export type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'step' | 'expoIn' | 'expoOut';
/** [時刻(秒), 値, そのキーへ向かう補間(省略時 inOut)] */
export type Key = [number, number, Ease?];
export type Track = Key[];
export type Vec3 = [number, number, number];

export type HighlightColor = 'yellow' | 'orange' | 'white';

export interface MetricDef {
  id: string;
  label: string;
  unit?: string;
  track: Track;
  /** 小数点以下の桁数 */
  decimals?: number;
  /** 重要な数字の色（既定 yellow） */
  color?: HighlightColor;
  /** 'ja' = 万・億表記, 'comma' = 3桁区切り（既定 ja） */
  format?: 'ja' | 'comma' | ((v: number) => string);
  /** この時刻から表示 */
  showFrom?: number;
  /** この時刻で非表示 */
  hideAt?: number;
}

export interface ClockDef {
  label?: string; // 既定「経過時間」
  /** 動画秒 → シミュレーション内の経過秒数 */
  track: Track;
  format?: 'auto' | 'ms' | 'hms' | 'dh' | 'years' | ((simSec: number) => string);
}

/** 字幕。{{…}} は黄色、[[…]] はオレンジで強調 */
export interface Caption {
  t: number;
  text: string;
  /** 小さい補足行 */
  sub?: string;
  /** 表示秒数（省略時は次の字幕まで） */
  dur?: number;
  /**
   * ナレーションで読み上げる文（台本）。省略時は字幕の文字をそのまま読む。
   * 読み間違えやすい語はここでカナに（例「100dB」→「100デシベル」）。false で読まない。
   */
  say?: string | false;
}

/** ナレーション音声の設定（VOICEVOX） */
export interface VoiceDef {
  /** VOICEVOX の話者ID。青山龍星：13=ノーマル 81=熱血 82=不機嫌 83=喜び 84=しっとり 85=かなしみ 86=囁き */
  speaker: number;
  /** 動画内に出すクレジット（VOICEVOX の利用規約で必須） */
  credit: string;
  /**
   * 'always' にすると音声の有無に関係なくクレジットを出す。
   * 映像を先に書き出し、あとから音声だけ差し替える（render --audio-only）時に使う
   */
  showCredit?: 'auto' | 'always';
  speedScale?: number; // 話速（既定1.1）
  pitchScale?: number;
  intonationScale?: number;
  volumeScale?: number;
  /** 字幕の間隔に収まらない時に自動で上げてよい話速の上限（既定1.35） */
  maxSpeed?: number;
  /** ナレーション中にBGMを下げる割合（既定0.4 = 40%に） */
  duck?: number;
}

/** 字幕を出さずに読み上げだけ入れる行 */
export interface NarrationLine {
  t: number;
  say: string;
}

export type ShotType =
  | 'establishing' // 高めの位置からゆっくり寄る
  | 'wide' // 固定の引き
  | 'hero-close' // 主人公の顔アップ
  | 'hero-follow' // 主人公の背後から追従
  | 'over-shoulder' // 主人公の肩越しに発生源を見る
  | 'low-angle' // 地面すれすれから見上げる
  | 'top-down' // 真上
  | 'orbit' // 対象の周りを回る
  | 'crowd' // 群衆をなめる横移動
  | 'drone-rise' // 地上から上空へ上昇（スケール拡大）
  | 'city-aerial' // 都市全体の空撮
  | 'earth-approach' // 宇宙から地球（地球規模）
  | 'earth-orbit'
  | 'custom';

export type Transition = 'cut' | 'flash' | 'fade' | 'whip';

export interface CameraPose {
  pos: Vec3;
  look: Vec3;
  fov?: number;
  roll?: number;
}

export interface Shot {
  t: number;
  type: ShotType;
  /** 'hero' | 'source' | 座標 */
  target?: 'hero' | 'source' | Vec3;
  dist?: number;
  height?: number;
  /** 対象から見た方位角（度） */
  angle?: number;
  fov?: number;
  /** ショット中に距離をどれだけ変えるか（-0.3 = 30%寄る） */
  dolly?: number;
  /** orbit / city-aerial の回転速度（度/秒） */
  speed?: number;
  /** drone-rise / earth-approach の開始・終了 高さ(距離) */
  from?: number;
  to?: number;
  /** 揺れの倍率 */
  shakeMul?: number;
  transition?: Transition;
  /** custom ショットで地球ステージを映す時は 'earth' */
  stage?: 'ground' | 'earth';
  /** true にすると「隠れていたら角度を自動でずらす」補正を切る */
  lockAngle?: boolean;
  custom?: (ctx: {t: number; local: number; dur: number; hero: Vec3; source: Vec3}) => CameraPose;
}

export interface ShakeEvent {
  t: number;
  strength: number; // 0.1 弱 / 0.5 強 / 1 激
  decay?: number; // 秒
}

export interface SfxCue {
  t: number;
  name: string; // public/audio/sfx_<name>.wav
  volume?: number;
}

export interface BgmCue {
  t: number;
  name: string; // public/audio/bgm_<name>.wav
  volume?: number;
}

export type ReactionType =
  | 'coverEars' // 耳を塞ぐ
  | 'flinch' // ビクッと身をすくめる
  | 'crouch' // しゃがみ込む
  | 'lookUp' // 見上げる
  | 'panic' // 逃げる（群衆は発生源から離れる方向へ走る）
  | 'cheer' // 両手を上げて喜ぶ
  | 'phone' // スマホで撮影
  | 'shield' // 腕で顔を守る
  | 'point' // 指さす
  | 'surprised' // のけぞる
  | 'heavy' // 体が重そうに背中を丸める
  | 'crawl' // 四つんばいで這う
  | 'eat' // 右手の物を口へ運ぶ
  | 'throw'; // 右手の物を投げる

export type Who = 'all' | 'hero' | 'crowd';

export interface ReactionEvent {
  t: number;
  until?: number; // 省略時 t+3
  type: ReactionType;
  who?: Who;
}

/** 数値に連動した自動リアクション（例：音量>90dB で耳を塞ぐ） */
export interface ReactionRule {
  metric: string;
  above: number;
  type: ReactionType;
  who?: Who;
}

/** 数値に連動した常時カメラ揺れ */
export interface ShakeRule {
  metric: string;
  from: number; // この値で揺れ0
  to: number; // この値で maxStrength
  maxStrength: number;
}

export interface HeroWaypoint {
  t: number;
  x: number;
  z: number;
}

/** 主人公が右手に持つ小物（投げることもできる） */
export interface HeldItemDef {
  /** 小物の3Dモデル（原点が持ち手。だいたい 10〜20cm の大きさ） */
  Model: React.FC;
  /** 投げる時刻（省略時はずっと持っている） */
  throwAt?: number;
  /** 落ちる地点 */
  to?: Vec3;
  /** 飛んでいる秒数（既定0.9） */
  flight?: number;
  /** 投げる高さ（放物線の頂点の高さ・既定3m） */
  arc?: number;
}

export interface HeroDef {
  name: string;
  /** 右手に持つ小物 */
  item?: HeldItemDef;
  shirt: string;
  pants?: string;
  hair?: string;
  skin?: string;
  /** 経由点。間は自動で歩く/走る。同じ座標を続ければ立ち止まる */
  path: HeroWaypoint[];
  /** 立ち止まっているときに向く先（'source' か座標）。省略時は進行方向を保持 */
  faceWhenIdle?: 'source' | Vec3;
}

export interface CrowdDef {
  count: number;
  seed?: number;
  /** 立ち話グループの割合 0..1 */
  standingRatio?: number;
  palette?: string[];
}

export interface WorldDef {
  seed?: number;
  /** 0=昼 1=夕方 2=夜 */
  sky?: Track;
  /** 車の流れ 0..1 */
  traffic?: Track;
  /** false でメイン通りの走行車を置かない（路上駐車は残る） */
  cars?: boolean;
  /** 建物・小物を置かない領域（テーマ固有オブジェクト用）。当たり判定にもなる */
  reserve?: {x: number; z: number; w: number; d: number}[];
}

/**
 * 範囲内だけ強くなる「場」（重力・熱など）。強さと半径は metrics の id で指定する。
 */
export interface FieldDef {
  /** 強さの metric id（1 = 普段どおり） */
  strength: string;
  /** 半径(m)の metric id */
  radius: string;
  /** 中心。省略時は主人公（主人公自身は影響を受けない） */
  center?: 'hero' | Vec3;
  /** 範囲内の人の反応：強さが above を超えたら type */
  rules?: {above: number; type: ReactionType}[];
  /** 範囲内の建物・小物・車を押しつぶす */
  crush?: boolean;
  /** 中心の円形の陥没（半径m・深さm） */
  crater?: {radius: Track; depth: Track};
}

export interface EarthDef {
  lat: number;
  lon: number;
  /** 影響範囲の角度半径（度）の推移 */
  spread?: Track;
  color?: string;
  /** 陸地だけを色で覆う（例：生き物で埋め尽くされる）。amount は 0..1 */
  landCover?: {color: string; amount: Track};
  /** 地球が影響の中心へ向かって縮む割合（0..1） */
  collapse?: Track;
}

export interface EffectsProps {
  t: number;
  stage: 'ground' | 'earth';
  metrics: Record<string, number>;
  source: Vec3;
}

export interface ThemeConfig {
  id: string;
  /** 例「もしも渋谷に巨大スピーカーが置かれたら」。\n を入れるとタイトルカードでそこで改行 */
  title: string;
  /** 本編冒頭のタイトルカードに出す一言 */
  tagline?: string;
  /** 本編の長さ（秒） */
  duration: number;
  teaser: {
    from: number; // 本編のどこを先見せするか
    length: number; // 何秒見せるか
    caption: string; // 例「{{30分後}}、この街は…」
    say?: string | false; // 先見せのナレーション（省略時は caption を読む）
    rewindLength?: number; // 巻き戻し演出の長さ（既定1.2秒）
  };
  /** 現象の発生地点（人物の反応方向・逃げる方向・カメラの target に使う） */
  source: Vec3;
  clock: ClockDef;
  metrics: MetricDef[];
  captions: Caption[];
  shots: Shot[];
  shakes?: ShakeEvent[];
  shakeRules?: ShakeRule[];
  reactions?: ReactionEvent[];
  reactionRules?: ReactionRule[];
  sfx?: SfxCue[];
  bgm?: BgmCue[];
  /** スケール表示（街→都市→国→地球）。label は画面右上の段階表示 */
  scale?: {t: number; label: string}[];
  hero: HeroDef;
  crowd: CrowdDef;
  world?: WorldDef;
  earth?: EarthDef;
  ending: {t: number; text: string; sub?: string; say?: string | false};
  /** タイトルカードの読み上げ（省略時はタイトルを読む。false で読まない） */
  titleSay?: string | false;
  /** ナレーション（VOICEVOX）。省略するとナレーションなし */
  voice?: VoiceDef;
  /** 字幕に出さない追加のナレーション */
  narration?: NarrationLine[];
  /** false にすると共通エンディング（チャンネル登録の呼びかけ）を付けない */
  outro?: boolean;
  /** 範囲内だけ強くなる場（重力など） */
  field?: FieldDef;
  /** テーマ固有の3Dオブジェクト（発生源の装置、エフェクトなど） */
  Effects?: React.FC<EffectsProps>;
}
