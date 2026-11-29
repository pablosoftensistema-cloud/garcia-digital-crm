"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { parseMoney, text, type FormState } from "@/lib/form";

export async function saveProduct(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = text(fd, "name");
  const price = parseMoney(text(fd, "price"));
  if (!name) return { error: "Informe o nome do produto." };
  if (price === undefined) return { error: "Valor inválido. Exemplo: 2500,00" };

  const payload = {
    name, price: price ?? 0,
    description: text(fd, "description"),
    sku: text(fd, "sku"),
    recurring: fd.get("recurring") === "on",
    active: fd.get("active") === "on",
  };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("products").update(payload).eq("id", id)
    : await supabase.from("products").insert(payload);
  if (error) return { error: "Não foi possível salvar. Tente novamente." };

  revalidatePath("/products");
  redirect("/products");
}

export async function deleteProduct(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("products").delete().eq("id", id);
  revalidatePath("/products");
}

export async function importProducts(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  let rows: { name: string; price: number; sku: string | null; recurring: boolean }[];
  try { rows = JSON.parse(String(fd.get("rows") ?? "[]")); } catch { return { error: "Arquivo inválido." }; }
  rows = rows.filter((r) => r.name && Number.isFinite(r.price)).slice(0, 2000);
  if (rows.length === 0) return { error: "Nenhum produto para importar." };

  const supabase = await createClient();
  const { data: existing } = await supabase.from("products").select("name");
  const have = new Set((existing ?? []).map((p) => p.name.trim().toLowerCase()));
  const fresh = rows.filter((r) => !have.has(r.name.trim().toLowerCase()));
  if (fresh.length === 0) return { ok: "Todos esses produtos já estão cadastrados." };

  const { error } = await supabase.from("products").insert(
    fresh.map((r) => ({ name: r.name.trim(), price: r.price, sku: r.sku, recurring: r.recurring })),
  );
  if (error) return { error: "Não foi possível importar. Tente novamente." };

  revalidatePath("/products");
  return { ok: `${fresh.length} produtos importados${rows.length > fresh.length ? ` (${rows.length - fresh.length} já existiam)` : ""}.` };
}
