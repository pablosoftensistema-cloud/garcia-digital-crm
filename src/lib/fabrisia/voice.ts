import { cutAtSentence, plainText } from "./text";
import { cleanPcmTail, pcm16ToWav } from "./wav";
import { recordFabrisiaVoiceEvent, type FabrisiaVoiceChannel } from "./voice-events";

// Modelo e voz podem ser trocados pelas variáveis de ambiente, sem mexer no código.
// Vozes femininas suaves: Achernar (suave), Vindemiatrix (gentil), Sulafat (calorosa), Aoede (leve).
// A mesma voz e o mesmo tom são usados no CRM e na apresentação pública.
const MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts";
const VOICE = process.env.GEMINI_TTS_VOICE || "Achernar";
// Modelos 3.x leem o texto ao pé da letra e aceitam o estilo à parte; os 2.5 entendem a instrução no próprio texto.
const STYLE_META = "soft, gentle, warm and calm female voice, speaking Brazilian Portuguese";
const STYLE_PREFIX = "Fale em português do Brasil, com voz feminina suave, delicada e acolhedora, em ritmo calmo:";

export type VoiceResult =
  | { ok: true; wav: Buffer }
  | { ok: false; status: number; error: string };

// Cache curto por texto: frases repetidas (saudação, testes) não gastam
// cota do modelo de voz de novo.
const cache = new Map<string, { wav: Buffer; at: number }>();
const CACHE_TTL = 60 * 60 * 1000;

export async function generateFabrisiaVoice(
  rawText: string,
  channel: FabrisiaVoiceChannel = "crm",
): Promise<VoiceResult> {
  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!key) return { ok: false, status: 503, error: "Voz não configurada." };

  const text = cutAtSentence(plainText(rawText), 700);
  if (!text) return { ok: false, status: 400, error: "Sem texto." };

  const cached = cache.get(text);
  if (cached && Date.now() - cached.at < CACHE_TTL) return { ok: true, wav: cached.wav };

  // Uma nova tentativa automática em falha passageira, para a Fabrisia
  // não ficar sem voz (e nunca cair numa voz de robô de reserva).
  let res: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 700));
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: MODEL.includes("2.5")
              ? [{ text: `${STYLE_PREFIX} ${text}` }]
              : [{ text, speechMetadata: { style: STYLE_META } }],
          },
        ],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
        },
      }),
        signal: AbortSignal.timeout(25000),
      });
    } catch {
      // Sem resposta do provedor: conta como tentativa com erro (não é cota).
      await recordFabrisiaVoiceEvent(channel, "error", "network_or_timeout");
      res = null;
      continue;
    }
    if (res.ok || res.status < 500) break; // 429 é cota: repetir na hora só piora
  }
  if (!res) return { ok: false, status: 504, error: "A voz demorou para responder." };

  if (!res.ok) {
    const body = await res.text();
    console.error("[fabrisia] voz", res.status, body.slice(0, 300));
    const quota = res.status === 429 || /quota|resource_exhausted|rate.?limit/i.test(body);
    await recordFabrisiaVoiceEvent(
      channel,
      quota ? "quota_refused" : "error",
      quota ? "quota_429" : `http_${res.status}`,
    );
    return { ok: false, status: res.status === 429 ? 429 : 502, error: "Voz indisponível." };
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[];
  };
  const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
  if (!inline?.data) {
    await recordFabrisiaVoiceEvent(channel, "error", "no_audio");
    return { ok: false, status: 502, error: "Voz indisponível." };
  }

  const rate = Number(/rate=(\d+)/.exec(inline.mimeType ?? "")?.[1]) || 24000;
  const pcm = Buffer.from(inline.data, "base64");
  // Diagnóstico do final do áudio (sem conteúdo da fala): ajuda a medir
  // onde termina a voz e onde começa o ruído que o modelo deixa no fim.
  try {
    const samples = Math.floor(pcm.length / 2);
    const win = Math.max(1, Math.round(rate * 0.05));
    const rows: string[] = [];
    for (let start = Math.max(0, samples - win * 20); start < samples; start += win) {
      const end = Math.min(samples, start + win);
      let sum = 0;
      let peak = 0;
      let crossings = 0;
      let prev = 0;
      for (let i = start; i < end; i++) {
        const v = pcm.readInt16LE(i * 2) / 32768;
        sum += v * v;
        peak = Math.max(peak, Math.abs(v));
        if (i > start && ((prev < 0 && v >= 0) || (prev >= 0 && v < 0))) crossings++;
        prev = v;
      }
      const rms = Math.sqrt(sum / Math.max(1, end - start));
      rows.push(
        `${(start / rate).toFixed(2)}s rms=${rms.toFixed(4)} pico=${peak.toFixed(3)} zcr=${Math.round(crossings / 0.05)}`,
      );
    }
    console.info(`[fabrisia] audio dur=${(samples / rate).toFixed(2)}s rate=${rate} fim: ${rows.join(" | ")}`);
  } catch {
    /* diagnóstico nunca pode quebrar a voz */
  }
  const cleaned = cleanPcmTail(pcm, rate);
  console.info(
    `[fabrisia] audio limpo dur=${(cleaned.length / 2 / rate).toFixed(2)}s (original ${(pcm.length / 2 / rate).toFixed(2)}s)`,
  );
  const wav = pcm16ToWav(cleaned, rate, 1);
  if (cache.size >= 50) cache.delete(cache.keys().next().value as string);
  cache.set(text, { wav, at: Date.now() });
  await recordFabrisiaVoiceEvent(channel, "success");
  return { ok: true, wav };
}
