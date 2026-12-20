import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

/** Verificação do webhook pela Meta (hub.challenge). */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const expected = process.env.META_WEBHOOK_VERIFY_TOKEN;
  if (
    expected &&
    params.get("hub.mode") === "subscribe" &&
    params.get("hub.verify_token") === expected
  ) {
    return new NextResponse(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

/**
 * Notificações da Meta (mensagens/comentários). Estrutura pronta: valida a
 * assinatura quando há segredo e responde 200 sem guardar payload sensível.
 * O processamento entra com a IA paga, na implantação do primeiro cliente.
 */
export async function POST(request: NextRequest) {
  const body = await request.text();
  const secret = process.env.META_APP_SECRET;
  const signature = request.headers.get("x-hub-signature-256");
  if (secret && signature) {
    const expected =
      "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }
  return NextResponse.json({ ok: true });
}
