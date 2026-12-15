import { NextResponse } from "next/server";
import { rateLimited } from "@/lib/fabrisia/session";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { estimateFromPrompt, type EstimateProduct } from "@/lib/fabrisia/project-estimate";

export const runtime = "nodejs";

// Captação pela Fabrisia pública: salva o visitante como lead no CRM
// (com aviso de novo lead para a equipe) e devolve o link do WhatsApp da
// Garcia Digital com a mensagem pronta, com nome e telefone do visitante.
export async function POST(req: Request) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || req.headers.get("x-real-ip") || "desconhecido";
  if (rateLimited(`publico-contato:${ip}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Muitos envios em pouco tempo. Aguarde um pouco." }, { status: 429 });
  }

  let body: { name?: unknown; phone?: unknown; interest?: unknown; consent?: unknown; contact_ref?: unknown; project_prompt?: unknown; source?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : "";
  const interest = typeof body.interest === "string" ? body.interest.trim().slice(0, 500) : "";
  const honeypot = typeof body.contact_ref === "string" ? body.contact_ref : "";
  const channel = ["status","google","grupo","instagram","qr","cartao"].includes(String(body.source ?? "")) ? String(body.source) : null;
  const leadSource = channel ? `Fabrisia - Apresentação (${channel})` : "Fabrisia - Apresentação";
  const projectPrompt = typeof body.project_prompt === "string" ? body.project_prompt.trim().slice(0, 6000) : "";

  if (body.consent !== true) {
    return NextResponse.json({ error: "É preciso autorizar o contato para deixar seus dados." }, { status: 400 });
  }
  if (name.length < 2) {
    return NextResponse.json({ error: "Informe seu nome." }, { status: 400 });
  }
  if (phone.replace(/\D/g, "").length < 10) {
    return NextResponse.json({ error: "Informe um telefone com DDD." }, { status: 400 });
  }

  const supabase = await createClient();
  const notes = projectPrompt
    ? `Contato pela Fabrisia na apresentação.${interest ? ` Interesse: ${interest}` : ""}\n\nPROMPT DO PROJETO ACEITO PELO CLIENTE — iniciar o projeto exatamente com este prompt:\n\n${projectPrompt}`
    : interest
      ? `Contato pela Fabrisia na apresentação. Interesse: ${interest}`
      : "Contato pela Fabrisia na apresentação.";
  let data: unknown = null;
  let error: unknown = null;
  if (projectPrompt) {
    // Valor estimado pelo catálogo ativo e lead já com responsável,
    // guardando o prompt completo para o projeto começar a partir dele.
    const { data: products } = await supabase.rpc("public_products");
    const estimated = estimateFromPrompt(projectPrompt, (products ?? []) as EstimateProduct[]);
    const res = await supabase.rpc("submit_lead_project", {
      p_name: name,
      p_phone: phone,
      p_message: notes,
      p_source: leadSource,
      p_estimated_value: estimated,
      p_hp: honeypot,
    });
    data = res.data;
    error = res.error;
    if (error) {
      // Migration ainda não aplicada: não perde o lead.
      const fallback = await supabase.rpc("submit_lead", {
        p_name: name, p_phone: phone, p_email: null, p_company: null, p_segment: null,
        p_message: notes, p_source: leadSource, p_hp: honeypot,
      });
      data = fallback.data;
      error = fallback.error;
    }
  } else {
    const res = await supabase.rpc("submit_lead", {
      p_name: name,
      p_phone: phone,
      p_email: null,
      p_company: null,
      p_segment: null,
      p_message: notes,
      p_source: leadSource,
      p_hp: honeypot,
    });
    data = res.data;
    error = res.error;
  }
  if (error || data === false) {
    return NextResponse.json({ error: "Não foi possível enviar agora. Tente novamente em instantes." }, { status: 502 });
  }

  // Mensagem pronta para chegar à Garcia Digital pelo WhatsApp, com nome e telefone.
  let wa: string | null = null;
  let companyPhone: string | null = null;
  try {
    const { data: company } = await supabase.rpc("public_company");
    companyPhone = (company as { phone?: string } | null)?.phone ?? null;
    const number = waNumber(companyPhone);
    if (number) {
      const resumo = interest ? ` Tenho interesse em: ${interest.slice(0, 300)}` : "";
      const promptMsg = projectPrompt
        ? " Montei o prompt do meu projeto com a Fabrisia, aceitei e ele ficou salvo no meu cadastro para o projeto começar a partir dele."
        : "";
      const msg = `Olá, Garcia Digital! Sou ${name}, meu telefone é ${phone}. Falei com a Fabrisia na apresentação e gostaria de conversar.${resumo}${promptMsg}`;
      wa = `https://wa.me/${number}?text=${encodeURIComponent(msg)}`;
    }
  } catch {
    // Lead já salvo; sem WhatsApp configurado, só não mostramos o botão.
  }

  void supabase.rpc("log_fabrisia_event", { p_event: "lead_criado", p_detail: null, p_channel: channel }).then(() => {}, () => {});
  return NextResponse.json({
    ok: "Recebemos seus dados! A Garcia Digital vai entrar em contato com você.",
    wa,
    companyPhone,
  });
}
