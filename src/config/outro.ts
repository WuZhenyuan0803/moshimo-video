/**
 * 全動画共通のエンディング（チャンネル登録の呼びかけ）の設定。
 * ここを変えれば、すべてのテーマのエンディングが変わる。
 * テーマ側で outro: false にすると、その動画だけエンディングを付けない。
 */
export const OUTRO = {
  /** 長さ（秒） */
  length: 4,
  /** カウンターの数字（登録者数のイメージ） */
  counterFrom: 99991,
  counterTo: 100000,
  counterLabel: 'チャンネル登録者数',
  buttonLabel: 'チャンネル登録',
  buttonDoneLabel: '登録済み',
  /** 読み上げ音声（public/ 直下）。ファイルが無ければ音声なしで動く */
  voiceFile: 'ending_zundamon.wav',
  voiceVolume: 1,
  /** 音声のクレジット（VOICEVOX の利用規約で表記が必要） */
  voiceCredit: 'VOICEVOX:ずんだもん',
  // ---- タイミング（エンディング開始からの秒） ----
  countStart: 0.35,
  countEnd: 1.25,
  fingerIn: 1.35,
  tap: 2.15,
  fingerOut: 3.0,
  voiceAt: 0.15,
};
