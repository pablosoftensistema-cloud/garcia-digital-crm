"use server";

// Ações do Lote 3 (CRM forte): meta, modelos, etiquetas, tarefas,
// importação de leads, anexos no lead e assinatura simples de contrato.

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { isDate, parseMoney, text, type FormState } from "@/lib/form";
import { normPhone } from "@/lib/contacts";
import { parsePrice } from "@/lib/csv";
import { SIGNATURE_CONSENT, TAG_COLORS, TEMPLATE_SITUATIONS } from "@/lib/crm-forte";
import { MAX_FILE_BYTES } from "@/modules/documents/constants";

const MIGRATION_HINT =
  "Não foi possível salvar. Se a migration 0013 (CRM forte) ainda não foi aplicada no Supabase, aplique-a e tente de novo.";

const safeBack = (fd: FormData, fallback: string) => {
  const v = String(fd.get("voltar") ?? "");
  return v.startsWith("/") && !v.startsWith("//") ? v : fallback;
};

// ───────── Meta mensal (44) — administrador define, equipe acompanha ─────────

export async function saveMonthlyGoal(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const monthRaw = String(fd.get("month") ?? "");
  const month = /^\d{4}-\d{2}$/.test(monthRaw) ? `${monthRaw}-01` : null;
  if (!month || !isDate(month)) return { error: "Informe o mês da meta." };
  const leadsGoal = Math.max(0, Math.min(100000, Number(fd.get("leads_goal")) || 0));
  const salesGoal = Math.max(0, Math.min(100000, Number(fd.get("sales_goal")) || 0));
  const valueGoal = parseMoney(text(fd, "sales_value_goal"));
  if (valueGoal === undefined) return { error: "Valor da meta de vendas inválido. Exemplo: 10000,00" };

  const supabase = await createClient();
  const { error } = await supabase.from("monthly_goals").upsert(
    {
      month,
      leads_goal: Math.trunc(leadsGoal),
      sales_goal: Math.trunc(salesGoal),
      sales_value_goal: valueGoal,
      created_by: admin.id,
    },
    { onConflict: "month" },
  );
  if (error) return { error: MIGRATION_HINT };
  revalidatePath("/dashboard");
  return { ok: "Meta salva." };
}

// ───────── Modelos de WhatsApp (38) — administrador edita ─────────

export async function saveWhatsappTemplate(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const situation = String(fd.get("situation") ?? "");
  const title = text(fd, "title");
  const body = text(fd, "body");
  if (!TEMPLATE_SITUATIONS.some((s) => s.value === situation)) return { error: "Escolha a situação do modelo." };
  if (!title) return { error: "Dê um nome ao modelo." };
  if (!body) return { error: "Escreva o texto da mensagem. Use {nome} para o primeiro nome." };

  const supabase = await createClient();
  const payload = { situation, title: title.slice(0, 80), body: body.slice(0, 1500), active: fd.get("active") !== "off" };
  const { error } = id
    ? await supabase.from("whatsapp_templates").update(payload).eq("id", id)
    : await supabase.from("whatsapp_templates").insert({ ...payload, created_by: admin.id });
  if (error) {
    return {
      error: error.code === "23505"
        ? "Já existe um modelo com esse nome nessa situação."
        : MIGRATION_HINT,
    };
  }
  revalidatePath("/modelos-whatsapp");
  revalidatePath("/messages");
  return { ok: "Modelo salvo." };
}

export async function deleteWhatsappTemplate(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("whatsapp_templates").delete().eq("id", id);
  revalidatePath("/modelos-whatsapp");
  revalidatePath("/messages");
}

// ───────── Etiquetas coloridas (45) ─────────

