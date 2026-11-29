"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(_prev: { error?: string } | undefined, formData: FormData) {
  const supabase = await createClient();
  // Clientes entram com CPF/CNPJ; a equipe, com e-mail.
  const raw = String(formData.get("email") ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  const email = !raw.includes("@") && (digits.length === 11 || digits.length === 14)
    ? `${digits}@clientes.garciadigital.app`
    : raw;
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: String(formData.get("password") ?? ""),
  });
  if (error) return { error: "Usuário ou senha incorretos." };
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
