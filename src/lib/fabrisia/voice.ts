import { cutAtSentence, plainText } from "./text";
import { cleanPcmTail, pcm16ToWav } from "./wav";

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

export async function generateFabrisiaVoice(rawText: string): Promise<VoiceResult> {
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
      res = null;
      continue;
    }
    if (res.ok || res.status < 500) break; // 429 é cota: repetir na hora só piora
  }
  if (!res) return { ok: false, status: 504, error: "A voz demorou para responder." };

  if (!res.ok) {
    console.error("[fabrisia] voz", res.status, (await res.text()).slice(0, 300));
    return { ok: false, status: res.status === 429 ? 429 : 502, error: "Voz indisponível." };
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[];
  };
  const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
  if (!inline?.data) return { ok: false, status: 502, error: "Voz indisponível." };

  const rate = Number(/rate=(\d+)/.exec(inline.mimeType ?? "")?.[1]) || 24000;
  const wav = pcm16ToWav(cleanPcmTail(Buffer.from(inline.data, "base64"), rate), rate, 1);
  if (cache.size >= 50) cache.delete(cache.keys().next().value as string);
  cache.set(text, { wav, at: Date.now() });
  return { ok: true, wav };
}
