import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { storeInstagramWebhookEvents } from "@/lib/instagram-agent-webhook";

export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Verificação do webhook pela Meta (hub.challenge). */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const expected = process.env.META_WEBHOOK_VERIFY_TOKEN;
  const received = params.get("hub.verify_token");
  if (
    expected &&
    received &&
    params.get("hub.mode") === "subscribe" &&
    safeEqual(received, expected)
  ) {
    return new NextResponse(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

/**
 * Notificações da Meta (mensagens/comentários). Valida a assinatura, guarda
 * o evento para conferência no CRM e responde 200. Resposta automática e IA
 * entram depois; esta etapa prova o recebimento real.
 */
export async function POST(request: NextRequest) {
  const body = await request.text();
  const secret = process.env.META_APP_SECRET;
  const signature = request.headers.get("x-hub-signature-256");
  if (!secret) {
    console.error("instagram webhook: META_APP_SECRET não configurado");
    return new NextResponse("Webhook not configured", { status: 503 });
  }
  const expected =
    "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  if (!signature || !safeEqual(signature, expected)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return new NextResponse("Bad Request", { status: 400 });
  }

  const result = await storeInstagramWebhookEvents(payload);
  if (!result.ok) {
    // 500 faz a Meta tentar de novo; o detalhe fica só no log seguro.
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true, stored: result.stored });
}
