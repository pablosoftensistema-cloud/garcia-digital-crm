"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireProfile } from "@/lib/auth";
import { STAGES } from "./constants";

export type FormState = { error?: string; ok?: string } | undefined;

const text = (fd: FormData, key: string) => {
  const v = String(fd.get(key) ?? "").trim();
  return v === "" ? null : v;
};

async function requireStaff() {
  const profile = await requireProfile();
  if (profile.role === "client") redirect("/portal");
  return profile;
}

export async function saveLead(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();

  const name = text(fd, "name");
  if (!name) return { error: "Informe o nome do contato." };

  let estimated: number | null = null;
  const rawValue = text(fd, "estimated_value");
  if (rawValue) {
    estimated = Number(rawValue.replace(/\./g, "").replace(",", "."));
    if (Number.isNaN(estimated) || estimated < 0) return { error: "Valor estimado inválido. Exemplo: 2500,00" };
  }

  const stage = String(fd.get("stage"));
  const payload = {
    name,
    company: text(fd, "company"),
    business_segment: text(fd, "business_segment"),
    proprietor_name: text(fd, "proprietor_name"),
    email: text(fd, "email"),
    phone: text(fd, "phone"),
    source: text(fd, "source"),
    owner_id: text(fd, "owner_id"),
    stage: STAGES.some((s) => s.value === stage) ? stage : "new",
    estimated_value: estimated,
    notes: text(fd, "notes"),
  };

  const supabase = await createClient();

  // Aviso de duplicidade: mesmo telefone em outro lead.
  const phoneDigits = (payload.phone ?? "").replace(/\D/g, "");
  if (phoneDigits.length >= 10) {
    const { data: others } = await supabase
      .from("leads")
      .select("id, name, company, phone")
      .not("phone", "is", null)
      .limit(500);
    const dup = (others ?? []).find(
      (o) => o.id !== id && String(o.phone).replace(/\D/g, "") === phoneDigits,
    );
    if (dup) {
      return {
        error: `Já existe um lead com esse telefone: ${dup.company ?? dup.name}. Abra o lead existente em vez de duplicar.`,
      };
    }
  }

  let leadId = id;
  if (id) {
    const { error } = await supabase.from("leads").update(payload).eq("id", id);
    if (error) return { error: "Não foi possível salvar. Tente novamente." };
  } else {
    const { data, error } = await supabase.from("leads").insert(payload).select("id").single();
    if (error) return { error: "Não foi possível salvar. Tente novamente." };
    leadId = data.id;
  }

  revalidatePath("/leads");
  redirect(`/leads/${leadId}`);
}

export async function changeStage(leadId: string, fd: FormData) {
  const profile = await requireStaff();
  const stage = String(fd.get("stage"));
  if (!STAGES.some((s) => s.value === stage)) return;

  const supabase = await createClient();
  const { data: before } = await supabase.from("leads").select("stage").eq("id", leadId).single();
  if (!before || before.stage === stage) return;

  await supabase.from("leads").update({ stage }).eq("id", leadId);
  const label = STAGES.find((s) => s.value === stage)!.label;
  await supabase.from("interactions").insert({
    lead_id: leadId, kind: "note", summary: `Estágio alterado para "${label}".`, created_by: profile.id,
  });
  revalidatePath("/leads");
  revalidatePath(`/leads/${leadId}`);
}

export async function addInteraction(leadId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const summary = text(fd, "summary");
  if (!summary) return { error: "Descreva o que aconteceu." };

  const kind = ["call", "meeting", "email", "whatsapp", "note"].includes(String(fd.get("kind")))
    ? String(fd.get("kind")) : "note";

  const supabase = await createClient();
  const { data: lead } = await supabase.from("leads").select("client_id").eq("id", leadId).single();
  const { error } = await supabase.from("interactions").insert({
    lead_id: leadId, client_id: lead?.client_id ?? null, kind, summary, created_by: profile.id,
  });
  if (error) return { error: "Não foi possível registrar. Tente novamente." };

  revalidatePath(`/leads/${leadId}`);
  return { ok: "Registrado." };
}

/** Converte o lead em cliente, marca como ganho e leva o histórico junto. */
export async function convertToClient(leadId: string) {
  const profile = await requireStaff();
  const supabase = await createClient();

  const { data: lead } = await supabase.from("leads").select("*").eq("id", leadId).single();
  if (!lead) redirect("/leads");
  if (lead.client_id) redirect(`/clients/${lead.client_id}`);

  const isCompany = !!lead.company;
  const { data: client, error } = await supabase
    .from("clients")
    .insert({
      type: isCompany ? "pj" : "pf",
      name: lead.company ?? lead.name,
      email: lead.email,
      phone: lead.phone,
      notes: isCompany ? `Contato principal: ${lead.name}` : null,
      created_by: profile.id,
    })
    .select("id")
    .single();
  if (error || !client) redirect(`/leads/${leadId}?erro=conversao`);

  await supabase.from("leads").update({ client_id: client.id, stage: "won" }).eq("id", leadId);
  await supabase.from("interactions").update({ client_id: client.id }).eq("lead_id", leadId);
  await supabase.from("interactions").insert({
    lead_id: leadId, client_id: client.id, kind: "note",
    summary: "Lead convertido em cliente.", created_by: profile.id,
  });

  revalidatePath("/leads");
  revalidatePath("/clients");
  redirect(`/clients/${client.id}`);
}

export async function deleteLead(leadId: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("leads").delete().eq("id", leadId);
  revalidatePath("/leads");
  redirect("/leads");
}

/** Move o lead de estágio (arrastar e soltar no funil). */
export async function moveLeadStage(leadId: string, stage: string) {
  const fd = new FormData();
  fd.set("stage", stage);
  await changeStage(leadId, fd);
}
