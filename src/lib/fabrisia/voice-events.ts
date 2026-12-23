import { createAdminClient } from "@/lib/supabase/admin";

export type FabrisiaVoiceChannel = "crm" | "publico";
export type FabrisiaVoiceOutcome = "success" | "quota_refused" | "error";

/**
 * Registra uma tentativa real de geração de voz para medir recusas por cota.
 * Nunca guarda texto falado, áudio, nome, telefone, IP ou segredo — só canal,
 * resultado, código curto do erro e horário (default do banco).
 * Falha ao registrar nunca pode quebrar a voz: qualquer erro é engolido.
 */
export async function recordFabrisiaVoiceEvent(
  channel: FabrisiaVoiceChannel,
  outcome: FabrisiaVoiceOutcome,
  errorCode?: string | null,
): Promise<void> {
  try {
    const admin = createAdminClient();
    if (!admin) return;
    await admin.from("fabrisia_voice_events").insert({
      channel,
      outcome,
      error_code: errorCode ? errorCode.slice(0, 64) : null,
    });
  } catch {
    /* registro é observabilidade; a voz continua funcionando sem ele */
  }
}
