export type FormState = { error?: string; ok?: string } | undefined;

export const text = (fd: FormData, key: string) => {
  const v = String(fd.get(key) ?? "").trim();
  return v === "" ? null : v;
};

/** "2.500,00" -> 2500. Vazio -> null. Inválido -> undefined. */
export function parseMoney(raw: string | null): number | null | undefined {
  if (!raw) return null;
  const n = Number(raw.replace(/\./g, "").replace(",", "."));
  return Number.isNaN(n) || n < 0 ? undefined : n;
}

export const isDate = (s: string | null) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Soma meses a uma data AAAA-MM-DD mantendo o dia (ajusta fins de mês). */
export function addMonths(date: string, months: number) {
  const [y, m, d] = date.split("-").map(Number);
  const total = m - 1 + months;
  const year = y + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

export const PAYMENT_METHODS = [
  { value: "pix", label: "Pix" },
  { value: "card", label: "Cartão" },
  { value: "cash", label: "Dinheiro" },
] as const;

export const methodLabel = (m: string | null | undefined) =>
  PAYMENT_METHODS.find((x) => x.value === m)?.label ?? "A combinar";
