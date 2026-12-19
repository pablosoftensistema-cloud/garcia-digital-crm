"use server";

// Lote 6 — Produtos novos para vender (itens 76–82, 84, 86, 88).
// Equipe gerencia qualquer cliente; o cliente logado no portal gerencia
// só o próprio negócio (client_id vem do perfil, nunca do formulário) e o
// RLS da migration 0016 reforça no banco. Endereço público, produtos
// ativos e mensalidade da Fabrisia (76) só a equipe altera — e a
// mensalidade é apenas configuração, nada aqui cobra.

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth";
import { isDate, parseMoney, text, type FormState } from "@/lib/form";
import {
  CATALOG_KINDS, GIFT_RESERVATION_STATUS, ORDER_STATUS, PRODUCT_FLAGS,
  RECORD_KINDS, SERVICE_ORDER_STATUS, isValidSlug, slugify,
} from "./constants";

const revalidateAll = () => {
  revalidatePath("/produtos-novos");
  revalidatePath("/portal/produtos");
};

const inList = (list: readonly { value: string }[], v: string | null) =>
  !!v && list.some((x) => x.value === v);

type Actor = { profileId: string; isStaff: boolean; clientId: string | null };

async function actor(): Promise<Actor> {
  const profile = await requireProfile();
  return {
    profileId: profile.id,
    isStaff: profile.role !== "client",
    clientId: profile.role === "client" ? profile.client_id : null,
  };
}

/** Cliente alvo: equipe escolhe no formulário; cliente do portal é sempre ele mesmo. */
function targetClient(a: Actor, fd: FormData): string | null {
  if (!a.isStaff) return a.clientId;
  return text(fd, "client_id");
}

const money = (fd: FormData, key: string) => parseMoney(text(fd, key));
const intOrNull = (fd: FormData, key: string) => {
  const raw = text(fd, key);
  if (!raw) return null;
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) ? Math.trunc(n) : undefined;
};

// ───────── Configuração pública + Fabrisia do cliente (76) ─────────

export async function saveProductConfig(_prev: FormState, fd: FormData): Promise<FormState> {
  const a = await actor();
  const clientId = targetClient(a, fd);
  if (!clientId) return { error: "Escolha o cliente." };
  const businessName = text(fd, "business_name");
  if (!businessName || businessName.length < 2) return { error: "Informe o nome do negócio." };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("client_product_configs").select("*").eq("client_id", clientId).maybeSingle();

  const base = {
    client_id: clientId,
    business_name: businessName.slice(0, 120),
    whatsapp_phone: text(fd, "whatsapp_phone")?.slice(0, 40) ?? null,
    greeting: text(fd, "greeting")?.slice(0, 500) ?? null,
    services_text: text(fd, "services_text")?.slice(0, 4000) ?? null,
    knowledge_text: text(fd, "knowledge_text")?.slice(0, 8000) ?? null,
    hours_text: text(fd, "hours_text")?.slice(0, 300) ?? null,
  };

  if (!a.isStaff) {
    // Cliente do portal edita só os textos; sem configuração criada pela
    // equipe, ele não cria endereço nem liga produto sozinho.
    if (!existing) return { error: "A Garcia Digital ainda não configurou os produtos do seu negócio." };
    const { error } = await supabase
      .from("client_product_configs").update(base).eq("client_id", clientId);
    if (error) return { error: "Não foi possível salvar." };
    revalidateAll();
    return { ok: "Informações do negócio salvas." };
  }

  const slug = (text(fd, "slug") ?? slugify(businessName)).toLowerCase();
  if (!isValidSlug(slug)) {
    return { error: "Endereço público inválido: use letras minúsculas, números e hífens (ex.: padaria-do-ze)." };
  }
  const fee = money(fd, "assistant_monthly_fee");
  if (fee === undefined) return { error: "Mensalidade inválida." };
  const flags = Object.fromEntries(
    PRODUCT_FLAGS.map(({ field }) => [field, fd.get(field) === "on"]),
  );
  const { error } = await supabase.from("client_product_configs").upsert(
    { ...base, slug, ...flags, assistant_monthly_fee: fee },
    { onConflict: "client_id" },
  );
  if (error) {
    return {
      error: error.code === "23505"
        ? "Esse endereço público já está em uso por outro cliente."
        : "Não foi possível salvar a configuração.",
    };
  }
  revalidateAll();
  return { ok: `Configuração salva. Página pública: /negocio/${slug}` };
}

