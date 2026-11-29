"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth";
import { text, type FormState } from "@/lib/form";

export async function updateProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireProfile();
  const full_name = text(fd, "full_name");
  if (!full_name) return { error: "Informe seu nome." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name, job_title: text(fd, "job_title"), phone: text(fd, "phone") })
    .eq("id", profile.id);
  if (error) return { error: "Não foi possível salvar. Tente novamente." };

  revalidatePath("/", "layout");
  return { ok: "Perfil atualizado." };
}

export async function changePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireProfile();
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (password.length < 8) return { error: "A senha precisa ter pelo menos 8 caracteres." };
  if (password !== confirm) return { error: "As senhas não conferem." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Não foi possível alterar a senha. Tente novamente." };
  return { ok: "Senha alterada." };
}
