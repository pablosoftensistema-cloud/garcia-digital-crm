"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { isDate, parseMoney, text, type FormState } from "@/lib/form";
import { todayISO } from "@/lib/utils";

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

export async function markPaid(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("payments").update({ status: "paid", paid_at: todayISO() }).eq("id", id);
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}

export async function reopenPayment(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("payments").select("due_date").eq("id", id).single();
  if (!data) return;
  await supabase.from("payments")
    .update({ status: data.due_date < todayISO() ? "overdue" : "pending", paid_at: null }).eq("id", id);
  revalidatePath("/finance");
}

export async function cancelPayment(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("payments").update({ status: "cancelled", paid_at: null }).eq("id", id);
  revalidatePath("/finance");
}

export async function deletePayment(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("payments").delete().eq("id", id);
  revalidatePath("/finance");
}
