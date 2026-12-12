import { createClient } from "@/lib/supabase/server";

export type FabrisiaRole = "admin" | "employee" | "client";

export type FabrisiaUser = { id: string; name: string; role: FabrisiaRole };

/** Usuário logado e ativo, ou null. A Fabrisia só atende quem está dentro do sistema. */
export async function getFabrisiaUser(): Promise<FabrisiaUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, active")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.active) return null;
  return {
    id: user.id,
    name: (profile.full_name as string) ?? "",
    role: profile.role as FabrisiaRole,
  };
}

// Limite simples por usuário (por instância do servidor) para proteger a cota gratuita do Gemini.
const hits = new Map<string, number[]>();

export function rateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  return false;
}
