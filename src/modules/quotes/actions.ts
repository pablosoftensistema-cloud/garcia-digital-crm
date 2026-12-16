"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { addMonths, isDate, parseMoney, PAYMENT_METHODS, text, methodLabel, type FormState } from "@/lib/form";
import { quoteTotals } from "@/lib/quotes";
import { todayISO } from "@/lib/utils";

type RawItem = { product_id?: string | null; description?: string; quantity?: string; unit_price?: string; recurring?: boolean };

export async function saveQuote(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();

  const party = String(fd.get("party") ?? "");
  const [kind, partyId] = party.split(":");
  if (!partyId || (kind !== "c" && kind !== "l")) return { error: "Escolha o cliente ou lead do orçamento." };
  const title = text(fd, "title");
  if (!title) return { error: "Informe o título do orçamento." };

  let raw: RawItem[];
  try { raw = JSON.parse(String(fd.get("items") ?? "[]")); } catch { return { error: "Itens inválidos." }; }
  if (!Array.isArray(raw) || raw.length === 0) return { error: "Adicione ao menos um item." };

  const items = [];
  for (const [i, r] of raw.entries()) {
    const description = (r.description ?? "").trim();
    const quantity = parseMoney(r.quantity ?? "");
    const unit_price = parseMoney(r.unit_price ?? "");
    if (!description) return { error: `Descreva o item ${i + 1}.` };
    if (!quantity) return { error: `Quantidade inválida no item ${i + 1}.` };
    if (unit_price === undefined || unit_price === null) return { error: `Valor inválido no item ${i + 1}. Exemplo: 2500,00` };
    items.push({ product_id: r.product_id || null, description, quantity, unit_price, recurring: !!r.recurring, position: i });
  }

  const discount = parseMoney(text(fd, "discount"));
  if (discount === undefined) return { error: "Desconto inválido." };
  const totals = quoteTotals(items, discount ?? 0);
  if ((discount ?? 0) > totals.oneTime) return { error: "O desconto não pode passar do valor dos itens avulsos." };

  const valid_until = text(fd, "valid_until");
  if (valid_until && !isDate(valid_until)) return { error: "Data de validade inválida." };

  const supabase = await createClient();
  const payload = {
    title, notes: text(fd, "notes"), valid_until, discount: discount ?? 0,
    client_id: kind === "c" ? partyId : null,
    lead_id: kind === "l" ? partyId : null,
  };

  let quoteId = id;
  if (id) {
    const { data: cur } = await supabase.from("quotes").select("status").eq("id", id).single();
    if (cur?.status === "approved") return { error: "Orçamento aprovado não pode ser editado." };
    const { error } = await supabase.from("quotes").update(payload).eq("id", id);
    if (error) return { error: "Não foi possível salvar. Tente novamente." };
    await supabase.from("quote_items").delete().eq("quote_id", id);
  } else {
    const { data, error } = await supabase.from("quotes").insert({ ...payload, created_by: profile.id }).select("id").single();
    if (error || !data) return { error: "Não foi possível salvar. Tente novamente." };
    quoteId = data.id;
  }

  const { error: itemsErr } = await supabase.from("quote_items").insert(items.map((it) => ({ ...it, quote_id: quoteId })));
  if (itemsErr) return { error: "Não foi possível salvar os itens. Tente novamente." };

  revalidatePath("/quotes");
  redirect(`/quotes/${quoteId}`);
}

export async function markSent(id: string) {
  await requireStaff();
  const supabase = await createClient();
  await supabase.from("quotes").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", id).in("status", ["draft", "sent"]);
  revalidatePath(`/quotes/${id}`); revalidatePath("/quotes");
}

export async function rejectQuote(id: string) {
  await requireStaff();
  const supabase = await createClient();
  await supabase.from("quotes").update({ status: "rejected" }).eq("id", id).neq("status", "approved");
  revalidatePath(`/quotes/${id}`); revalidatePath("/quotes");
}

export async function reopenQuote(id: string) {
  await requireStaff();
  const supabase = await createClient();
  await supabase.from("quotes").update({ status: "draft" }).eq("id", id).eq("status", "rejected");
  revalidatePath(`/quotes/${id}`); revalidatePath("/quotes");
}

