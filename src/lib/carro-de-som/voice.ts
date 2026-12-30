import { cutAtSentence, plainText } from "@/lib/fabrisia/text";
import { cleanPcmTail, pcm16ToWav } from "@/lib/fabrisia/wav";

/**
 * Voz do locutor do Carro de Som Digital, gerada pelo servidor com o
 * mesmo mecanismo (e a mesma chave/cota gratuita) da voz da Fabrisia —
 * Pablo achou a voz do navegador ruim em 29/12/2026 e pediu para
 * trocar. A voz e o tom da Fabrisia NÃO mudam: aqui é outra voz,
 * masculina e animada, de locutor de carro de som.
 *
 * Proteção da cota (que já estoura às vezes na Fabrisia): cache de 1h
 * por roteiro, texto curto, uma tentativa só (429 não repete) e limite
 * apertado por IP na rota. Se a cota recusar, a página cai para a voz
 * do aparelho. Sem faturamento pago.
 */
const MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts";
// Vozes masculinas do Gemini: Fenrir (animada), Charon (firme),
// Algenib (rouca), Orus (firme), Puck (animada).
const VOICE = process.env.CARRO_DE_SOM_TTS_VOICE || "Fenrir";
const STYLE_META =
  "energetic, loud and cheerful male street-announcer voice, like a Brazilian sound-car announcer, speaking Brazilian Portuguese with excitement and clear pauses";
const STYLE_PREFIX =
  "Fale em português do Brasil, com voz masculina animada de locutor de carro de som, bem empolgada e com pausas claras:";

export type LocutorVoiceResult =
  | { ok: true; wav: Buffer }
  | { ok: false; status: number; error: string };

const cache = new Map<string, { wav: Buffer; at: number }>();
const CACHE_TTL = 60 * 60 * 1000;

export async function generateLocutorVoice(rawText: string): Promise<LocutorVoiceResult> {
  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!key) return { ok: false, status: 503, error: "Voz não configurada." };

  const text = cutAtSentence(plainText(rawText), 500);
  if (!text) return { ok: false, status: 400, error: "Sem texto." };

  const cached = cache.get(text);
  if (cached && Date.now() - cached.at < CACHE_TTL) return { ok: true, wav: cached.wav };

  let res: Response;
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
    return { ok: false, status: 504, error: "A voz demorou para responder." };
  }

  if (!res.ok) {
    // 429 é cota: não repete, a página usa a voz do aparelho.
    console.error("[carro-de-som] voz", res.status);
    return { ok: false, status: res.status === 429 ? 429 : 502, error: "Voz indisponível." };
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[];
  };
  const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
  if (!inline?.data) return { ok: false, status: 502, error: "Voz indisponível." };

  const rate = Number(/rate=(\d+)/.exec(inline.mimeType ?? "")?.[1]) || 24000;
  const pcm = Buffer.from(inline.data, "base64");
  const wav = pcm16ToWav(cleanPcmTail(pcm, rate), rate, 1);
  if (cache.size >= 50) cache.delete(cache.keys().next().value as string);
  cache.set(text, { wav, at: Date.now() });
  return { ok: true, wav };
}
