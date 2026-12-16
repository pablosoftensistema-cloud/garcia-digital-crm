import { NextResponse } from "next/server";
import { rateLimited } from "@/lib/fabrisia/session";
import { createClient } from "@/lib/supabase/server";
export const runtime = "nodejs";

/** Ações públicas do agendamento: lista de espera, clube, remarcar/cancelar e satisfação. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin"), host = req.headers.get("host");
  if (origin && host) {
    try { if (new URL(origin).host !== host) return NextResponse.json({ error: "Pedido inválido." }, { status: 403 }); }
    catch { return NextResponse.json({ error: "Pedido inválido." }, { status: 403 }); }
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconhecido";
  if (rateLimited(`agendamento-publico:${ip}`, 10, 60 * 60 * 1000))
    return NextResponse.json({ error: "Muitos envios. Aguarde um pouco." }, { status: 429 });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Pedido inválido." }, { status: 400 }); }
  const action = String(b.action ?? "");
  const supabase = await createClient();
  const str = (k: string, n = 160) => String(b[k] ?? "").trim().slice(0, n);

  if (action === "waitlist" || action === "club") {
    if (b.consent !== true) return NextResponse.json({ error: "Autorize o contato para continuar." }, { status: 400 });
    if (str("name", 120).length < 2 || str("phone", 40).replace(/\D/g, "").length < 10)
      return NextResponse.json({ error: "Confira nome e WhatsApp com DDD." }, { status: 400 });
    const { data, error } = action === "waitlist"
      ? await supabase.rpc("submit_waitlist", {
          p_slug: str("slug", 80), p_name: str("name", 120), p_phone: str("phone", 40),
          p_service: str("service", 120), p_preferred_at: str("preferred_at", 40) || null,
          p_hp: str("contact_ref", 80) })
      : await supabase.rpc("submit_club_interest", {
          p_slug: str("slug", 80), p_name: str("name", 120), p_phone: str("phone", 40),
          p_plan: str("plan"), p_hp: str("contact_ref", 80) });
    if (error || data === false) return NextResponse.json({ error: "Não foi possível enviar agora." }, { status: 409 });
    return NextResponse.json({ ok: true });
  }
  if (action === "manage") {
    const token = str("token", 60);
    if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ error: "Link inválido." }, { status: 400 });
    const { data, error } = await supabase.rpc("manage_booking", {
      p_token: token, p_action: str("manage_action", 20),
      p_new_starts_at: str("new_starts_at", 40) || null });
    if (error || data === false)
      return NextResponse.json({ error: "Não foi possível. O horário pode estar ocupado ou o link expirou." }, { status: 409 });
    return NextResponse.json({ ok: true });
  }
  if (action === "satisfaction") {
    const token = str("token", 60);
    const rating = Number(b.rating);
    if (!/^[0-9a-f-]{36}$/i.test(token) || !(rating >= 1 && rating <= 5))
      return NextResponse.json({ error: "Escolha uma nota de 1 a 5." }, { status: 400 });
    const { data, error } = await supabase.rpc("submit_satisfaction", {
      p_token: token, p_rating: rating, p_comment: str("comment", 600), p_name: str("name", 120) });
    if (error || data === false) return NextResponse.json({ error: "Não foi possível enviar agora." }, { status: 409 });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
}
