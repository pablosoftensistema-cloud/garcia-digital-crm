"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { addMonths, isDate, parseMoney, text, type FormState } from "@/lib/form";
import { EXPENSE_CATEGORIES, EXPENSE_PAYMENT_METHODS } from "./constants";
import { todayISO } from "@/lib/utils";
import { earlyDiscount, normalizePixKey, receiptNumberFor } from "@/lib/finance";

export async function savePayment(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const client_id = text(fd, "client_id");
  const due = text(fd, "due_date");
  const amount = parseMoney(text(fd, "amount"));
  if (!client_id) return { error: "Escolha o cliente." };
  if (!amount) return { error: "Informe um valor válido maior que zero. Exemplo: 800,00" };
  if (!isDate(due)) return { error: "Informe a data de vencimento." };

  const supabase = await createClient();
  const { error } = await supabase.from("payments").insert({
    client_id, amount, due_date: due, description: text(fd, "description"),
    status: due! < todayISO() ? "overdue" : "pending",
  });
  if (error) return { error: "Não foi possível salvar a cobrança." };

  revalidatePath("/finance");
  redirect("/finance");
}

/**
 * Baixa da cobrança (item 60). Com `withDiscount`, aplica o desconto por
 * pagamento antecipado configurado (item 63) se a baixa estiver dentro do
 * prazo; o desconto concedido e o número do recibo ficam gravados.
 */
export async function markPaid(id: string, withDiscount: boolean | FormData = false) {
  const applyDiscount = withDiscount === true;
  await requireAdmin();
  const supabase = await createClient();
  const today = todayISO();

  const [{ data: payment }, { data: company }] = await Promise.all([
    supabase.from("payments").select("id, amount, due_date, status").eq("id", id).single(),
    supabase.from("company_settings").select("*").eq("id", true).single(),
  ]);
  if (!payment || payment.status === "paid" || payment.status === "cancelled") return;

  const discount = applyDiscount
    ? earlyDiscount(Number(payment.amount), payment.due_date, today, {
        percent: Number(company?.early_discount_percent ?? 0),
        daysBefore: Number(company?.early_discount_days ?? 0),
      })
    : null;

  const payload = {
    status: "paid",
    paid_at: today,
    discount_amount: discount?.eligible ? discount.discount : 0,
    receipt_number: receiptNumberFor(id, today),
  };
  const { error } = await supabase.from("payments").update(payload).eq("id", id);
  if (error) {
    // Antes da migration 0014 as colunas novas não existem: baixa simples,
    // sem quebrar o fluxo que já existia.
    await supabase.from("payments").update({ status: "paid", paid_at: today }).eq("id", id);
  }
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}

export async function reopenPayment(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("payments").select("due_date").eq("id", id).single();
  if (!data) return;
  const status = data.due_date < todayISO() ? "overdue" : "pending";
  const { error } = await supabase.from("payments")
    .update({ status, paid_at: null, discount_amount: 0 }).eq("id", id);
  if (error) {
    await supabase.from("payments").update({ status, paid_at: null }).eq("id", id);
  }
  revalidatePath("/finance");
}

export async function cancelPayment(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("payments")
    .update({ status: "cancelled", paid_at: null, discount_amount: 0 }).eq("id", id);
  if (error) {
    await supabase.from("payments").update({ status: "cancelled", paid_at: null }).eq("id", id);
  }
  revalidatePath("/finance");
}

export async function deletePayment(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("payments").delete().eq("id", id);
  revalidatePath("/finance");
}

/**
 * Configuração do Pix e do desconto antecipado (itens 56, 57 e 63).
 * Somente administrador; a chave é a que o administrador cadastrar —
 * o sistema não inventa chave, nome, cidade nem percentual.
 */
