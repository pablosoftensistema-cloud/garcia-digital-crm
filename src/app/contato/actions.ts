"use server";

import { createClient } from "@/lib/supabase/server";
import { text, type FormState } from "@/lib/form";
import { waNumber } from "@/lib/contacts";
import { channelLabel, parseChannel } from "@/lib/channel";

export type ContactState = (NonNullable<FormState> & { wa?: string }) | undefined;

export async function submitContact(_prev: ContactState, fd: FormData): Promise<ContactState> {
  const name = text(fd, "name");
  const phone = text(fd, "phone");
  if (!name) return { error: "Informe seu nome." };
  if (!phone || phone.replace(/\D/g, "").length < 10) return { error: "Informe um telefone com DDD." };

  const supabase = await createClient();
  // Item 92: canal validado no servidor; a origem do lead carrega o
  // canal entre parênteses e o trigger da migration 0017 preenche
  // leads.channel para o ranking mensal.
  const channel = parseChannel(text(fd, "channel"));
  const origin = channel ? channelLabel(channel) : (text(fd, "origin") ?? "Site");
  const source = channel ? `Contato (${channel})` : origin;
  const message = text(fd, "message");
  const { data, error } = await supabase.rpc("submit_lead", {
    p_name: name, p_phone: phone, p_email: text(fd, "email"), p_company: text(fd, "company"),
    p_segment: text(fd, "segment"), p_message: message, p_source: source, p_hp: text(fd, "contact_ref"),
  });
  if (error || data === false) return { error: "Não foi possível enviar agora. Tente novamente em instantes." };
  void supabase
    .rpc("log_fabrisia_event", { p_event: "lead_criado", p_detail: "Contato", p_channel: channel })
    .then(() => {}, () => {});

  // Link do WhatsApp da empresa, com a mensagem já escrita (o cliente só precisa tocar em "enviar")
  let wa: string | undefined;
  try {
    const { data: company } = await supabase.rpc("public_company");
    const number = waNumber((company as { phone?: string } | null)?.phone);
    if (number) {
      const resumo = message ? ` Resumo do que preciso: ${message.slice(0, 300)}` : "";
      const msg = `Olá, Garcia Digital! Sou ${name} e acabei de pedir um orçamento pelo ${origin}.${resumo}`;
      wa = `https://wa.me/${number}?text=${encodeURIComponent(msg)}`;
    }
  } catch {
    // sem WhatsApp configurado: o pedido já foi salvo, só não mostramos o botão
  }
  return { ok: "Recebemos seus dados! Em breve entraremos em contato.", wa };
}
