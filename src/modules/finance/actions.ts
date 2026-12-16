"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { isDate, parseMoney, text, type FormState } from "@/lib/form";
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
