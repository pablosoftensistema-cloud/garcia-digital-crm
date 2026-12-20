"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { text, type FormState } from "@/lib/form";

const FIELDS = [
  "trade_name", "legal_name", "cnpj", "address", "city", "state", "email", "phone",
  "representative_name", "representative_document", "representative_role", "representative2_name", "representative2_document", "representative2_role", "court_city", "pix_key",
] as const;

export async function saveCompany(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const payload: Record<string, string | null> = {};
  for (const f of FIELDS) payload[f] = text(fd, f);
  if (!payload.trade_name) payload.trade_name = "Garcia Digital";

  const supabase = await createClient();
  const { error } = await supabase.from("company_settings").update(payload).eq("id", true);
  if (error) return { error: "Não foi possível salvar. Tente novamente." };

  revalidatePath("/quotes");
  revalidatePath("/contracts");
  return { ok: "Dados da empresa salvos." };
}
