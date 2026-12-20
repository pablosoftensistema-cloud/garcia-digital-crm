import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { rateLimited } from "@/lib/fabrisia/session";
import { createClient } from "@/lib/supabase/server";
import { isValidCpf, onlyDigits } from "@/lib/cpf";

export const runtime = "nodejs";

// Assinatura pública de contrato pelo celular: recebe nome, CPF validado,
// selfie, assinatura desenhada e consentimento; calcula o hash do documento
// e grava tudo pela RPC submit_signature (token de uso único).
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ ok: false, error: "Pedido inválido." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ ok: false, error: "Pedido inválido." }, { status: 403 });
    }
  }

  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || req.headers.get("x-real-ip") || "desconhecido";
  if (rateLimited(`assinatura:${ip}`, 10, 60 * 60 * 1000)) {
    return NextResponse.json(
      { ok: false, error: "Muitas tentativas em pouco tempo. Aguarde um pouco." },
      { status: 429 },
    );
  }

  let body: { name?: unknown; document?: unknown; signature?: unknown; selfie?: unknown; consent?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Pedido inválido." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 160) : "";
  const document = typeof body.document === "string" ? onlyDigits(body.document) : "";
  const signature = typeof body.signature === "string" ? body.signature : "";
  const selfie = typeof body.selfie === "string" ? body.selfie : "";
  const consent = typeof body.consent === "string" ? body.consent.trim().slice(0, 1000) : "";

  if (name.length < 3) {
    return NextResponse.json({ ok: false, error: "Informe seu nome completo." }, { status: 400 });
  }
  if (!isValidCpf(document)) {
    return NextResponse.json({ ok: false, error: "CPF inválido. Confira os números digitados." }, { status: 400 });
  }
  if (!signature.startsWith("data:image/png;base64,") || signature.length > 600_000) {
    return NextResponse.json({ ok: false, error: "Assinatura inválida. Desenhe sua assinatura na tela." }, { status: 400 });
  }
  if (
    !(selfie.startsWith("data:image/jpeg;base64,") || selfie.startsWith("data:image/png;base64,")) ||
    selfie.length > 1_500_000
  ) {
    return NextResponse.json({ ok: false, error: "Selfie inválida. Tire uma foto do seu rosto." }, { status: 400 });
  }
  if (consent.length < 10) {
    return NextResponse.json({ ok: false, error: "É preciso concordar com a assinatura eletrônica." }, { status: 400 });
  }

  const supabase = await createClient();

  // Snapshot do contrato para o hash de evidência (sem dados sensíveis).
  const { data: linkData } = await supabase.rpc("public_signature_link", { p_token: token });
  const link = (linkData ?? null) as Record<string, unknown> | null;
  if (!link) {
    return NextResponse.json({ ok: false, error: "Link inválido." }, { status: 404 });
  }
  if (link.used) {
    return NextResponse.json({ ok: false, error: "Este link já foi usado para assinar." }, { status: 409 });
  }
  if (link.expired) {
    return NextResponse.json({ ok: false, error: "Este link expirou. Peça um novo link à Garcia Digital." }, { status: 410 });
  }

  const timestamp = new Date().toISOString();
  const hash = createHash("sha256")
    .update(JSON.stringify({ link, name, document, timestamp }))
    .digest("hex");

  const { data, error } = await supabase.rpc("submit_signature", {
    p_token: token,
    p_name: name,
    p_document: document,
    p_signature: signature,
    p_selfie: selfie,
    p_consent: consent,
    p_ip: ip,
    p_user_agent: req.headers.get("user-agent") ?? "",
    p_hash: hash,
  });

  const result = (data ?? null) as { ok?: boolean; error?: string; signed_at?: string } | null;
  if (error || !result?.ok) {
    return NextResponse.json(
      { ok: false, error: result?.error || "Não foi possível assinar agora. Tente novamente em instantes." },
      { status: result?.error ? 400 : 502 },
    );
  }

  return NextResponse.json({ ok: true, signed_at: result.signed_at ?? timestamp });
}
