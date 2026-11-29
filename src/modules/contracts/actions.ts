"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { addMonths, isDate, parseMoney, text, type FormState } from "@/lib/form";
import { CONTRACT_STATUS } from "./constants";

export async function saveContract(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();

  const client_id = text(fd, "client_id");
  const title = text(fd, "title");
  if (!client_id) return { error: "Escolha o cliente." };
  if (!title) return { error: "Informe o nome do contrato ou serviço." };

  const monthly = parseMoney(text(fd, "monthly_value"));
  const setup = parseMoney(text(fd, "setup_value"));
  if (monthly === undefined || setup === undefined) return { error: "Valor inválido. Exemplo: 1500,00" };

  const start = text(fd, "start_date");
  const end = text(fd, "end_date");
  if ((start && !isDate(start)) || (end && !isDate(end))) return { error: "Data inválida." };
  if (start && end && end < start) return { error: "O fim da vigência não pode ser antes do início." };

  const status = String(fd.get("status"));
  const payload = {
    client_id, title,
    description: text(fd, "description"),
    monthly_value: monthly ?? 0,
    setup_value: setup ?? 0,
    recurring: fd.get("recurring") === "on",
    start_date: start, end_date: end,
    status: CONTRACT_STATUS.some((s) => s.value === status) ? status : "draft",
  };

  const supabase = await createClient();
  let contractId = id;
  if (id) {
    const { error } = await supabase.from("contracts").update(payload).eq("id", id);
    if (error) return { error: "Não foi possível salvar. Tente novamente." };
  } else {
    const { data, error } = await supabase
      .from("contracts").insert({ ...payload, created_by: admin.id }).select("id").single();
    if (error) return { error: "Não foi possível salvar. Tente novamente." };
    contractId = data.id;
  }

  revalidatePath("/contracts");
  revalidatePath("/dashboard");
  redirect(`/contracts/${contractId}`);
}

export async function deleteContract(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("contracts").delete().eq("id", id);
  revalidatePath("/contracts");
  redirect("/contracts");
}

/** Gera as cobranças mensais do contrato (e, opcionalmente, a taxa de implantação). */
export async function generatePayments(contractId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const months = Number(fd.get("months"));
  const firstDue = text(fd, "first_due");
  if (!Number.isInteger(months) || months < 1 || months > 36) return { error: "Informe de 1 a 36 meses." };
  if (!isDate(firstDue)) return { error: "Informe a data do primeiro vencimento." };

  const supabase = await createClient();
  const { data: c } = await supabase
    .from("contracts").select("client_id, title, monthly_value, setup_value").eq("id", contractId).single();
  if (!c) return { error: "Contrato não encontrado." };
  if (Number(c.monthly_value) <= 0) return { error: "O contrato não tem valor mensal. Edite o contrato primeiro." };

  const rows = Array.from({ length: months }, (_, i) => ({
    client_id: c.client_id,
    contract_id: contractId,
    description: `Mensalidade ${i + 1}/${months} · ${c.title}`,
    amount: c.monthly_value,
    due_date: addMonths(firstDue!, i),
  }));
  if (fd.get("include_setup") === "on" && Number(c.setup_value) > 0) {
    rows.unshift({
      client_id: c.client_id, contract_id: contractId,
      description: `Implantação · ${c.title}`, amount: c.setup_value, due_date: firstDue!,
    });
  }

  const { error } = await supabase.from("payments").insert(rows);
  if (error) return { error: "Não foi possível gerar as cobranças." };

  revalidatePath("/finance");
  revalidatePath(`/contracts/${contractId}`);
  return { ok: `${rows.length} cobranças geradas. Veja no Financeiro.` };
}
