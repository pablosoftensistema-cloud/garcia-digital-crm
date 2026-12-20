"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { DEPARTMENTS, MODULE_KEYS, type Department } from "@/lib/modules";

export type UserState = { error?: string; ok?: string } | undefined;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseForm(fd: FormData) {
  const department = String(fd.get("department") ?? "") as Department;
  const modules = fd.getAll("modules").map(String).filter((m) => MODULE_KEYS.includes(m));
  if (!modules.includes("dashboard")) modules.unshift("dashboard");
  return { department, modules };
}

function validateDepartment(department: string) {
  return (DEPARTMENTS as readonly string[]).includes(department);
}

async function countActiveAdmins(admin: NonNullable<ReturnType<typeof createAdminClient>>, exceptId?: string) {
  const { data } = await admin.from("profiles").select("id").eq("role", "admin").eq("active", true);
  return (data ?? []).filter((p) => p.id !== exceptId).length;
}

/** Cria funcionário: login no Auth (e-mail confirmado) + perfil com função e módulos. */
export async function createEmployee(_prev: UserState, fd: FormData): Promise<UserState> {
  await requireAdmin();
  const admin = createAdminClient();
  if (!admin) return { error: "Falta configurar a chave SUPABASE_SERVICE_ROLE_KEY no servidor." };

  const name = String(fd.get("full_name") ?? "").trim();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const { department, modules } = parseForm(fd);

  if (name.length < 2) return { error: "Informe o nome do funcionário." };
  if (!EMAIL_RE.test(email)) return { error: "Informe um e-mail válido — ele será o login." };
  if (password.length < 8) return { error: "A senha temporária precisa ter pelo menos 8 caracteres." };
  if (!validateDepartment(department)) return { error: "Escolha a função do funcionário." };

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (error || !data.user) {
    return { error: "Não foi possível criar o usuário. Esse e-mail já pode estar cadastrado." };
  }

  const { error: pErr } = await admin.from("profiles").upsert({
    id: data.user.id,
    full_name: name,
    email,
    role: department === "Administrador" ? "admin" : "employee",
    department,
    job_title: department,
    allowed_modules: modules,
    active: true,
    client_id: null,
  });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: "O login foi criado, mas o perfil falhou — usuário removido. Tente de novo." };
  }

  revalidatePath("/usuarios");
  return { ok: `Usuário de ${name} criado (${department}). Passe o e-mail e a senha temporária para ele.` };
}

/** Edita função, módulos liberados e nome de um funcionário. */
export async function updateEmployee(userId: string, _prev: UserState, fd: FormData): Promise<UserState> {
  const me = await requireAdmin();
  const admin = createAdminClient();
  if (!admin) return { error: "Falta configurar a chave SUPABASE_SERVICE_ROLE_KEY no servidor." };

  const name = String(fd.get("full_name") ?? "").trim();
  const { department, modules } = parseForm(fd);
  if (name.length < 2) return { error: "Informe o nome do funcionário." };
  if (!validateDepartment(department)) return { error: "Escolha a função do funcionário." };

  const { data: target } = await admin.from("profiles").select("id, role, active").eq("id", userId).single();
  if (!target) return { error: "Usuário não encontrado." };

  const newRole = department === "Administrador" ? "admin" : "employee";
  if (target.role === "admin" && newRole !== "admin") {
    if (userId === me.id) return { error: "Você não pode tirar o seu próprio acesso de administrador." };
    if ((await countActiveAdmins(admin, userId)) === 0) {
      return { error: "Esse é o último administrador ativo — promova outra pessoa antes." };
    }
  }

  const { error } = await admin.from("profiles").update({
    full_name: name,
    role: newRole,
    department,
    job_title: department,
    allowed_modules: modules,
  }).eq("id", userId);
  if (error) return { error: "Não foi possível salvar as alterações." };

  revalidatePath("/usuarios");
  return { ok: "Alterações salvas." };
}

/** Redefine a senha de um funcionário. */
export async function resetEmployeePassword(userId: string, _prev: UserState, fd: FormData): Promise<UserState> {
  await requireAdmin();
  const admin = createAdminClient();
  if (!admin) return { error: "Falta configurar a chave SUPABASE_SERVICE_ROLE_KEY no servidor." };

  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "A nova senha precisa ter pelo menos 8 caracteres." };

  const { error } = await admin.auth.admin.updateUserById(userId, { password });
  if (error) return { error: "Não foi possível redefinir a senha." };

  revalidatePath("/usuarios");
  return { ok: "Senha redefinida. Passe a nova senha para o funcionário." };
}

/** Desativa (bloqueia login) ou reativa um funcionário. */
export async function setEmployeeActive(userId: string, active: boolean, _prev: UserState): Promise<UserState> {
  const me = await requireAdmin();
  const admin = createAdminClient();
  if (!admin) return { error: "Falta configurar a chave SUPABASE_SERVICE_ROLE_KEY no servidor." };

  if (!active && userId === me.id) return { error: "Você não pode desativar a si mesmo." };

  const { data: target } = await admin.from("profiles").select("id, role").eq("id", userId).single();
  if (!target) return { error: "Usuário não encontrado." };
  if (!active && target.role === "admin" && (await countActiveAdmins(admin, userId)) === 0) {
    return { error: "Esse é o último administrador ativo — promova outra pessoa antes de desativar." };
  }

  const { error } = await admin.from("profiles").update({ active }).eq("id", userId);
  if (error) return { error: "Não foi possível alterar o acesso." };
  await admin.auth.admin.updateUserById(userId, { ban_duration: active ? "none" : "876000h" });

  revalidatePath("/usuarios");
  return { ok: active ? "Usuário reativado." : "Usuário desativado — ele não consegue mais entrar." };
}