export async function deleteQuote(id: string) {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: q } = await supabase.from("quotes").select("status").eq("id", id).single();
  if (q?.status === "approved" && profile.role !== "admin") return;
  await supabase.from("quotes").delete().eq("id", id);
  revalidatePath("/quotes");
  redirect("/quotes");
}

/** Aprovação: registra a forma de pagamento e cria as cobranças dos itens avulsos. Somente administradores. */
export async function approveQuote(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const method = String(fd.get("method"));
  if (!PAYMENT_METHODS.some((m) => m.value === method)) return { error: "Escolha a forma de pagamento." };
  const installments = method === "card" ? Math.min(Math.max(Number(fd.get("installments")) || 1, 1), 12) : 1;
  const received = fd.get("received") === "on" && method !== "card";

  const supabase = await createClient();
  const [{ data: q }, { data: lines }] = await Promise.all([
    supabase.from("quotes").select("*").eq("id", id).single(),
    supabase.from("quote_items").select("description, quantity, unit_price, recurring").eq("quote_id", id),
  ]);
  if (!q) return { error: "Orçamento não encontrado." };
  if (q.status === "approved") return { error: "Este orçamento já foi aprovado." };

  // Se o orçamento é de um lead, o lead vira cliente
  let clientId: string | null = q.client_id;
  if (!clientId && q.lead_id) {
    const { data: lead } = await supabase.from("leads").select("*").eq("id", q.lead_id).single();
    if (!lead) return { error: "Lead não encontrado." };
    if (lead.client_id) clientId = lead.client_id;
    else {
      const { data: c, error } = await supabase.from("clients").insert({
        type: lead.company ? "pj" : "pf", name: lead.company ?? lead.name, email: lead.email, phone: lead.phone,
        notes: lead.company ? `Contato principal: ${lead.name}` : null, created_by: admin.id,
      }).select("id").single();
      if (error || !c) return { error: "Não foi possível criar o cadastro do cliente a partir do lead." };
      clientId = c.id;
      await supabase.from("leads").update({ client_id: c.id, stage: "won" }).eq("id", lead.id);
      await supabase.from("interactions").update({ client_id: c.id }).eq("lead_id", lead.id);
    }
  }
  if (!clientId) return { error: "O orçamento não tem cliente." };

  const totals = quoteTotals(
    (lines ?? []).map((l) => ({ description: l.description, quantity: Number(l.quantity), unit_price: Number(l.unit_price), recurring: l.recurring })),
    Number(q.discount),
  );

  // Cobranças dos itens avulsos
  if (totals.net > 0) {
    const today = todayISO();
    const base = Math.floor((totals.net * 100) / installments) / 100;
    const rows = Array.from({ length: installments }, (_, i) => {
      const amount = i === installments - 1 ? Math.round((totals.net - base * (installments - 1)) * 100) / 100 : base;
      return {
        client_id: clientId, quote_id: id, method,
        description: installments > 1 ? `${q.number} · parcela ${i + 1}/${installments}` : `${q.number} · ${q.title}`,
        amount, due_date: addMonths(today, i),
        status: received ? "paid" : "pending", paid_at: received ? today : null,
      };
    });
    const { error } = await supabase.from("payments").insert(rows);
    if (error) return { error: "Não foi possível registrar as cobranças." };
  }

  const { error } = await supabase.from("quotes").update({
    status: "approved", client_id: clientId, payment_method: method,
    installments, approved_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) return { error: "Não foi possível aprovar o orçamento." };

  await supabase.from("interactions").insert({
    client_id: clientId, kind: "note", created_by: admin.id,
    summary: `Orçamento ${q.number} aprovado. Pagamento: ${methodLabel(method)}${installments > 1 ? ` em ${installments}x` : ""}.`,
  });

  revalidatePath("/quotes"); revalidatePath(`/quotes/${id}`); revalidatePath("/finance"); revalidatePath("/leads"); revalidatePath("/clients");
  redirect(`/quotes/${id}`);
}

/** Cria o contrato do cliente a partir de um orçamento aprovado. */
export async function createContractFromQuote(id: string) {
  const admin = await requireAdmin();
  const supabase = await createClient();

  const { data: existing } = await supabase.from("contracts").select("id").eq("quote_id", id).maybeSingle();
  if (existing) redirect(`/contracts/${existing.id}`);

  const [{ data: q }, { data: lines }] = await Promise.all([
    supabase.from("quotes").select("*").eq("id", id).single(),
    supabase.from("quote_items").select("description, quantity, unit_price, recurring").eq("quote_id", id),
  ]);
  if (!q || q.status !== "approved" || !q.client_id) redirect(`/quotes/${id}`);

  const totals = quoteTotals(
    (lines ?? []).map((l) => ({ description: l.description, quantity: Number(l.quantity), unit_price: Number(l.unit_price), recurring: l.recurring })),
    Number(q.discount),
  );
  const { data: c, error } = await supabase.from("contracts").insert({
    client_id: q.client_id, title: q.title, description: q.notes,
    monthly_value: totals.monthly, setup_value: totals.net, recurring: totals.monthly > 0,
    start_date: todayISO(), status: "active", quote_id: id,
    payment_method: q.payment_method, installments: q.installments, created_by: admin.id,
  }).select("id").single();
  if (error || !c) redirect(`/quotes/${id}`);

  revalidatePath("/contracts"); revalidatePath("/dashboard");
  redirect(`/contracts/${c.id}/document`);
}

/** 52 · Duplica o orçamento com 1 clique: cópia em rascunho, itens iguais. */
export async function duplicateQuote(id: string) {
  const profile = await requireStaff();
  const supabase = await createClient();
  const [{ data: q }, { data: lines }] = await Promise.all([
    supabase.from("quotes").select("*").eq("id", id).single(),
    supabase.from("quote_items").select("product_id, description, quantity, unit_price, recurring, position")
      .eq("quote_id", id).order("position"),
  ]);
  if (!q) redirect("/quotes");

  // Validade da cópia: mantém se ainda vale; se venceu/sem validade, +15 dias.
  const today = todayISO();
  const validUntil = q.valid_until && q.valid_until >= today
    ? q.valid_until
    : new Date(Date.parse(`${today}T12:00:00Z`) + 15 * 86400000).toISOString().slice(0, 10);

  const { data: copy, error } = await supabase.from("quotes").insert({
    client_id: q.client_id,
    lead_id: q.lead_id,
    title: `${q.title} (cópia)`.slice(0, 200),
    notes: q.notes,
    status: "draft",
    valid_until: validUntil,
    discount: q.discount,
    created_by: profile.id,
  }).select("id").single();
  if (error || !copy) redirect(`/quotes/${id}?erro=duplicar`);

  if ((lines ?? []).length > 0) {
    const { error: itemsErr } = await supabase.from("quote_items")
      .insert((lines ?? []).map((l) => ({ ...l, quote_id: copy.id })));
    if (itemsErr) {
      await supabase.from("quotes").delete().eq("id", copy.id);
      redirect(`/quotes/${id}?erro=duplicar`);
    }
  }
  revalidatePath("/quotes");
  redirect(`/quotes/${copy.id}`);
}

/** 53 · Prorroga a validade do orçamento em 15 dias a partir de hoje. */
export async function extendQuoteValidity(id: string) {
  await requireStaff();
  const supabase = await createClient();
  const { data: q } = await supabase.from("quotes").select("valid_until, status").eq("id", id).single();
  if (!q || q.status === "approved") redirect(`/quotes/${id}`);
  const today = todayISO();
  const base = q.valid_until && q.valid_until > today ? q.valid_until : today;
  const next = new Date(Date.parse(`${base}T12:00:00Z`) + 15 * 86400000).toISOString().slice(0, 10);
  await supabase.from("quotes").update({ valid_until: next }).eq("id", id);
  revalidatePath("/quotes");
  revalidatePath(`/quotes/${id}`);
  redirect(`/quotes/${id}`);
}
