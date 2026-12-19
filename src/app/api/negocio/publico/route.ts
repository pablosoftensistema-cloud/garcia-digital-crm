import { NextResponse } from "next/server";
import { rateLimited } from "@/lib/fabrisia/session";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { formatBRL } from "@/lib/utils";

export const runtime = "nodejs";

// Ações públicas dos produtos do cliente (77, 78, 82, 84, 86, 88):
// pedido, voto, reserva de presente e cartão fidelidade. Mesmas
// proteções do agendamento público: mesma origem, limite por IP,
// consentimento obrigatório e honeypot. Preço/estoque/regras são
// conferidos no banco pelas funções da migration 0016.
export async function POST(req: Request) {
  const origin = req.headers.get("origin"), host = req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return NextResponse.json({ error: "Pedido inválido." }, { status: 403 });
    } catch {
      return NextResponse.json({ error: "Pedido inválido." }, { status: 403 });
    }
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconhecido";
  if (rateLimited(`negocio-publico:${ip}`, 15, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Muitos envios. Aguarde um pouco." }, { status: 429 });
  }
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const action = String(b.action ?? "");
  const str = (k: string, n = 160) => String(b[k] ?? "").trim().slice(0, n);
  const slug = str("slug", 80);
  const name = str("name", 120);
  const phone = str("phone", 40);
  const hp = str("contact_ref", 80);
  const supabase = await createClient();

  const needsContact = ["order", "poll_vote", "gift_reserve", "loyalty_enroll"].includes(action);
  if (needsContact) {
    if (b.consent !== true) {
      return NextResponse.json({ error: "Autorize o contato para continuar." }, { status: 400 });
    }
    if (name.length < 2 || phone.replace(/\D/g, "").length < 10) {
      return NextResponse.json({ error: "Confira nome e WhatsApp com DDD." }, { status: 400 });
    }
  }

  if (action === "order") {
    const kind = str("kind", 20);
    const items = Array.isArray(b.items) ? b.items.slice(0, 50) : [];
    if (!["menu", "catalog", "promo"].includes(kind) || items.length === 0) {
      return NextResponse.json({ error: "Escolha pelo menos um item." }, { status: 400 });
    }
    const { data, error } = await supabase.rpc("submit_business_order", {
      p_slug: slug, p_kind: kind, p_name: name, p_phone: phone,
      p_items: items, p_notes: str("notes", 600), p_consent: true, p_hp: hp,
    });
    if (error || !data?.ok) {
      return NextResponse.json(
        { error: "Não foi possível registrar o pedido. Algum item pode ter acabado — confira e tente de novo." },
        { status: 409 },
      );
    }
    // Pedido no WhatsApp do negócio, já montado para o visitante enviar.
    const wa = waNumber(data.whatsapp_phone);
    const lines = (data.items as { name: string; qty: number; unit_price: number | null }[])
      .map((i) => `• ${i.qty}× ${i.name}${i.unit_price != null ? ` — ${formatBRL(i.unit_price * i.qty)}` : " — a consultar"}`);
    const message = [
      `Olá, ${data.business_name}! Sou ${name} e quero fazer um pedido:`,
      ...lines,
      data.total != null ? `Total: ${formatBRL(data.total)}` : "Pode me confirmar o total?",
      str("notes", 600) ? `Obs.: ${str("notes", 600)}` : "",
    ].filter(Boolean).join("\n");
    return NextResponse.json({
      ok: true,
      total: data.total,
      wa: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(message)}` : null,
    });
  }

  if (action === "poll_vote") {
    const { data, error } = await supabase.rpc("submit_poll_vote", {
      p_slug: slug, p_poll: str("poll_id", 60), p_option: str("option_id", 60),
      p_name: name, p_phone: phone, p_consent: true, p_hp: hp,
    });
    if (error || data !== true) {
      return NextResponse.json(
        { error: "Não foi possível votar. Talvez este telefone já tenha votado nesta enquete." },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "gift_reserve") {
    const { data, error } = await supabase.rpc("reserve_gift_item", {
      p_slug: slug, p_item: str("item_id", 60), p_name: name, p_phone: phone,
      p_message: str("message", 600), p_consent: true, p_hp: hp,
    });
    if (error || data !== true) {
      return NextResponse.json(
        { error: "Não foi possível reservar. Este presente pode já ter atingido a quantidade desejada." },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "loyalty_enroll") {
    const { data, error } = await supabase.rpc("enroll_loyalty_card", {
      p_slug: slug, p_name: name, p_phone: phone, p_consent: true, p_hp: hp,
    });
    if (error || !data) {
      return NextResponse.json({ error: "Não foi possível criar o cartão agora." }, { status: 409 });
    }
    if (data.already) {
      return NextResponse.json(
        { error: "Este telefone já tem cartão fidelidade aqui. Peça o link do seu cartão no balcão ou pelo WhatsApp do negócio." },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true, card_url: data.token ? `/fidelidade/${data.token}` : null });
  }

  return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
}
