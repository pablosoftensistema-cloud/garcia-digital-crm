import { NextResponse } from "next/server";
import { rateLimited } from "@/lib/fabrisia/session";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";

export const runtime = "nodejs";

/**
 * Página do parceiro (item 99): visita anônima e lead indicado com
 * consentimento. Mesmas proteções das outras captações públicas:
 * origem do pedido, limite por IP, honeypot e consentimento.
 */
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

  let body: {
    action?: unknown; code?: unknown; name?: unknown; phone?: unknown;
    message?: unknown; consent?: unknown; contact_ref?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const code = typeof body.code === "string" ? body.code.trim().slice(0, 40) : "";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/i.test(code)) {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const supabase = await createClient();

  if (body.action === "visita") {
    if (rateLimited(`parceiro-visita:${ip}`, 30, 60 * 60 * 1000)) {
      return NextResponse.json({ ok: true });
    }
    await supabase.rpc("log_partner_visit", { p_code: code }).then(() => {}, () => {});
    void supabase
      .rpc("log_fabrisia_event", { p_event: "visita", p_detail: "parceiro", p_channel: "parceiro" })
      .then(() => {}, () => {});
    return NextResponse.json({ ok: true });
  }

  if (body.action !== "lead") {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  if (rateLimited(`parceiro-lead:${ip}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Muitos envios em pouco tempo. Aguarde um pouco." }, { status: 429 });
  }
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 1000) : "";
  const honeypot = typeof body.contact_ref === "string" ? body.contact_ref : "";

  if (body.consent !== true) {
    return NextResponse.json({ error: "É preciso autorizar o contato para deixar seus dados." }, { status: 400 });
  }
  if (name.length < 2) return NextResponse.json({ error: "Informe seu nome." }, { status: 400 });
  if (phone.replace(/\D/g, "").length < 10) {
    return NextResponse.json({ error: "Informe um telefone com DDD." }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("submit_partner_lead", {
    p_code: code,
    p_name: name,
    p_phone: phone,
    p_message: message || null,
    p_consent: true,
    p_hp: honeypot,
  });
  if (error || data === false) {
    return NextResponse.json({ error: "Não foi possível enviar agora. Tente novamente em instantes." }, { status: 502 });
  }

  let wa: string | null = null;
  try {
    const { data: company } = await supabase.rpc("public_company");
    const number = waNumber((company as { phone?: string } | null)?.phone);
    if (number) {
      const msg = `Olá, Garcia Digital! Sou ${name}, meu telefone é ${phone}. Cheguei por indicação de parceiro e quero conhecer o trabalho de vocês.`;
      wa = `https://wa.me/${number}?text=${encodeURIComponent(msg)}`;
    }
  } catch {
    // Lead já salvo; sem WhatsApp configurado, só não mostramos o botão.
  }

  void supabase
    .rpc("log_fabrisia_event", { p_event: "lead_criado", p_detail: "Parceiro", p_channel: "parceiro" })
    .then(() => {}, () => {});
  return NextResponse.json({ ok: "Recebemos seus dados!", wa });
}
