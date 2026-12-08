"use server";

import { createClient } from "@/lib/supabase/server";
import { text, type FormState } from "@/lib/form";

export async function submitContact(_prev: FormState, fd: FormData): Promise<FormState> {
  const name = text(fd, "name");
  const phone = text(fd, "phone");
  if (!name) return { error: "Informe seu nome." };
  if (!phone || phone.replace(/\D/g, "").length < 10) return { error: "Informe um telefone com DDD." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_lead", {
    p_name: name, p_phone: phone, p_email: text(fd, "email"), p_company: text(fd, "company"),
    p_segment: text(fd, "segment"), p_message: text(fd, "message"),
    p_source: text(fd, "origin") ?? "Site", p_hp: text(fd, "website"),
  });
  if (error || data === false) return { error: "Não foi possível enviar agora. Tente novamente em instantes." };
  return { ok: "Recebemos seus dados! Em breve entraremos em contato." };
}