export async function createLeadTag(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const name = text(fd, "name");
  const color = String(fd.get("color") ?? "");
  const leadId = text(fd, "lead_id");
  if (!name) return { error: "Dê um nome à etiqueta." };
  if (!(TAG_COLORS as readonly string[]).includes(color)) return { error: "Escolha uma cor da lista." };

  const supabase = await createClient();
  const { data: tag, error } = await supabase
    .from("lead_tags")
    .insert({ name: name.slice(0, 40), color, created_by: profile.id })
    .select("id")
    .single();
  if (error || !tag) {
    return { error: error?.code === "23505" ? "Já existe uma etiqueta com esse nome." : MIGRATION_HINT };
  }
  if (leadId) {
    await supabase.from("lead_tag_links").insert({ lead_id: leadId, tag_id: tag.id, created_by: profile.id });
    revalidatePath(`/leads/${leadId}`);
  }
  revalidatePath("/leads");
  return { ok: "Etiqueta criada." };
}

export async function toggleLeadTag(leadId: string, tagId: string, linked: boolean) {
  const profile = await requireStaff();
  const supabase = await createClient();
  if (linked) {
    await supabase.from("lead_tag_links").delete().eq("lead_id", leadId).eq("tag_id", tagId);
  } else {
    await supabase.from("lead_tag_links").insert({ lead_id: leadId, tag_id: tagId, created_by: profile.id });
  }
  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/leads");
}

export async function deleteLeadTag(tagId: string, leadId: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("lead_tags").delete().eq("id", tagId);
  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/leads");
}

// ───────── Tarefas com prazo e responsável (49) ─────────

export async function createTask(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const title = text(fd, "title");
  if (!title) return { error: "Descreva a tarefa." };
  const due = text(fd, "due_date");
  if (due && !isDate(due)) return { error: "Prazo inválido." };
  const priority = ["baixa", "normal", "alta"].includes(String(fd.get("priority")))
    ? String(fd.get("priority")) : "normal";

  const supabase = await createClient();
  const { error } = await supabase.from("crm_tasks").insert({
    title: title.slice(0, 200),
    description: text(fd, "description"),
    due_date: due,
    priority,
    assignee_id: text(fd, "assignee_id") ?? profile.id,
    lead_id: text(fd, "lead_id"),
    client_id: text(fd, "client_id"),
    created_by: profile.id,
  });
  if (error) return { error: MIGRATION_HINT };
  revalidatePath("/tarefas");
  revalidatePath("/dashboard");
  const leadId = text(fd, "lead_id");
  const clientId = text(fd, "client_id");
  if (leadId) revalidatePath(`/leads/${leadId}`);
  if (clientId) revalidatePath(`/clients/${clientId}`);
  return { ok: "Tarefa criada." };
}

export async function toggleTask(taskId: string, done: boolean, fd: FormData) {
  const profile = await requireStaff();
  const supabase = await createClient();
  await supabase.from("crm_tasks").update({
    status: done ? "done" : "open",
    completed_at: done ? new Date().toISOString() : null,
    completed_by: done ? profile.id : null,
  }).eq("id", taskId);
  revalidatePath("/tarefas");
  revalidatePath("/dashboard");
  redirect(safeBack(fd, "/tarefas"));
}

export async function deleteTask(taskId: string, fd: FormData) {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: task } = await supabase.from("crm_tasks").select("created_by").eq("id", taskId).single();
  if (profile.role !== "admin" && task?.created_by !== profile.id) redirect(safeBack(fd, "/tarefas"));
  await supabase.from("crm_tasks").delete().eq("id", taskId);
  revalidatePath("/tarefas");
  revalidatePath("/dashboard");
  redirect(safeBack(fd, "/tarefas"));
}

// ───────── Importação de leads por CSV (39), com aviso de duplicidade ─────────

export type ImportLeadRow = {
  name: string; company?: string; phone?: string; email?: string;
  source?: string; segment?: string; proprietor?: string;
  value?: string; notes?: string;
};

