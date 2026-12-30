import { NextResponse } from "next/server";
import { generateLocutorVoice } from "@/lib/carro-de-som/voice";
import { rateLimited } from "@/lib/fabrisia/session";

export const runtime = "nodejs";
export const maxDuration = 30;

// Prévia pública do Carro de Som Digital: voz de locutor gerada pelo
// servidor, sem login. Limite apertado por IP (5 em 10 min) para
// proteger a cota gratuita compartilhada com a Fabrisia; se recusar,
// a página cai para a voz do aparelho do visitante.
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
  if (rateLimited(`carro-de-som-voz:${ip}`, 5, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Limite de voz atingido. Aguarde alguns minutos." }, { status: 429 });
  }

  let text = "";
  try {
    const body = (await req.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text.slice(0, 600) : "";
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const result = await generateLocutorVoice(text);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });

  return new Response(new Uint8Array(result.wav), {
    headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
  });
}
