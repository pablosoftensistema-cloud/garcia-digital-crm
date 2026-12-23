import { NextResponse } from "next/server";
import { getFabrisiaUser, rateLimited } from "@/lib/fabrisia/session";
import { generateFabrisiaVoice } from "@/lib/fabrisia/voice";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const user = await getFabrisiaUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  if (rateLimited(`voz:${user.id}`, 40, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Limite de voz atingido. Aguarde alguns minutos." }, { status: 429 });
  }

  let text = "";
  try {
    const body = (await req.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text : "";
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const result = await generateFabrisiaVoice(text, "crm");
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });

  return new Response(new Uint8Array(result.wav), {
    headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
  });
}