export async function importLeadsCsv(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  if (fd.get("consent") !== "on") {
    return { error: "Confirme que esses contatos autorizaram o contato ou têm relação legítima com a empresa (LGPD)." };
  }
  let rows: ImportLeadRow[];
  try {
    rows = JSON.parse(String(fd.get("rows") ?? "[]"));
    if (!Array.isArray(rows)) throw new Error("rows");
  } catch {
    return { error: "Arquivo inválido. Confira a planilha e tente de novo." };
  }
  rows = rows.filter((r) => r && typeof r.name === "string" && r.name.trim()).slice(0, 1000);
  if (rows.length === 0) return { error: "Nenhuma linha com nome para importar." };
  const includeDuplicates = fd.get("include_duplicates") === "on";

  const supabase = await createClient();
  const [{ data: existingLeads }, { data: existingClients }] = await Promise.all([
    supabase.from("leads").select("phone, email").limit(5000),
    supabase.from("clients").select("phone, email").limit(5000),
  ]);
  const phones = new Set<string>();
  const emails = new Set<string>();
  for (const r of [...(existingLeads ?? []), ...(existingClients ?? [])]) {
    const p = normPhone(r.phone);
    if (p.length >= 10) phones.add(p);
    if (r.email) emails.add(r.email.toLowerCase().trim());
  }

  const seenInFile = new Set<string>();
  const fresh: Record<string, unknown>[] = [];
  let duplicates = 0;
  for (const r of rows) {
    const phone = normPhone(r.phone);
    const email = (r.email ?? "").toLowerCase().trim();
    const key = phone.length >= 10 ? `p:${phone}` : email ? `e:${email}` : "";
    const isDup =
      (phone.length >= 10 && phones.has(phone)) ||
      (!!email && emails.has(email)) ||
      (!!key && seenInFile.has(key));
    if (key) seenInFile.add(key);
    if (isDup && !includeDuplicates) { duplicates++; continue; }
    if (isDup) duplicates++;
    fresh.push({
      name: r.name.trim().slice(0, 120),
      company: r.company?.trim().slice(0, 120) || null,
      business_segment: r.segment?.trim().slice(0, 120) || null,
      proprietor_name: r.proprietor?.trim().slice(0, 120) || null,
      email: email || null,
      phone: r.phone?.trim().slice(0, 40) || null,
      source: r.source?.trim().slice(0, 60) || "Importação CSV",
      owner_id: profile.id,
      stage: "new",
      estimated_value: r.value ? parsePrice(r.value) : null,
      notes: r.notes?.trim().slice(0, 1000) || null,
    });
  }
  if (fresh.length === 0) {
    return { ok: `Nada importado: os ${rows.length} contatos já existiam (telefone ou e-mail duplicado).` };
  }
  for (let i = 0; i < fresh.length; i += 200) {
    const { error } = await supabase.from("leads").insert(fresh.slice(i, i + 200));
    if (error) {
      return { error: `Falhou ao importar (lote ${i / 200 + 1}). Os lotes anteriores podem ter sido salvos; confira em Leads antes de repetir.` };
    }
  }
  revalidatePath("/leads");
  revalidatePath("/dashboard");
  return {
    ok: `${fresh.length} lead${fresh.length === 1 ? "" : "s"} importado${fresh.length === 1 ? "" : "s"}` +
      (duplicates ? ` · ${duplicates} duplicado${duplicates === 1 ? "" : "s"} ${includeDuplicates ? "importado mesmo assim" : "ignorado (já existia)"}.` : "."),
  };
}

// ───────── Anexos no lead (51): foto, PDF ou áudio + transcrição ─────────

const safeName = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120);

