import { createClient } from "@supabase/supabase-js";

/** Cliente com chave de serviço. Só no servidor; nunca importe em componentes de cliente. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