// ───────── Itens de cardápio/catálogo/promoção (77, 78, 82) ─────────

export async function saveCatalogItem(_prev: FormState, fd: FormData): Promise<FormState> {
  const a = await actor();
  const clientId = targetClient(a, fd);
  if (!clientId) return { error: "Escolha o cliente." };
  const kind = text(fd, "kind");
  const name = text(fd, "name");
  if (!inList(CATALOG_KINDS, kind)) return { error: "Tipo de item inválido." };
  if (!name) return { error: "Informe o nome do item." };
  const price = money(fd, "price");
  const promoPrice = money(fd, "promo_price");
  if (price === undefined || promoPrice === undefined) return { error: "Preço inválido." };
  const stock = intOrNull(fd, "stock_quantity");
  if (stock === undefined || (stock !== null && stock < 0)) return { error: "Estoque inválido." };
  const imageUrl = text(fd, "image_url");
  if (imageUrl && !imageUrl.startsWith("https://")) return { error: "A foto precisa ser um link https://." };
  const startsAt = text(fd, "starts_at");
  const endsAt = text(fd, "ends_at");
  if (kind === "promo" && endsAt && startsAt && endsAt <= startsAt) {
    return { error: "A promoção precisa terminar depois de começar." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("client_catalog_items").insert({
    client_id: clientId, kind, name: name.slice(0, 160),
    category: text(fd, "category")?.slice(0, 80) ?? null,
    description: text(fd, "description")?.slice(0, 1000) ?? null,
    price, promo_price: kind === "promo" ? promoPrice : null,
    image_url: imageUrl, stock_quantity: stock,
    available: fd.get("available") === "on",
    starts_at: kind === "promo" && startsAt ? new Date(startsAt).toISOString() : null,
    ends_at: kind === "promo" && endsAt ? new Date(endsAt).toISOString() : null,
    position: intOrNull(fd, "position") ?? 0,
  });
  if (error) return { error: "Não foi possível salvar o item." };
  revalidateAll();
  return { ok: "Item salvo." };
}

export async function toggleCatalogItem(itemId: string, fd: FormData) {
  await actor();
  const supabase = await createClient();
  await supabase.from("client_catalog_items")
    .update({ available: fd.get("available") === "on" }).eq("id", itemId);
  revalidateAll();
}

export async function deleteCatalogItem(itemId: string) {
  await actor();
  const supabase = await createClient();
  await supabase.from("client_catalog_items").delete().eq("id", itemId);
  revalidateAll();
}

export async function updateOrderStatus(orderId: string, fd: FormData) {
  await actor();
  const status = text(fd, "status");
  if (!inList(ORDER_STATUS, status)) return;
  const supabase = await createClient();
  await supabase.from("client_orders").update({ status }).eq("id", orderId);
  revalidateAll();
}

// ───────── 79 · Ordem de serviço ─────────

export async function saveServiceOrder(_prev: FormState, fd: FormData): Promise<FormState> {
  const a = await actor();
  const clientId = targetClient(a, fd);
  if (!clientId) return { error: "Escolha o cliente." };
  const customer = text(fd, "customer_name");
  if (!customer) return { error: "Informe o nome do cliente final." };
  const status = text(fd, "status") ?? "received";
  if (!inList(SERVICE_ORDER_STATUS, status)) return { error: "Situação inválida." };
  const budget = money(fd, "budget_amount");
  if (budget === undefined) return { error: "Valor do orçamento inválido." };
  const promised = text(fd, "promised_date");
  if (promised && !isDate(promised)) return { error: "Data prometida inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("client_service_orders").insert({
    client_id: clientId, customer_name: customer.slice(0, 120),
    customer_phone: text(fd, "customer_phone")?.slice(0, 40) ?? null,
    equipment: text(fd, "equipment")?.slice(0, 160) ?? null,
    plate_or_serial: text(fd, "plate_or_serial")?.slice(0, 40) ?? null,
    problem: text(fd, "problem")?.slice(0, 1000) ?? null,
    diagnosis: text(fd, "diagnosis")?.slice(0, 1000) ?? null,
    budget_amount: budget, status, promised_date: promised,
    internal_notes: text(fd, "internal_notes")?.slice(0, 1000) ?? null,
  });
  if (error) return { error: "Não foi possível abrir a ordem de serviço." };
  revalidateAll();
  return { ok: "Ordem de serviço aberta. O link de acompanhamento está na lista abaixo." };
}

export async function updateServiceOrderStatus(orderId: string, fd: FormData) {
  await actor();
  const status = text(fd, "status");
  if (!inList(SERVICE_ORDER_STATUS, status)) return;
  const supabase = await createClient();
  await supabase.from("client_service_orders").update({ status }).eq("id", orderId);
  revalidateAll();
}

export async function deleteServiceOrder(orderId: string) {
  await actor();
  const supabase = await createClient();
  await supabase.from("client_service_orders").delete().eq("id", orderId);
  revalidateAll();
}

// ───────── 80 · Ficha/prontuário simples ─────────

export async function saveCustomerRecord(_prev: FormState, fd: FormData): Promise<FormState> {
  const a = await actor();
  const clientId = targetClient(a, fd);
  if (!clientId) return { error: "Escolha o cliente." };
  const name = text(fd, "customer_name");
  if (!name) return { error: "Informe o nome da pessoa." };
  const kind = text(fd, "kind") ?? "other";
  if (!inList(RECORD_KINDS, kind)) return { error: "Tipo de ficha inválido." };
  for (const key of ["birth_date", "last_visit_at", "next_return_at"]) {
    const v = text(fd, key);
    if (v && !isDate(v)) return { error: "Data inválida na ficha." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("client_customer_records").insert({
    client_id: clientId, customer_name: name.slice(0, 120), kind,
    customer_phone: text(fd, "customer_phone")?.slice(0, 40) ?? null,
    birth_date: text(fd, "birth_date"),
    alerts: text(fd, "alerts")?.slice(0, 1000) ?? null,
    preferences: text(fd, "preferences")?.slice(0, 1000) ?? null,
    notes: text(fd, "notes")?.slice(0, 2000) ?? null,
    last_visit_at: text(fd, "last_visit_at"),
    next_return_at: text(fd, "next_return_at"),
  });
  if (error) return { error: "Não foi possível salvar a ficha." };
  revalidateAll();
  return { ok: "Ficha salva (uso interno do negócio, sem página pública)." };
}

export async function saveRecordEntry(recordId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await actor();
  const summary = text(fd, "summary");
  if (!summary) return { error: "Escreva o que foi feito no atendimento." };
  const entryDate = text(fd, "entry_date");
  if (entryDate && !isDate(entryDate)) return { error: "Data inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("client_record_entries").insert({
    record_id: recordId, summary: summary.slice(0, 2000),
    professional: text(fd, "professional")?.slice(0, 120) ?? null,
    ...(entryDate ? { entry_date: entryDate } : {}),
  });
  if (error) return { error: "Não foi possível registrar o atendimento." };
  // Mantém a última visita da ficha em dia.
  await supabase.from("client_customer_records")
    .update({ last_visit_at: entryDate ?? new Date().toISOString().slice(0, 10) })
    .eq("id", recordId);
  revalidateAll();
  return { ok: "Atendimento registrado na ficha." };
}

export async function deleteCustomerRecord(recordId: string) {
  await actor();
  const supabase = await createClient();
  await supabase.from("client_customer_records").delete().eq("id", recordId);
  revalidateAll();
}

// ───────── 81 · Estoque simples ─────────

export async function saveInventoryItem(_prev: FormState, fd: FormData): Promise<FormState> {
  const a = await actor();
  const clientId = targetClient(a, fd);
  if (!clientId) return { error: "Escolha o cliente." };
  const name = text(fd, "name");
  if (!name) return { error: "Informe o nome do produto em estoque." };
  const quantity = Number((text(fd, "quantity") ?? "0").replace(",", "."));
  const minQuantity = Number((text(fd, "min_quantity") ?? "0").replace(",", "."));
  if (!Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(minQuantity) || minQuantity < 0) {
    return { error: "Quantidade inválida." };
  }
  const cost = money(fd, "cost_amount");
  if (cost === undefined) return { error: "Custo inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("client_inventory_items").insert({
    client_id: clientId, name: name.slice(0, 160),
    sku: text(fd, "sku")?.slice(0, 60) ?? null,
    unit: (text(fd, "unit") ?? "un").slice(0, 20),
    quantity, min_quantity: minQuantity, cost_amount: cost,
    supplier: text(fd, "supplier")?.slice(0, 120) ?? null,
  });
  if (error) {
    return { error: error.code === "23505" ? "Já existe item com esse código (SKU) para o cliente." : "Não foi possível salvar o item de estoque." };
  }
  revalidateAll();
  return { ok: "Item de estoque salvo." };
}

/** Entrada/saída com movimento registrado (função adjust_inventory). */
export async function adjustInventory(itemId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await actor();
  const raw = text(fd, "delta");
  const delta = raw ? Number(raw.replace(",", ".")) : NaN;
  if (!Number.isFinite(delta) || delta === 0) {
    return { error: "Informe a quantidade: positiva para entrada, negativa para saída (ex.: -2)." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("adjust_inventory", {
    p_item: itemId, p_delta: delta, p_reason: text(fd, "reason"),
  });
  if (error || data !== true) {
    return { error: "Não foi possível ajustar. A saída é maior que o estoque atual?" };
  }
  revalidateAll();
  return { ok: delta > 0 ? "Entrada registrada." : "Saída registrada." };
}

export async function deleteInventoryItem(itemId: string) {
  await actor();
  const supabase = await createClient();
  await supabase.from("client_inventory_items").delete().eq("id", itemId);
  revalidateAll();
}

// ───────── 84 · Fidelidade digital ─────────

export async function saveLoyaltyProgram(_prev: FormState, fd: FormData): Promise<FormState> {
  const a = await actor();
  const clientId = targetClient(a, fd);
  if (!clientId) return { error: "Escolha o cliente." };
  const stamps = intOrNull(fd, "stamps_required");
  if (stamps === undefined || stamps === null || stamps < 2 || stamps > 60) {
    return { error: "Carimbos para a recompensa: entre 2 e 60." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("client_loyalty_programs").upsert(
    {
      client_id: clientId,
      title: (text(fd, "title") ?? "Cartão fidelidade").slice(0, 120),
      stamps_required: stamps,
      reward_text: text(fd, "reward_text")?.slice(0, 300) ?? null,
    },
    { onConflict: "client_id" },
  );
  if (error) return { error: "Não foi possível salvar o programa de fidelidade." };
  revalidateAll();
  return { ok: "Programa de fidelidade salvo." };
}

/** Carimbar (+1), tirar carimbo (-1) ou resgatar a recompensa. */
export async function updateLoyaltyCard(cardId: string, fd: FormData) {
  await actor();
  const action = text(fd, "action");
  const supabase = await createClient();
  const { data: card } = await supabase
    .from("client_loyalty_cards").select("client_id, stamps, rewards_redeemed")
    .eq("id", cardId).maybeSingle();
  if (!card) return;
  if (action === "stamp") {
    await supabase.from("client_loyalty_cards")
      .update({ stamps: card.stamps + 1 }).eq("id", cardId);
  } else if (action === "unstamp" && card.stamps > 0) {
    await supabase.from("client_loyalty_cards")
      .update({ stamps: card.stamps - 1 }).eq("id", cardId);
  } else if (action === "redeem") {
    const { data: program } = await supabase
      .from("client_loyalty_programs").select("stamps_required")
      .eq("client_id", card.client_id).maybeSingle();
    const required = program?.stamps_required ?? 10;
    if (card.stamps >= required) {
      await supabase.from("client_loyalty_cards").update({
        stamps: card.stamps - required,
        rewards_redeemed: card.rewards_redeemed + 1,
      }).eq("id", cardId);
    }
  }
  revalidateAll();
}

export async function deleteLoyaltyCard(cardId: string) {
  await actor();
  const supabase = await createClient();
  await supabase.from("client_loyalty_cards").delete().eq("id", cardId);
  revalidateAll();
}

// ───────── 86 · Enquetes ─────────

export async function savePoll(_prev: FormState, fd: FormData): Promise<FormState> {
  const a = await actor();
  const clientId = targetClient(a, fd);
  if (!clientId) return { error: "Escolha o cliente." };
  const question = text(fd, "question");
  if (!question || question.length < 3) return { error: "Escreva a pergunta da enquete." };
  const options = (text(fd, "options") ?? "")
    .split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 12);
  if (options.length < 2) return { error: "Informe pelo menos 2 opções, uma por linha." };
  const endsAt = text(fd, "ends_at");
  const supabase = await createClient();
  const { data: poll, error } = await supabase.from("client_polls").insert({
    client_id: clientId, question: question.slice(0, 300),
    enabled: fd.get("enabled") === "on",
    show_results: fd.get("show_results") === "on",
    ends_at: endsAt ? new Date(endsAt).toISOString() : null,
  }).select("id").single();
  if (error || !poll) return { error: "Não foi possível criar a enquete." };
  const { error: optError } = await supabase.from("client_poll_options").insert(
    options.map((label, i) => ({ poll_id: poll.id, label: label.slice(0, 160), position: i })),
  );
  if (optError) {
    await supabase.from("client_polls").delete().eq("id", poll.id);
    return { error: "Não foi possível salvar as opções da enquete." };
  }
  revalidateAll();
  return { ok: "Enquete criada." };
}

export async function togglePoll(pollId: string, fd: FormData) {
  await actor();
  const supabase = await createClient();
  await supabase.from("client_polls")
    .update({ enabled: fd.get("enabled") === "on" }).eq("id", pollId);
  revalidateAll();
}

export async function deletePoll(pollId: string) {
  await actor();
  const supabase = await createClient();
  await supabase.from("client_polls").delete().eq("id", pollId);
  revalidateAll();
}

// ───────── 88 · Lista de presentes/eventos ─────────

export async function saveGiftList(_prev: FormState, fd: FormData): Promise<FormState> {
  const a = await actor();
  const clientId = targetClient(a, fd);
  if (!clientId) return { error: "Escolha o cliente." };
  const title = text(fd, "title");
  if (!title) return { error: "Informe o título da lista (ex.: Chá de bebê da Ana)." };
  const eventDate = text(fd, "event_date");
  if (eventDate && !isDate(eventDate)) return { error: "Data do evento inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("client_gift_lists").insert({
    client_id: clientId, title: title.slice(0, 160), event_date: eventDate,
    message: text(fd, "message")?.slice(0, 1000) ?? null,
    enabled: fd.get("enabled") === "on",
  });
  if (error) return { error: "Não foi possível criar a lista." };
  revalidateAll();
  return { ok: "Lista de presentes criada. Adicione os itens abaixo." };
}

export async function saveGiftItem(listId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await actor();
  const name = text(fd, "name");
  if (!name) return { error: "Informe o nome do presente." };
  const price = money(fd, "price");
  if (price === undefined) return { error: "Preço inválido." };
  const qty = intOrNull(fd, "desired_quantity") ?? 1;
  if (qty < 1 || qty > 999) return { error: "Quantidade desejada inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("client_gift_items").insert({
    list_id: listId, name: name.slice(0, 160),
    description: text(fd, "description")?.slice(0, 600) ?? null,
    price, desired_quantity: qty, available: true,
  });
  if (error) return { error: "Não foi possível adicionar o presente." };
  revalidateAll();
  return { ok: "Presente adicionado à lista." };
}

export async function toggleGiftList(listId: string, fd: FormData) {
  await actor();
  const supabase = await createClient();
  await supabase.from("client_gift_lists")
    .update({ enabled: fd.get("enabled") === "on" }).eq("id", listId);
  revalidateAll();
}

export async function deleteGiftList(listId: string) {
  await actor();
  const supabase = await createClient();
  await supabase.from("client_gift_lists").delete().eq("id", listId);
  revalidateAll();
}

export async function deleteGiftItem(itemId: string) {
  await actor();
  const supabase = await createClient();
  await supabase.from("client_gift_items").delete().eq("id", itemId);
  revalidateAll();
}

export async function updateGiftReservation(reservationId: string, fd: FormData) {
  await actor();
  const status = text(fd, "status");
  if (!inList(GIFT_RESERVATION_STATUS, status)) return;
  const supabase = await createClient();
  await supabase.from("client_gift_reservations").update({ status }).eq("id", reservationId);
  revalidateAll();
}
