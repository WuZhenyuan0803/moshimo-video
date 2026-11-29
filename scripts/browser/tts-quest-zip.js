/**
 * ブラウザで VOICEVOX の声をまとめて作り、zip でダウンロードするスクリプト（TTS Quest を利用）。
 * 使い方：
 *   1. Chrome で https://audio2.tts.quest/ の任意のページを開く（同じ場所から音声を取得するため）
 *   2. 開発者ツールのコンソールで、このファイルの中身を貼り付け、
 *      最後に  await ttsQuestZip(LINES, 13, 'ants_narration.zip')  を実行
 *      LINES は `npm run voice:list -- <id> --json` の出力
 *   3. ダウンロードされた zip を `npm run voice:import -- <id> <zip>` で取り込む
 * 注意：TTS Quest は個人運営の無料サービス（低速版）。混んでいると待ち時間がある。
 * 話者ID：13 = 青山龍星（ノーマル）、3 = ずんだもん（ノーマル）
 */
/* eslint-disable */
async function ttsQuestZip(lines, speaker, zipName, log = console.log) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const files = [];
  for (const line of lines) {
    let json;
    for (let attempt = 0; attempt < 30; attempt++) {
      const res = await fetch(`https://api.tts.quest/v3/voicevox/synthesis?text=${encodeURIComponent(line.text)}&speaker=${speaker}`);
      json = await res.json();
      if (json.success) break;
      // 混雑時は retryAfter 秒待つ
      await sleep(((json.retryAfter ?? 3) + 0.5) * 1000);
    }
    if (!json || !json.success) throw new Error(`合成に失敗: ${line.id}`);
    const base = json.wavDownloadUrl.replace(/audio\.wav$/, '');
    for (let i = 0; i < 120; i++) {
      const st = await fetch(base + 'status.json').then((r) => r.json());
      if (st.isAudioReady) break;
      if (st.isAudioError) throw new Error(`音声エラー: ${line.id}`);
      await sleep(1000);
    }
    const wav = new Uint8Array(await fetch(base + 'audio.wav').then((r) => r.arrayBuffer()));
    files.push({name: `${line.id}.wav`, data: wav});
    log(`${line.id} ${wav.length}B`);
  }
  // ---- 無圧縮 zip を作る ----
  const crcTable = new Uint32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (d) => {
    let c = 0xffffffff;
    for (let i = 0; i < d.length; i++) c = crcTable[(c ^ d[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const enc = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, f.data.length, true);
    h.setUint32(22, f.data.length, true);
    h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, f.data.length, true);
    c.setUint32(24, f.data.length, true);
    c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + f.data.length;
  }
  const cdSize = central.reduce((s, p) => s + p.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, cdSize, true);
  e.setUint32(16, offset, true);
  const blob = new Blob([...parts, ...central, new Uint8Array(e.buffer)], {type: 'application/zip'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = zipName;
  document.body.appendChild(a);
  a.click();
  return {files: files.length, bytes: blob.size};
}
