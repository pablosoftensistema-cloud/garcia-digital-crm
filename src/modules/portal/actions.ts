"use server";

// Lote 5 — Portal do cliente (itens 66–75).
// Equipe gerencia projetos/etapas/aprovações/mural/manutenção; o cliente
// só age nos próprios dados (client_id vem do perfil, nunca do formulário,
// e o RLS da migration 0015 reforça no banco). Vídeos: só administrador.

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireProfile, requireStaff } from "@/lib/auth";
import { addMonths, isDate, text, type FormState } from "@/lib/form";
import {
  MAINTENANCE_STATUS, PROJECT_STATUS, REFERRAL_STATUS, STAGE_STATUS, isHttpsUrl,
} from "./constants";

const STAFF_PATH = "/portal-clientes";
const revalidatePortal = () => {
  revalidatePath(STAFF_PATH);
  revalidatePath("/portal");
  revalidatePath("/portal/projeto");
  revalidatePath("/portal/chat");
  revalidatePath("/portal/novidades");
  revalidatePath("/portal/indicar");
};

const inList = (list: readonly { value: string }[], v: string | null) =>
  !!v && list.some((x) => x.value === v);

async function requireClientProfile() {
  const profile = await requireProfile();
  if (profile.role !== "client" || !profile.client_id) return null;
  return profile;
}

// ───────── 66 · Projetos e etapas (equipe) ─────────

export async function saveProject(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const clientId = text(fd, "client_id");
  const title = text(fd, "title");
  const status = text(fd, "status") ?? "active";
  if (!clientId) return { error: "Escolha o cliente." };
  if (!title) return { error: "Informe o título do projeto." };
  if (!inList(PROJECT_STATUS, status)) return { error: "Situação inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("portal_projects").insert({
    client_id: clientId, title: title.slice(0, 160),
    description: text(fd, "description")?.slice(0, 1000) ?? null,
    status, visible_to_client: fd.get("visible_to_client") === "on",
    created_by: profile.id,
  });
  if (error) return { error: "Não foi possível criar o projeto." };
  revalidatePortal();
  return { ok: "Projeto criado." };
}

export async function updateProjectStatus(projectId: string, fd: FormData) {
  await requireStaff();
  const status = text(fd, "status");
  if (!inList(PROJECT_STATUS, status)) return;
  const supabase = await createClient();
  await supabase.from("portal_projects")
    .update({ status, visible_to_client: fd.get("visible_to_client") === "on" })
    .eq("id", projectId);
  revalidatePortal();
}

