/** Empacota áudio PCM 16 bits (mono) em WAV para o navegador tocar. */
export function pcm16ToWav(pcm: Buffer, sampleRate = 24000, channels = 1): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * channels * 2, 28);
  header.writeUInt16LE(channels * 2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/**
 * Limpa o final do áudio sem tocar na voz nem no tom: o modelo de voz às vezes
 * deixa um estalo, sopro ou ruído depois que a fala termina. A limpeza só atua
 * depois da última fala detectada:
 * - procura, em janelas de 10 ms, onde a fala realmente termina;
 * - se houver um trecho quieto e depois um ruído isolado, corta antes do ruído;
 * - apara o silêncio/ruído de fundo do final, mantendo uma pequena sobra;
 * - faz o som sumir suavemente nos últimos milissegundos e acrescenta silêncio.
 * A fala em si não é filtrada, equalizada nem alterada.
 */
export function cleanPcmTail(pcm: Buffer, sampleRate = 24000): Buffer {
  const even = pcm.length - (pcm.length % 2);
  const samples = Math.floor(even / 2);
  if (samples === 0) return Buffer.alloc(0);

  const sample = (i: number) => pcm.readInt16LE(i * 2) / 32768;
  const windowSize = Math.max(1, Math.round(sampleRate * 0.01)); // 10 ms
  const windows = Math.ceil(samples / windowSize);
  const rms: number[] = new Array(windows).fill(0);

  let peakRms = 0;
  for (let w = 0; w < windows; w++) {
    const start = w * windowSize;
    const end = Math.min(samples, start + windowSize);
    let sum = 0;
    for (let i = start; i < end; i++) {
      const v = sample(i);
      sum += v * v;
    }
    rms[w] = Math.sqrt(sum / Math.max(1, end - start));
    if (rms[w] > peakRms) peakRms = rms[w];
  }

  // Limiar de fala: baixo o bastante para preservar o fim suave das palavras,
  // alto o bastante para ficar acima do ruído de fundo do modelo.
  const threshold = Math.max(0.0035, peakRms * 0.025);
  const isSpeech = rms.map((v) => v >= threshold);

  // Segmentos de fala separados por trechos quietos. Um segmento curto no
  // final, depois de uma pausa longa, é o ruído que o modelo deixa ao terminar
  // (a fala de verdade já tinha acabado antes da pausa).
  type Segment = { start: number; end: number };
  const segments: Segment[] = [];
  for (let w = 0; w < windows; w++) {
    if (!isSpeech[w]) continue;
    const last = segments[segments.length - 1];
    if (last && w - last.end <= 3) last.end = w;
    else segments.push({ start: w, end: w });
  }
  while (segments.length > 1) {
    const last = segments[segments.length - 1];
    const prev = segments[segments.length - 2];
    const gapWindows = last.start - prev.end - 1;
    const lengthWindows = last.end - last.start + 1;
    if (gapWindows >= 20 && lengthWindows <= 15) segments.pop();
    else break;
  }
  const lastSpeech = segments.length ? segments[segments.length - 1].end : windows - 1;

  // Mantém 80 ms depois da última fala, para não cortar a respiração final.
  const keep = Math.min(samples, (lastSpeech + 1) * windowSize + Math.round(sampleRate * 0.08));
  const out = Buffer.from(pcm.subarray(0, keep * 2));

  // Fade-out curto com curva suave só no trecho final, para não dar clique.
  const fade = Math.min(Math.round(sampleRate * 0.05), keep);
  for (let i = 0; i < fade; i++) {
    const idx = keep - fade + i;
    const t = (i + 1) / fade;
    const gain = 0.5 * (1 + Math.cos(Math.PI * t));
    out.writeInt16LE(Math.round(out.readInt16LE(idx * 2) * gain), idx * 2);
  }

  const silence = Buffer.alloc(Math.round(sampleRate * 0.12) * 2);
  return Buffer.concat([out, silence]);
}
