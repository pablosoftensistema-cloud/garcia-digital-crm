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
  const peak: number[] = new Array(windows).fill(0);
  const crossings: number[] = new Array(windows).fill(0);

  let peakRms = 0;
  for (let w = 0; w < windows; w++) {
    const start = w * windowSize;
    const end = Math.min(samples, start + windowSize);
    let sum = 0;
    let prev = 0;
    for (let i = start; i < end; i++) {
      const v = sample(i);
      sum += v * v;
      if (Math.abs(v) > peak[w]) peak[w] = Math.abs(v);
      if (i > start && ((prev < 0 && v >= 0) || (prev >= 0 && v < 0))) crossings[w]++;
      prev = v;
    }
    rms[w] = Math.sqrt(sum / Math.max(1, end - start));
    if (rms[w] > peakRms) peakRms = rms[w];
  }

  // Estouro final do modelo (medido em produção em 2026-12-12): depois que a
  // fala termina, nos últimos ~0,2 s o volume explode de repente até saturar
  // (pico 1,0 e RMS várias vezes maior que o trecho anterior). É esse o
  // ruído no final da frase. Detecta o início do estouro e corta antes dele,
  // sem tocar na fala. Um final de frase naturalmente alto não dispara aqui,
  // porque o trecho anterior também já vem alto.
  for (let w = Math.max(30, windows - 60); w < windows; w++) {
    if (peak[w] < 0.95 || rms[w] < 0.18) continue;
    const before = rms.slice(Math.max(0, w - 15), w).sort((a, b) => a - b);
    const medianBefore = before[Math.floor(before.length / 2)] ?? 0;
    if (rms[w] < medianBefore * 2.2) continue;
    const rest = rms.slice(w);
    const restAvg = rest.reduce((a, b) => a + b, 0) / rest.length;
    if (restAvg < 0.15) continue;
    const cutSample = Math.max(0, w * windowSize - Math.round(sampleRate * 0.02));
    return cleanPcmTail(Buffer.from(pcm.subarray(0, cutSample * 2)), sampleRate);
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

  // Última janela de fala forte. Depois dela só pode existir o decaimento
  // natural da última palavra; chiado, sopro ou estalo colado no final fica
  // fora desse trecho e é apagado, sem filtrar a fala em si.
  const strongThreshold = Math.max(0.04, peakRms * 0.18);
  let lastStrong = lastSpeech;
  while (lastStrong > 0 && rms[lastStrong] < strongThreshold) lastStrong--;

  // Se depois da fala forte ainda houver voz de verdade (trecho suave e
  // grave, como o fim de uma palavra), preserva até o fim dela. Se só
  // houver chiado agudo, sopro ou estalo, corta logo após o decaimento.
  // Só preserva um final longo se ele for voz sustentada de verdade:
  // várias janelas seguidas, com energia relevante e timbre grave.
  // Sopro, chiado ou ronco fraco no final não conta como voz.
  let tailHasVoice = false;
  let sustained = 0;
  for (let w = lastStrong + 15; w <= lastSpeech; w++) {
    const zcr = crossings[w] / 0.01;
    const click = peak[w] > 0.2 && peak[w] / Math.max(rms[w], 0.0001) > 10;
    const voiceLike = rms[w] >= Math.max(0.02, peakRms * 0.08) && zcr <= 3500 && !click;
    sustained = voiceLike ? sustained + 1 : 0;
    if (sustained >= 10) tailHasVoice = true;
  }
  const keep = Math.min(
    samples,
    tailHasVoice
      ? (lastSpeech + 1) * windowSize + Math.round(sampleRate * 0.08)
      : (lastStrong + 1) * windowSize + Math.round(sampleRate * 0.14),
  );
  const out = Buffer.from(pcm.subarray(0, keep * 2));

  // Porta de ruído só no trecho final: janelas fracas e muito agudas
  // (chiado/sopro) ou com um pico isolado (estalo) depois da fala forte
  // são zeradas com transição suave entre janelas vizinhas.
  const gateStart = Math.max(0, Math.floor(keep / windowSize) - 100);
  for (let w = gateStart; w < windows && w * windowSize < keep; w++) {
    if (w <= lastStrong + 5) continue;
    const zcr = crossings[w] / 0.01;
    const hiss =
      (rms[w] < Math.max(0.012, peakRms * 0.06) && zcr > 3500) ||
      (w > lastStrong + 8 && rms[w] < Math.max(0.015, peakRms * 0.12));
    const click = peak[w] > 0.2 && peak[w] / Math.max(rms[w], 0.0001) > 10;
    if (!hiss && !click) continue;
    const start = w * windowSize;
    const end = Math.min(keep, start + windowSize);
    for (let i = start; i < end; i++) {
      const edge = Math.min(i - start, end - 1 - i, 24) / 24;
      const gain = Math.max(0, Math.min(1, edge));
      out.writeInt16LE(Math.round(out.readInt16LE(i * 2) * (1 - gain)), i * 2);
    }
  }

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