export async function saveStage(projectId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  const title = text(fd, "title");
  const status = text(fd, "status") ?? "pending";
  const due = text(fd, "due_date");
  if (!title) return { error: "Informe o nome da etapa." };
  if (!inList(STAGE_STATUS, status)) return { error: "Situação inválida." };
  if (due && !isDate(due)) return { error: "Data prevista inválida." };
  const supabase = await createClient();
  const { data: last } = await supabase.from("portal_project_stages")
    .select("position").eq("project_id", projectId)
    .order("position", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("portal_project_stages").insert({
    project_id: projectId, title: title.slice(0, 160),
    description: text(fd, "description")?.slice(0, 1000) ?? null,
    status, position: (last?.position ?? 0) + 1, due_date: due,
    completed_at: status === "done" ? new Date().toISOString() : null,
  });
  if (error) return { error: "Não foi possível adicionar a etapa." };
  revalidatePortal();
  return { ok: "Etapa adicionada." };
}

export async function updateStageStatus(stageId: string, fd: FormData) {
  await requireStaff();
  const status = text(fd, "status");
  if (!inList(STAGE_STATUS, status)) return;
  const supabase = await createClient();
  await supabase.from("portal_project_stages")
    .update({ status, completed_at: status === "done" ? new Date().toISOString() : null })
    .eq("id", stageId);
  revalidatePortal();
}

export async function deleteStage(stageId: string) {
  await requireStaff();
  const supabase = await createClient();
  await supabase.from("portal_project_stages").delete().eq("id", stageId);
  revalidatePortal();
}

// ───────── 67 · Aprovação de telas ─────────

export async function saveApproval(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const clientId = text(fd, "client_id");
  const title = text(fd, "title");
  const previewUrl = text(fd, "preview_url");
  const projectId = text(fd, "project_id");
  const documentId = text(fd, "document_id");
  if (!clientId) return { error: "Escolha o cliente." };
  if (!title) return { error: "Informe o que o cliente vai aprovar." };
  if (previewUrl && !isHttpsUrl(previewUrl)) return { error: "O link da tela precisa começar com https://." };
  const supabase = await createClient();
  if (projectId) {
    const { data: project } = await supabase.from("portal_projects")
      .select("id").eq("id", projectId).eq("client_id", clientId).maybeSingle();
    if (!project) return { error: "Esse projeto não é desse cliente." };
  }
  if (documentId) {
    // A tela em arquivo precisa ser do cliente e estar liberada no portal.
    const { data: doc } = await supabase.from("documents")
      .select("id").eq("id", documentId).eq("client_id", clientId)
      .eq("visible_to_client", true).maybeSingle();
    if (!doc) return { error: "Esse arquivo não está liberado para esse cliente no portal." };
  }
  const { error } = await supabase.from("portal_approvals").insert({
    client_id: clientId, project_id: projectId, document_id: documentId, title: title.slice(0, 160),
    description: text(fd, "description")?.slice(0, 1000) ?? null,
    preview_url: previewUrl, created_by: profile.id,
  });
  if (error) return { error: "Não foi possível enviar para aprovação." };
  revalidatePortal();
  return { ok: "Enviado para o cliente aprovar no portal." };
}

/** Cliente aprova ou pede ajustes (função fechada no banco, migration 0015). */
export async function decideApproval(approvalId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireClientProfile();
  if (!profile) return { error: "Sem permissão." };
  const decision = text(fd, "decision");
  const comment = text(fd, "comment");
  if (decision !== "approved" && decision !== "changes_requested") return { error: "Escolha aprovar ou pedir ajustes." };
  if (decision === "changes_requested" && (!comment || comment.length < 3)) {
    return { error: "Conte o que precisa ajustar." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("portal_decide_approval", {
    p_id: approvalId, p_decision: decision, p_comment: comment,
  });
  if (error || data !== true) return { error: "Não foi possível registrar. Talvez já tenha sido decidido." };
  revalidatePortal();
  return { ok: decision === "approved" ? "Aprovação registrada. Obrigado!" : "Pedido de ajustes enviado." };
}

// ───────── 69 · Chat cliente ↔ Garcia Digital ─────────

export async function sendPortalMessage(clientId: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireProfile();
  const body = text(fd, "body");
  if (!body) return { error: "Escreva a mensagem." };
  if (body.length > 2000) return { error: "Mensagem muito longa (máximo 2000 caracteres)." };
  const isClient = profile.role === "client";
  // Cliente: a conversa é sempre a dele. Equipe: cliente escolhido na tela.
  const targetClientId = isClient ? profile.client_id : clientId;
  if (!targetClientId) return { error: "Escolha o cliente." };
  const supabase = await createClient();
  const { error } = await supabase.from("portal_messages").insert({
    client_id: targetClientId, author_id: profile.id,
    author_role: isClient ? "client" : "staff", body,
    read_by_staff_at: isClient ? null : new Date().toISOString(),
    read_by_client_at: isClient ? new Date().toISOString() : null,
  });
  if (error) return { error: "Não foi possível enviar. Tente novamente." };
  revalidatePortal();
  return { ok: "Mensagem enviada." };
}

export async function markChatReadByStaff(clientId: string) {
  await requireStaff();
  const supabase = await createClient();
  await supabase.from("portal_messages")
    .update({ read_by_staff_at: new Date().toISOString() })
    .eq("client_id", clientId).eq("author_role", "client").is("read_by_staff_at", null);
  revalidatePath(STAFF_PATH);
}

// ───────── 70 · Indicação com registro ─────────

export async function submitReferral(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireClientProfile();
  if (!profile) return { error: "Sem permissão." };
  const name = text(fd, "referred_name");
  const phone = text(fd, "referred_phone");
  if (!name || name.length < 2) return { error: "Informe o nome de quem você está indicando." };
  if (!phone || phone.replace(/\D/g, "").length < 10) return { error: "Informe um WhatsApp válido da pessoa indicada." };
  if (fd.get("consent") !== "on") {
    return { error: "Confirme que a pessoa indicada sabe que a Garcia Digital pode entrar em contato." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("portal_referrals").insert({
    referrer_client_id: profile.client_id,
    referred_name: name.slice(0, 120), referred_phone: phone.slice(0, 40),
    referred_email: text(fd, "referred_email")?.slice(0, 120) ?? null,
    notes: text(fd, "notes")?.slice(0, 600) ?? null,
    consent: true, status: "new",
  });
  if (error) return { error: "Não foi possível registrar a indicação." };
  revalidatePortal();
  return { ok: "Indicação registrada. Muito obrigado!" };
}

export async function updateReferralStatus(referralId: string, fd: FormData) {
  await requireStaff();
  const status = text(fd, "status");
  if (!inList(REFERRAL_STATUS, status)) return;
  const supabase = await createClient();
  await supabase.from("portal_referrals").update({ status }).eq("id", referralId);
  revalidatePortal();
}

/** Equipe transforma a indicação em lead (uma única vez). */
export async function referralToLead(referralId: string) {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: referral } = await supabase.from("portal_referrals")
    .select("id, referred_name, referred_phone, referred_email, notes, lead_id, clients(name)")
    .eq("id", referralId).maybeSingle();
  if (!referral || referral.lead_id) return;
  const referrer = (referral.clients as unknown as { name: string } | null)?.name;
  const { data: lead, error } = await supabase.from("leads").insert({
    name: referral.referred_name, phone: referral.referred_phone,
    email: referral.referred_email, source: "Indicação", stage: "new",
    owner_id: profile.id,
    notes: [`Indicado por ${referrer ?? "cliente do portal"} (portal do cliente).`, referral.notes]
      .filter(Boolean).join(" "),
  }).select("id").single();
  if (error || !lead) return;
  await supabase.from("portal_referrals")
    .update({ lead_id: lead.id, status: "converted" }).eq("id", referralId);
  revalidatePortal();
  revalidatePath("/leads");
}

// ───────── 71 · Pesquisa de satisfação da Garcia Digital ─────────

export async function submitSatisfaction(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireClientProfile();
  if (!profile) return { error: "Sem permissão." };
  const rating = Number(fd.get("rating"));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "Escolha de 1 a 5 estrelas." };
  const supabase = await createClient();
  const { error } = await supabase.from("portal_satisfaction").insert({
    client_id: profile.client_id, rating,
    comment: text(fd, "comment")?.slice(0, 1000) ?? null,
    allow_contact: fd.get("allow_contact") === "on",
  });
  if (error) return { error: "Não foi possível enviar sua avaliação." };
  revalidatePortal();
  return { ok: "Avaliação enviada. Obrigado pelo retorno!" };
}

// ───────── 72 · Aniversário ─────────

export async function saveBirthday(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireClientProfile();
  if (!profile) return { error: "Sem permissão." };
  const birthDate = text(fd, "birth_date");
  if (birthDate && !isDate(birthDate)) return { error: "Data de nascimento inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("portal_set_birthday", {
    p_birth_date: birthDate, p_opt_in: fd.get("birthday_opt_in") === "on",
  });
  if (error || data !== true) return { error: "Não foi possível salvar. Confira a data." };
  revalidatePath("/portal/conta");
  revalidatePath(STAFF_PATH);
  return { ok: "Aniversário salvo." };
}

export async function markBirthdaySent(clientId: string, year: number) {
  await requireStaff();
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return;
  const supabase = await createClient();
  await supabase.from("clients")
    .update({ birthday_last_sent_year: year })
    .eq("id", clientId);
  revalidatePath(STAFF_PATH);
}

// ───────── 73 · Retorno de manutenção programado ─────────

export async function saveMaintenance(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const clientId = text(fd, "client_id");
  const title = text(fd, "title");
  const scheduled = text(fd, "scheduled_date");
  const recurrenceRaw = text(fd, "recurrence_months");
  const recurrence = recurrenceRaw ? Number(recurrenceRaw) : null;
  if (!clientId) return { error: "Escolha o cliente." };
  if (!title) return { error: "Informe o retorno (ex.: revisão do site)." };
  if (!isDate(scheduled)) return { error: "Informe a data programada." };
  if (recurrence !== null && (!Number.isInteger(recurrence) || recurrence < 1 || recurrence > 24)) {
    return { error: "Recorrência deve ficar entre 1 e 24 meses." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("portal_maintenance").insert({
    client_id: clientId, title: title.slice(0, 160),
    description: text(fd, "description")?.slice(0, 1000) ?? null,
    scheduled_date: scheduled, recurrence_months: recurrence,
    created_by: profile.id,
  });
  if (error) return { error: "Não foi possível programar o retorno." };
  revalidatePortal();
  return { ok: "Retorno de manutenção programado." };
}

export async function updateMaintenanceStatus(maintenanceId: string, fd: FormData) {
  const profile = await requireStaff();
  const status = text(fd, "status");
  if (!inList(MAINTENANCE_STATUS, status)) return;
  const supabase = await createClient();
  const { data: item } = await supabase.from("portal_maintenance")
    .select("id, client_id, title, description, scheduled_date, recurrence_months, status")
    .eq("id", maintenanceId).maybeSingle();
  if (!item) return;
  await supabase.from("portal_maintenance")
    .update({ status, done_at: status === "done" ? new Date().toISOString() : null })
    .eq("id", maintenanceId);
  // Realizado com recorrência: já programa o próximo retorno.
  if (status === "done" && item.status !== "done" && item.recurrence_months) {
    await supabase.from("portal_maintenance").insert({
      client_id: item.client_id, title: item.title, description: item.description,
      scheduled_date: addMonths(item.scheduled_date, item.recurrence_months),
      recurrence_months: item.recurrence_months, created_by: profile.id,
    });
  }
  revalidatePortal();
}

// ───────── 74 · Mural de novidades (equipe) ─────────

export async function saveAnnouncement(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const title = text(fd, "title");
  const body = text(fd, "body");
  const linkUrl = text(fd, "link_url");
  const expires = text(fd, "expires_at");
  if (!title) return { error: "Informe o título da novidade." };
  if (!body) return { error: "Escreva a novidade." };
  if (linkUrl && !isHttpsUrl(linkUrl)) return { error: "O link precisa começar com https://." };
  if (expires && !isDate(expires)) return { error: "Data de expiração inválida." };
  const published = fd.get("published") === "on";
  const supabase = await createClient();
  const { error } = await supabase.from("portal_announcements").insert({
    title: title.slice(0, 160), body: body.slice(0, 2000),
    link_url: linkUrl, link_label: text(fd, "link_label")?.slice(0, 80) ?? null,
    published, published_at: published ? new Date().toISOString() : null,
    expires_at: expires ? `${expires}T23:59:59-03:00` : null,
    created_by: profile.id,
  });
  if (error) return { error: "Não foi possível salvar a novidade." };
  revalidatePortal();
  return { ok: published ? "Novidade publicada no mural." : "Novidade salva como rascunho." };
}

export async function toggleAnnouncement(id: string, publish: boolean) {
  await requireStaff();
  const supabase = await createClient();
  await supabase.from("portal_announcements")
    .update({ published: publish, published_at: publish ? new Date().toISOString() : null })
    .eq("id", id);
  revalidatePortal();
}

export async function deleteAnnouncement(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("portal_announcements").delete().eq("id", id);
  revalidatePortal();
}

// ───────── 75 · Treinamento em vídeo (só administrador configura) ─────────

export async function saveTrainingVideo(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireAdmin();
  const title = text(fd, "title");
  const videoUrl = text(fd, "video_url");
  const positionRaw = text(fd, "position");
  const position = positionRaw ? Number(positionRaw) : 0;
  if (!title) return { error: "Informe o título do treinamento." };
  if (!videoUrl || !isHttpsUrl(videoUrl)) return { error: "Informe o link do vídeo começando com https://." };
  if (!Number.isInteger(position) || position < 0 || position > 999) return { error: "Ordem inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("portal_training_videos").insert({
    title: title.slice(0, 160),
    description: text(fd, "description")?.slice(0, 1000) ?? null,
    video_url: videoUrl, position,
    published: fd.get("published") === "on", created_by: profile.id,
  });
  if (error) return { error: "Não foi possível salvar o vídeo." };
  revalidatePortal();
  return { ok: "Vídeo de treinamento salvo." };
}

export async function toggleTrainingVideo(id: string, publish: boolean) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("portal_training_videos").update({ published: publish }).eq("id", id);
  revalidatePortal();
}

export async function deleteTrainingVideo(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("portal_training_videos").delete().eq("id", id);
  revalidatePortal();
}
