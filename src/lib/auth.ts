import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";
import { canAccessModule } from "@/lib/modules";

/** Retorna o usuário logado e seu perfil, ou envia para o login. */
export async function requireProfile(): Promise<Profile> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.active) {
    await supabase.auth.signOut();
    redirect("/login?erro=acesso");
  }
  return profile as Profile;
}

/** Perfil logado ou null (para rotas de API, que respondem 401/403 sem redirecionar). */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  if (!profile || !profile.active) return null;
  return profile as Profile;
}

export async function requireAdmin(): Promise<Profile> {
  const profile = await requireProfile();
  if (profile.role !== "admin") redirect("/dashboard");
  return profile;
}

/** Equipe interna (administradores e funcionários). Clientes vão para o portal. */
export async function requireStaff(): Promise<Profile> {
  const profile = await requireProfile();
  if (profile.role === "client") redirect("/portal");
  return profile;
}

/** Equipe com o módulo liberado; sem liberação, volta ao Painel. Admin acessa tudo. */
export async function requireModule(key: string): Promise<Profile> {
  const profile = await requireStaff();
  if (!canAccessModule(profile, key)) redirect("/dashboard");
  return profile;
}
