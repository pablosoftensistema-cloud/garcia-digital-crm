import { NextResponse } from "next/server";
import { getFabrisiaUser, rateLimited } from "@/lib/fabrisia/session";
import { cutAtSentence, plainText } from "@/lib/fabrisia/text";
import { cleanPcmTail, pcm16ToWav } from "@/lib/fabrisia/wav";

export const runtime = "nodejs";
export const maxDuration = 30;

// Modelo e voz podem ser trocados pelas variáveis de ambiente, sem mexer no código.
// Vozes femininas suaves: Achernar (suave), Vindemiatrix (gentil), Sulafat (calorosa), Aoede (leve).
const MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts";
const VOICE = process.env.GEMINI_TTS_VOICE || "Achernar";
// Modelos 3.x leem o texto ao pé da letra e aceitam o estilo à parte; os 2.5 entendem a instrução no próprio texto.
const STYLE_META = "soft, gentle, warm and calm female voice, speaking Brazilian Portuguese";
const STYLE_PREFIX = "Fale em português do Brasil, com voz feminina suave, delicada e acolhedora, em ritmo calmo:";

export async function POST(req: Request) {
  const user = await getFabrisiaUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  if (rateLimited(`voz:${user.id}`, 40, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Limite de voz atingido. Aguarde alguns minutos." }, { status: 429 });
  }

  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "Voz não configurada." }, { status: 503 });

  let text = "";
  try {
    const body = (await req.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text : "";
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  text = cutAtSentence(plainText(text), 700);
  if (!text) return NextResponse.json({ error: "Sem texto." }, { status: 400 });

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
    return NextResponse.json({ error: "A voz demorou para responder." }, { status: 504 });
  }

  if (!res.ok) {
    console.error("[fabrisia] voz", res.status, (await res.text()).slice(0, 300));
    return NextResponse.json({ error: "Voz indisponível." }, { status: res.status === 429 ? 429 : 502 });
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[];
  };
  const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
  if (!inline?.data) return NextResponse.json({ error: "Voz indisponível." }, { status: 502 });

  const rate = Number(/rate=(\d+)/.exec(inline.mimeType ?? "")?.[1]) || 24000;
  const wav = pcm16ToWav(cleanPcmTail(Buffer.from(inline.data, "base64"), rate), rate, 1);

  return new Response(new Uint8Array(wav), {
    headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
  });
}
