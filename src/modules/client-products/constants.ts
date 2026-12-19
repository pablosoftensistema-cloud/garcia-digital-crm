// Lote 6 — Produtos novos para vender: rótulos, tipos públicos e ajudantes.
// Itens 76–82, 84, 86, 88 e 90. Fora: 83, 85, 87 e 89.

export const CATALOG_KINDS = [
  { value: "menu", label: "Cardápio (77)" },
  { value: "catalog", label: "Catálogo (78)" },
  { value: "promo", label: "Promoção relâmpago (82)" },
] as const;
export type CatalogKind = (typeof CATALOG_KINDS)[number]["value"];

export const ORDER_STATUS = [
  { value: "new", label: "Novo" },
  { value: "confirmed", label: "Confirmado" },
  { value: "done", label: "Concluído" },
  { value: "cancelled", label: "Cancelado" },
] as const;

export const SERVICE_ORDER_STATUS = [
  { value: "received", label: "Recebido" },
  { value: "diagnosing", label: "Em diagnóstico" },
  { value: "waiting_approval", label: "Aguardando aprovação" },
  { value: "in_progress", label: "Em serviço" },
  { value: "ready", label: "Pronto para retirar" },
  { value: "delivered", label: "Entregue" },
  { value: "cancelled", label: "Cancelado" },
] as const;

export const RECORD_KINDS = [
  { value: "clinic", label: "Clínica" },
  { value: "salon", label: "Salão" },
  { value: "other", label: "Outro" },
] as const;

export const GIFT_RESERVATION_STATUS = [
  { value: "reserved", label: "Reservado" },
  { value: "delivered", label: "Entregue" },
  { value: "cancelled", label: "Cancelado" },
] as const;

const labelOf = (list: readonly { value: string; label: string }[], v: string) =>
  list.find((x) => x.value === v)?.label ?? v;

export const catalogKindLabel = (v: string) => labelOf(CATALOG_KINDS, v);
export const orderStatusLabel = (v: string) => labelOf(ORDER_STATUS, v);
export const serviceOrderStatusLabel = (v: string) => labelOf(SERVICE_ORDER_STATUS, v);
export const recordKindLabel = (v: string) => labelOf(RECORD_KINDS, v);
export const giftReservationStatusLabel = (v: string) => labelOf(GIFT_RESERVATION_STATUS, v);

/** Produtos ligáveis por cliente (flags da configuração). */
export const PRODUCT_FLAGS = [
  { field: "assistant_enabled", item: "76", label: "Fabrisia do cliente" },
  { field: "menu_enabled", item: "77", label: "Cardápio digital" },
  { field: "catalog_enabled", item: "78", label: "Catálogo digital" },
  { field: "promo_enabled", item: "82", label: "Promoções relâmpago" },
  { field: "loyalty_enabled", item: "84", label: "Fidelidade digital" },
  { field: "polls_enabled", item: "86", label: "Enquetes" },
  { field: "gifts_enabled", item: "88", label: "Lista de presentes" },
] as const;

/** Endereço público válido: letras minúsculas, números e hífens. */
export const isValidSlug = (slug: string) =>
  /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.length >= 3 && slug.length <= 60;

/** Gera um slug a partir do nome do negócio (a equipe pode ajustar). */
export function slugify(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// ───────── Tipos da página pública (função public_business_page) ─────────

export type PublicItem = {
  id: string;
  category: string | null;
  name: string;
  description: string | null;
  price: number | null;
  promo_price: number | null;
  image_url: string | null;
  stock_quantity: number | null;
  starts_at: string | null;
  ends_at: string | null;
};

export type PublicPoll = {
  id: string;
  question: string;
  ends_at: string | null;
  show_results: boolean;
  options: { id: string; label: string; votes: number | null }[];
};

export type PublicGiftList = {
  id: string;
  title: string;
  event_date: string | null;
  message: string | null;
  items: {
    id: string;
    name: string;
    description: string | null;
    price: number | null;
    desired_quantity: number;
    reserved_quantity: number;
  }[];
};

export type PublicBusiness = {
  slug: string;
  business_name: string;
  whatsapp_phone: string | null;
  greeting: string | null;
  services_text: string | null;
  hours_text: string | null;
  assistant_enabled: boolean;
  menu_enabled: boolean;
  catalog_enabled: boolean;
  promo_enabled: boolean;
  loyalty_enabled: boolean;
  polls_enabled: boolean;
  gifts_enabled: boolean;
  menu_items: PublicItem[];
  catalog_items: PublicItem[];
  promo_items: PublicItem[];
  loyalty: { title: string; stamps_required: number; reward_text: string | null } | null;
  polls: PublicPoll[];
  gift_lists: PublicGiftList[];
};

/** Preço que vale para o visitante (promocional quando houver). */
export const effectivePrice = (item: Pick<PublicItem, "price" | "promo_price">) =>
  item.promo_price ?? item.price;

/** Agrupa itens por categoria mantendo a ordem de cadastro. */
export function groupByCategory(items: PublicItem[]) {
  const groups = new Map<string, PublicItem[]>();
  for (const item of items) {
    const key = item.category?.trim() || "Itens";
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()].map(([category, list]) => ({ category, items: list }));
}

/** Contagem regressiva legível de uma promoção (82), ou null se já acabou. */
export function promoCountdown(endsAt: string | null, now = new Date()): string | null {
  if (!endsAt) return null;
  const ms = new Date(endsAt).getTime() - now.getTime();
  if (ms <= 0) return null;
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 48) return `termina em ${Math.floor(hours / 24)} dias`;
  if (hours >= 1) return `termina em ${hours}h`;
  return `termina em ${Math.max(1, Math.floor(ms / 60_000))} min`;
}
