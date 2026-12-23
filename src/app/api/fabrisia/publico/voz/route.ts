import { NextResponse } from "next/server";
import { rateLimited } from "@/lib/fabrisia/session";
import { generateFabrisiaVoice } from "@/lib/fabrisia/voice";

export const runtime = "nodejs";
export const maxDuration = 30;

// Voz pública da Fabrisia na apresentação: mesma voz e mesmo tom do CRM,
// sem login, com limite por IP para proteger a cota do Gemini contra abuso.
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ error: "Pedido inválido." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Pedido inválido." }, { status: 403 });
    }
  }

  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || req.headers.get("x-real-ip") || "desconhecido";
  if (rateLimited(`publico-voz:${ip}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Limite de voz atingido. Aguarde alguns minutos." }, { status: 429 });
  }

  let text = "";
  try {
    const body = (await req.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text.slice(0, 1000) : "";
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const result = await generateFabrisiaVoice(text, "publico");
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });

  return new Response(new Uint8Array(result.wav), {
    headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
  });
}
