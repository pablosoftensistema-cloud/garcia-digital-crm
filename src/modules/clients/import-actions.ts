"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { normPhone, type Contact } from "@/lib/contacts";
import type { FormState } from "@/lib/form";

export async function importContacts(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const destination = fd.get("destination") === "leads" ? "leads" : "clients";

  let contacts: Contact[];
  try { contacts = JSON.parse(String(fd.get("contacts") ?? "[]")); } catch { return { error: "Arquivo inválido." }; }
  contacts = contacts.filter((c) => c && typeof c.name === "string" && c.name.trim()).slice(0, 1500);
  if (contacts.length === 0) return { error: "Selecione ao menos um contato." };

  const supabase = await createClient();

  // Evita duplicados também no servidor (telefone ou e-mail já cadastrados)
  const [{ data: cl }, { data: ld }] = await Promise.all([
    supabase.from("clients").select("phone, email"),
    supabase.from("leads").select("phone, email"),
  ]);
  const phones = new Set<string>(), emails = new Set<string>();
  for (const r of [...(cl ?? []), ...(ld ?? [])]) {
    if (r.phone) phones.add(normPhone(r.phone));
    if (r.email) emails.add(r.email.toLowerCase());
  }
  const fresh = contacts.filter((c) => {
    const p = normPhone(c.phone), e = (c.email || "").toLowerCase();
    return !((p && phones.has(p)) || (e && emails.has(e)));
  });
  if (fresh.length === 0) return { ok: "Todos os contatos selecionados já estavam cadastrados." };


if (destination === "clients") {
  const rows = fresh.map((c) => ({
    type: c.org ? "pj" : "pf",
    name: (c.org || c.name).trim(),
    phone: c.phone || null,
    email: c.email || null,
    notes: c.org ? `Contato: ${c.name.trim()}` : null,
    created_by: profile.id,
  }));

  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase
      .from("clients")
      .insert(rows.slice(i, i + 200));

    if (error) {
      return {
        error: `Falhou ao importar clientes (lote ${i / 200 + 1}). Os lotes anteriores foram salvos.`,
      };
    }
  }
} else {
  const rows = fresh.map((c) => ({
    name: c.name.trim(),
    company: c.org || null,
    phone: c.phone || null,
    email: c.email || null,
    source: "Contatos do celular",
    owner_id: profile.id,
  }));

  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase
      .from("leads")
      .insert(rows.slice(i, i + 200));

    if (error) {
      return {
        error: `Falhou ao importar leads (lote ${i / 200 + 1}). Os lotes anteriores foram salvos.`,
      };
    }
  }
}

  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from(destination).insert(rows.slice(i, i + 200));
    if (error) return { error: `Falhou ao importar (lote ${i / 200 + 1}). Os lotes anteriores foram salvos.` };
  }

  revalidatePath("/clients"); revalidatePath("/leads");
  const skipped = contacts.length - fresh.length;
  return { ok: `${fresh.length} contatos importados${skipped ? ` (${skipped} já existiam)` : ""}.` };
}
