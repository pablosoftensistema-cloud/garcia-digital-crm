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
 * Limpa o final do áudio: o modelo de voz às vezes deixa um estalo ou ruído na última fração
 * de segundo. Corta uma sobra mínima, faz o som sumir suavemente e acrescenta um instante de silêncio.
 */
export function cleanPcmTail(pcm: Buffer, sampleRate = 24000): Buffer {
  const even = pcm.length - (pcm.length % 2);
  const samples = Math.floor(even / 2);
  const cut = Math.min(Math.round(sampleRate * 0.03), Math.floor(samples / 4));
  const keep = samples - cut;
  const fade = Math.min(Math.round(sampleRate * 0.08), keep);

  const out = Buffer.from(pcm.subarray(0, keep * 2));
  for (let i = 0; i < fade; i++) {
    const idx = keep - fade + i;
    const gain = 1 - (i + 1) / fade;
    out.writeInt16LE(Math.round(out.readInt16LE(idx * 2) * gain), idx * 2);
  }
  const silence = Buffer.alloc(Math.round(sampleRate * 0.12) * 2);
  return Buffer.concat([out, silence]);
}
