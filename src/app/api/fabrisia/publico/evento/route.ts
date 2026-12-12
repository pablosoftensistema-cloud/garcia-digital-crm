import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const EVENTS = new Set(["conversa", "prompt_montado"]);

/** Registra métricas do funil da Fabrisia pública (sem dados pessoais). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { event?: unknown } | null;
  const event = typeof body?.event === "string" ? body.event : "";
  if (!EVENTS.has(event)) return NextResponse.json({ ok: false }, { status: 400 });
  const supabase = await createClient();
  await supabase.rpc("log_fabrisia_event", { p_event: event });
  return NextResponse.json({ ok: true });
}