export async function uploadLeadAttachment(leadId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const file = fd.get("file");
  const transcript = text(fd, "transcript");
  const hasFile = file instanceof File && file.size > 0;
  if (!hasFile && !transcript) return { error: "Escolha um arquivo (foto, PDF ou áudio) ou cole a transcrição do áudio." };
  if (hasFile) {
    if ((file as File).size > MAX_FILE_BYTES) return { error: "O arquivo passa de 10 MB." };
    const type = (file as File).type || "";
    if (!/^(image\/|audio\/|application\/pdf)/.test(type)) {
      return { error: "Formato não aceito aqui. Envie foto, PDF ou áudio." };
    }
  }

  const supabase = await createClient();
  if (!hasFile) {
    // Só a transcrição: fica registrada no histórico do lead.
    const { error } = await supabase.from("interactions").insert({
      lead_id: leadId, kind: "whatsapp",
      summary: `Transcrição de áudio: ${transcript!.slice(0, 4000)}`,
      created_by: profile.id,
    });
    if (error) return { error: "Não foi possível registrar a transcrição." };
    revalidatePath(`/leads/${leadId}`);
    return { ok: "Transcrição registrada no histórico." };
  }

  const f = file as File;
  const path = `lead-${leadId}/${crypto.randomUUID()}-${safeName(f.name)}`;
  const { error: upErr } = await supabase.storage
    .from("documents")
    .upload(path, Buffer.from(await f.arrayBuffer()), { contentType: f.type || "application/octet-stream" });
  if (upErr) return { error: "Falha ao enviar o arquivo. Tente novamente." };

  const { error } = await supabase.from("documents").insert({
    lead_id: leadId,
    client_id: null,
    name: text(fd, "name") ?? f.name,
    category: f.type.startsWith("image/") ? "Imagem" : f.type.startsWith("audio/") ? "Áudio" : "Proposta",
    storage_path: path,
    mime_type: f.type || null,
    size_bytes: f.size,
    visible_to_client: false,
    transcript: transcript ? transcript.slice(0, 4000) : null,
    uploaded_by: profile.id,
  });
  if (error) {
    await supabase.storage.from("documents").remove([path]);
    return { error: MIGRATION_HINT };
  }
  await supabase.from("interactions").insert({
    lead_id: leadId, kind: "note",
    summary: `Anexo enviado: ${text(fd, "name") ?? f.name}${transcript ? " (com transcrição)" : ""}.`,
    created_by: profile.id,
  });
  revalidatePath(`/leads/${leadId}`);
  return { ok: "Anexo enviado." };
}

export async function deleteLeadAttachment(docId: string, leadId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("documents").select("storage_path").eq("id", docId).single();
  if (data) await supabase.storage.from("documents").remove([data.storage_path]);
  await supabase.from("documents").delete().eq("id", docId);
  revalidatePath(`/leads/${leadId}`);
}

// ───────── Assinatura simples de contrato pelo celular (55) ─────────

export async function saveContractSignature(contractId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const signerName = text(fd, "signer_name");
  const signerDocument = text(fd, "signer_document");
  const signature = String(fd.get("signature_data") ?? "");
  if (!signerName) return { error: "Informe o nome de quem está assinando." };
  if (fd.get("consent") !== "on") return { error: "É preciso confirmar a declaração de concordância para assinar." };
  if (!signature.startsWith("data:image/png;base64,") || signature.length < 2000) {
    return { error: "Desenhe a assinatura no quadro antes de salvar." };
  }
  if (signature.length > 700_000) return { error: "Assinatura grande demais. Limpe o quadro e assine de novo." };

  const supabase = await createClient();
  const { data: contract } = await supabase.from("contracts").select("id, title").eq("id", contractId).single();
  if (!contract) return { error: "Contrato não encontrado." };

  const ua = (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  const { error } = await supabase.from("contract_signatures").insert({
    contract_id: contractId,
    signer_name: signerName.slice(0, 160),
    signer_document: signerDocument ? signerDocument.replace(/\D/g, "").slice(0, 14) || null : null,
    signature_data: signature,
    consent_text: SIGNATURE_CONSENT,
    user_agent: ua,
    collected_by: profile.id,
  });
  if (error) return { error: MIGRATION_HINT };

  revalidatePath(`/contracts/${contractId}`);
  revalidatePath(`/contracts/${contractId}/document`);
  redirect(`/contracts/${contractId}?assinado=1`);
}