export async function saveFinanceSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();

  const rawKey = text(fd, "pix_key");
  let pix_key: string | null = null;
  if (rawKey) {
    const normalized = normalizePixKey(rawKey);
    if ("error" in normalized) return { error: normalized.error };
    pix_key = normalized.key;
  }

  const percentRaw = text(fd, "early_discount_percent");
  const percent = percentRaw ? parseMoney(percentRaw) : 0;
  if (percent === undefined || percent === null || percent > 100) {
    return { error: "Desconto antecipado deve ser um percentual entre 0 e 100. Exemplo: 5 ou 2,5. Use 0 para desligar." };
  }
  const daysRaw = text(fd, "early_discount_days");
  const days = daysRaw ? Number(daysRaw) : 0;
  if (!Number.isInteger(days) || days < 0 || days > 90) {
    return { error: "Informe quantos dias antes do vencimento o desconto vale (0 a 90)." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("company_settings").update({
    pix_key,
    pix_receiver_name: text(fd, "pix_receiver_name"),
    pix_city: text(fd, "pix_city"),
    early_discount_percent: percent,
    early_discount_days: days,
  }).eq("id", true);
  if (error) {
    return { error: "Não foi possível salvar. Se a migration 0014 (Financeiro) ainda não foi aplicada no Supabase, aplique-a e tente de novo." };
  }

  revalidatePath("/finance");
  revalidatePath("/settings/company");
  revalidatePath("/quotes");
  revalidatePath("/contracts");
  return { ok: "Configuração do Pix e do desconto salva." };
}

/** Marca uma etapa da régua de cobrança como enviada (item 59). */
export async function markReminderSent(paymentId: string, stage: string) {
  const profile = await requireAdmin();
  const allowed = ["antes", "vencimento", "atraso_3", "atraso_7", "atraso_15", "atraso_30"];
  if (!allowed.includes(stage)) return;
  const supabase = await createClient();
  await supabase.from("payment_reminder_log").upsert(
    { payment_id: paymentId, stage, sent_by: profile.id },
    { onConflict: "payment_id,stage", ignoreDuplicates: true },
  );
  revalidatePath("/finance");
}

// ───────── Contas a pagar / despesas ─────────

const expenseCategory = (v: string | null) =>
  EXPENSE_CATEGORIES.some((c) => c.value === v) ? v! : "outros";
const expenseMethod = (v: string | null) =>
  EXPENSE_PAYMENT_METHODS.some((m) => m.value === v) ? v : null;

/** Cria ou edita uma conta a pagar. Somente administrador. */
export async function saveExpense(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireAdmin();
  const id = text(fd, "id");
  const description = text(fd, "description");
  const due = text(fd, "due_date");
  const amount = parseMoney(text(fd, "amount"));
  if (!description) return { error: "Informe a descrição da despesa. Exemplo: Internet do escritório" };
  if (!amount) return { error: "Informe um valor válido maior que zero. Exemplo: 149,90" };
  if (!isDate(due)) return { error: "Informe a data de vencimento." };

  const payload = {
    description,
    supplier: text(fd, "supplier"),
    category: expenseCategory(text(fd, "category")),
    amount,
    due_date: due,
    recurring: fd.get("recurring") === "on",
    notes: text(fd, "notes"),
    updated_at: new Date().toISOString(),
  };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("expenses").update(payload).eq("id", id)
    : await supabase.from("expenses").insert({ ...payload, created_by: profile.id });
  if (error) {
    return { error: "Não foi possível salvar a despesa. Se a migration 0024 (contas a pagar) ainda não foi aplicada no Supabase, aplique-a e tente de novo." };
  }
  revalidatePath("/finance");
  revalidatePath("/dashboard");
  return { ok: id ? "Despesa atualizada." : "Despesa cadastrada." };
}

/**
 * Marca a despesa como paga (data e forma do formulário). Se for recorrente
 * mensal, gera a conta do mês seguinte uma única vez (índice único no banco
 * impede duplicar em clique duplo ou reabertura).
 */
export async function markExpensePaid(id: string, fd: FormData) {
  const profile = await requireAdmin();
  const paidAt = text(fd, "paid_at");
  const supabase = await createClient();
  const { data: expense } = await supabase
    .from("expenses")
    .select("id, description, supplier, category, amount, due_date, status, recurring, notes")
    .eq("id", id)
    .single();
  if (!expense || expense.status === "paid" || expense.status === "cancelled") return;

  // Guarda pelo status lido: clique duplo/concorrência não paga duas vezes.
  const { data: updated, error } = await supabase.from("expenses").update({
    status: "paid",
    paid_at: isDate(paidAt) ? paidAt : todayISO(),
    payment_method: expenseMethod(text(fd, "payment_method")),
    updated_at: new Date().toISOString(),
  }).eq("id", id).eq("status", expense.status).select("id");
  if (error || !updated?.length) return;

  if (expense.recurring) {
    // Sem upsert: o índice único é parcial (where recurrence_parent_id is
    // not null) e o Postgres não infere esse conflito sem o predicado, o
    // que fazia a geração falhar em silêncio. Verifica antes e insere;
    // o índice continua barrando duplicidade em corrida (23505 = já existe).
    const nextDue = addMonths(expense.due_date, 1);
    const { data: existing, error: checkError } = await supabase
      .from("expenses")
      .select("id")
      .eq("recurrence_parent_id", expense.id)
      .eq("due_date", nextDue)
      .maybeSingle();
    if (checkError) {
      console.error("contas-a-pagar: falha ao verificar recorrência", checkError.code, checkError.message);
    } else if (!existing) {
      const { error: insertError } = await supabase.from("expenses").insert({
        description: expense.description,
        supplier: expense.supplier,
        category: expense.category,
        amount: expense.amount,
        due_date: nextDue,
        status: "pending",
        recurring: true,
        recurrence_parent_id: expense.id,
        notes: expense.notes,
        created_by: profile.id,
      });
      if (insertError && insertError.code !== "23505") {
        // A conta paga permanece; o erro fica registrado para diagnóstico.
        console.error("contas-a-pagar: falha ao gerar mês seguinte", insertError.code, insertError.message);
      }
    }
  }
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}

export async function reopenExpense(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("expenses")
    .update({ status: "pending", paid_at: null, payment_method: null, updated_at: new Date().toISOString() })
    .eq("id", id);
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}

export async function cancelExpense(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("expenses")
    .update({ status: "cancelled", paid_at: null, payment_method: null, updated_at: new Date().toISOString() })
    .eq("id", id);
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}

export async function deleteExpense(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("expenses").delete().eq("id", id);
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}
