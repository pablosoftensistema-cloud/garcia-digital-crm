import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const EVENTS = new Set(["conversa", "prompt_montado"]);
const CHANNELS = new Set([
  "status", "google", "grupo", "instagram", "qr", "cartao", "apresentacao", "demonstracao",
]);

/**
 * Registra métricas do funil da Fabrisia pública com a pergunta do visitante
 * e o canal de origem, para a equipe ver o que foi conversado. Visitante que
 * não deixa nome/telefone continua anônimo: só a pergunta fica registrada.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as
    | { event?: unknown; detail?: unknown; channel?: unknown }
    | null;
  const event = typeof body?.event === "string" ? body.event : "";
  if (!EVENTS.has(event)) return NextResponse.json({ ok: false }, { status: 400 });
  const detail = typeof body?.detail === "string" ? body.detail.trim().slice(0, 300) : "";
  const channel =
    typeof body?.channel === "string" && CHANNELS.has(body.channel) ? body.channel : null;
  const supabase = await createClient();
  await supabase.rpc("log_fabrisia_event", {
    p_event: event,
    p_detail: detail || null,
    p_channel: channel,
  });
  return NextResponse.json({ ok: true });
}
