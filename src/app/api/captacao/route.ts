import { NextResponse } from "next/server";
import { rateLimited } from "@/lib/fabrisia/session";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { parseChannel } from "@/lib/channel";

export const runtime = "nodejs";

// Captação pública do checklist (item 7), do modo feira/evento (item 94)
// e do botão "Quero minha prévia" da demonstração (item 8 das 12 ideias):
// nome + WhatsApp com consentimento viram lead no CRM, com origem própria.
// Proteções iguais às da captação da Fabrisia: origem do pedido, limite por
// IP, honeypot e consentimento obrigatório.
const ORIGINS: Record<string, { source: string; channel: string; note: string }> = {
  checklist: {
    source: "Checklist - Pronto para vender online",
    channel: "apresentacao",
    note: "Pediu o checklist gratuito “Seu negócio está pronto para vender online?”.",
  },
  feira: {
    source: "Feira/Evento",
    channel: "qr",
    note: "Deixou contato pelo modo feira/evento (QR Code).",
  },
  previa: {
    source: "Quero minha prévia (demonstração)",
    channel: "demonstracao",
    note: "Pediu a prévia do negócio pelo botão “Quero minha prévia” da demonstração.",
  },
};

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
  if (rateLimited(`captacao:${ip}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Muitos envios em pouco tempo. Aguarde um pouco." }, { status: 429 });
  }

  let body: { name?: unknown; phone?: unknown; company?: unknown; segment?: unknown; interest?: unknown; consent?: unknown; contact_ref?: unknown; origin?: unknown; channel?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const base = ORIGINS[String(body.origin ?? "")];
  if (!base) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  // Item 92: canal ?o= da página (ex.: checklist aberto pelo link do
  // Google) tem prioridade sobre o canal padrão da captação.
  const channel = parseChannel(typeof body.channel === "string" ? body.channel : null);
  const cfg = channel
    ? { ...base, channel, source: `${base.source} (${channel})` }
    : base;
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : "";
  const interest = typeof body.interest === "string" ? body.interest.trim().slice(0, 300) : "";
  // Item 8: nome do negócio e segmento são opcionais (formulário da prévia);
  // quando vêm, entram nos campos próprios do lead, nunca inventados.
  const company = typeof body.company === "string" ? body.company.trim().slice(0, 120) : "";
  const segment = typeof body.segment === "string" ? body.segment.trim().slice(0, 80) : "";
  const honeypot = typeof body.contact_ref === "string" ? body.contact_ref : "";

  if (body.consent !== true) {
    return NextResponse.json({ error: "É preciso autorizar o contato para deixar seus dados." }, { status: 400 });
  }
  if (name.length < 2) return NextResponse.json({ error: "Informe seu nome." }, { status: 400 });
  if (phone.replace(/\D/g, "").length < 10) {
    return NextResponse.json({ error: "Informe um telefone com DDD." }, { status: 400 });
  }

  const supabase = await createClient();
  const notes = interest ? `${cfg.note} Interesse: ${interest}` : cfg.note;
  const { data, error } = await supabase.rpc("submit_lead", {
    p_name: name,
    p_phone: phone,
    p_email: null,
    p_company: company || null,
    p_segment: segment || null,
    p_message: notes,
    p_source: cfg.source,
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
      const msg = `Olá, Garcia Digital! Sou ${name}, meu telefone é ${phone}. ${cfg.note}`;
      wa = `https://wa.me/${number}?text=${encodeURIComponent(msg)}`;
    }
  } catch {
    // Lead já salvo; sem WhatsApp configurado, só não mostramos o botão.
  }

  void supabase
    .rpc("log_fabrisia_event", { p_event: "lead_criado", p_detail: cfg.source, p_channel: cfg.channel })
    .then(() => {}, () => {});
  return NextResponse.json({ ok: "Recebemos seus dados!", wa });
}
