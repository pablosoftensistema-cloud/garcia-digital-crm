"use server";

import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";

/** Registra no histórico que a conversa de WhatsApp foi aberta com a mensagem. */
export async function logMessage(kind: "client" | "lead", id: string, message: string) {
  const profile = await requireStaff();
  const supabase = await createClient();
  await supabase.from("interactions").insert({
    client_id: kind === "client" ? id : null,
    lead_id: kind === "lead" ? id : null,
    kind: "whatsapp",
    summary: `Mensagem enviada por WhatsApp: ${message.slice(0, 500)}`,
    created_by: profile.id,
  });
}
