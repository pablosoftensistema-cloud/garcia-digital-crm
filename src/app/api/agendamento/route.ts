import { NextResponse } from "next/server";
import { rateLimited } from "@/lib/fabrisia/session";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const origin = req.headers.get("origin"), host = req.headers.get("host");
  if (origin && host) { try { if (new URL(origin).host !== host) return NextResponse.json({error:"Pedido inválido."},{status:403}); } catch { return NextResponse.json({error:"Pedido inválido."},{status:403}); } }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconhecido";
  if (rateLimited(`agendamento:${ip}`, 5, 60*60*1000)) return NextResponse.json({error:"Muitos envios. Aguarde um pouco."},{status:429});
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({error:"Pedido inválido."},{status:400}); }
  if (b.consent !== true) return NextResponse.json({error:"Autorize o contato para agendar."},{status:400});
  const slug=String(b.slug??"").slice(0,80), name=String(b.name??"").trim().slice(0,120),
    phone=String(b.phone??"").trim().slice(0,40), service=String(b.service??"").trim().slice(0,120),
    startsAt=String(b.starts_at??"");
  if (name.length<2 || phone.replace(/\D/g,"").length<10 || !startsAt)
    return NextResponse.json({error:"Confira nome, WhatsApp com DDD e horário."},{status:400});
  const supabase = await createClient();
  const { data: page } = await supabase.rpc("public_booking_page", { p_slug: slug });
  if (!page) return NextResponse.json({error:"Página de agendamento não encontrada."},{status:404});
  const { data, error } = await supabase.rpc("submit_booking", {
    p_slug: slug, p_name: name, p_phone: phone, p_service: service,
    p_starts_at: startsAt, p_hp: String(b.contact_ref ?? ""),
    p_professional: String(b.professional ?? "").slice(0, 80) || null,
    p_recurrence: ["semanal", "mensal"].includes(String(b.recurrence)) ? String(b.recurrence) : null,
    p_birth_date: /^\d{4}-\d{2}-\d{2}$/.test(String(b.birth_date ?? "")) ? String(b.birth_date) : null,
  });
  const result = data as { ok?: boolean; token?: string; count?: number } | null;
  if (error || !result?.ok)
    return NextResponse.json({error:"Esse horário não está mais livre. Escolha outro, por favor."},{status:409});
  const p = page as { business_name?: string; phone?: string };
  const waNum = waNumber(p.phone);
  const when = new Date(startsAt).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",dateStyle:"short",timeStyle:"short"});
  const wa = waNum ? `https://wa.me/${waNum}?text=${encodeURIComponent(`Olá, ${p.business_name ?? ""}! Sou ${name} e acabei de agendar ${service} para ${when}. Meu WhatsApp é ${phone}.`)}` : null;
  return NextResponse.json({ ok: true, wa, token: result?.token ?? null, count: result?.count ?? 1 });
}
