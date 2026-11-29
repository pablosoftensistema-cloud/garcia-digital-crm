"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { onlyDigits } from "@/lib/utils";

export type AccessState = { error?: string; ok?: string; login?: string; password?: string } | undefined;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
const genPassword = () => Array.from(randomBytes(10), (b) => ALPHABET[b % ALPHABET.length]).join("");

/** Cria o acesso do cliente (login = CPF/CNPJ) ou gera uma nova senha provisória se já existir. */
export async function grantPortalAccess(clientId: string, _prev: AccessState): Promise<AccessState> {
  await requireAdmin();
  const admin = createAdminClient();
  if (!admin) {
    return { error: "Falta configurar a chave SUPABASE_SERVICE_ROLE_KEY no .env.local (e na Vercel). Veja o README." };
  }

  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("name, document").eq("id", clientId).single();
  if (!client) return { error: "Cliente não encontrado." };
  const digits = onlyDigits(client.document ?? "");
  if (digits.length !== 11 && digits.length !== 14) {
    return { error: "Cadastre o CPF ou CNPJ do cliente antes de criar o acesso." };
  }

  const password = genPassword();
  const { data: existing } = await supabase
    .from("profiles").select("id").eq("client_id", clientId).eq("role", "client").maybeSingle();

  let userId = existing?.id as string | undefined;
  if (userId) {
    const { error } = await admin.auth.admin.updateUserById(userId, { password, ban_duration: "none" });
    if (error) return { error: "Não foi possível gerar a nova senha." };
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: `${digits}@clientes.garciadigital.app`,
      password,
      email_confirm: true,
      user_metadata: { full_name: client.name },
    });
    if (error || !data.user) return { error: "Não foi possível criar o acesso. Esse CPF/CNPJ já pode ter um usuário cadastrado." };
    userId = data.user.id;
  }

  const { error: pErr } = await admin
    .from("profiles")
    .update({ role: "client", client_id: clientId, active: true, full_name: client.name })
    .eq("id", userId);
  if (pErr) return { error: "O acesso foi criado, mas não foi possível vincular ao cliente." };

  revalidatePath(`/clients/${clientId}`);
  return { ok: existing ? "Nova senha provisória gerada." : "Acesso criado.", login: digits, password };
}

export async function revokePortalAccess(clientId: string, _prev: AccessState): Promise<AccessState> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ active: false }).eq("client_id", clientId).eq("role", "client");
  if (error) return { error: "Não foi possível bloquear o acesso." };

  const admin = createAdminClient();
  if (admin) {
    const { data } = await supabase.from("profiles").select("id").eq("client_id", clientId).eq("role", "client").maybeSingle();
    if (data) await admin.auth.admin.updateUserById(data.id, { ban_duration: "876000h" });
  }
  revalidatePath(`/clients/${clientId}`);
  return { ok: "Acesso bloqueado." };
}
