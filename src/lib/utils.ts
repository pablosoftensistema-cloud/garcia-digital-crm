import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TZ = "America/Sao_Paulo";

export const formatBRL = (v: number | null | undefined) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v ?? 0);

/** Aceita datas puras (AAAA-MM-DD) ou timestamps; sempre no horário de Brasília. */
export const formatDate = (d: string | null | undefined) => {
  if (!d) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split("-");
    return `${day}/${m}/${y}`;
  }
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ }).format(new Date(d));
};

export const formatDateTime = (d: string | null | undefined) =>
  d ? new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" }).format(new Date(d)) : "—";

/** Data de hoje em Brasília, no formato AAAA-MM-DD. */
export const todayISO = () => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date());

/** Intervalo de um mês (AAAA-MM) com limites em timestamp de Brasília. */
export function monthRange(ym?: string) {
  const valid = ym && /^\d{4}-(0[1-9]|1[0-2])$/.test(ym) ? ym : todayISO().slice(0, 7);
  const [y, m] = valid.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return {
    ym: valid,
    startDate: `${valid}-01`,
    endDate: `${next}-01`,
    startTs: `${valid}-01T00:00:00-03:00`,
    endTs: `${next}-01T00:00:00-03:00`,
  };
}

export const onlyDigits = (s: string) => s.replace(/\D/g, "");

export function formatDocument(doc: string | null | undefined) {
  if (!doc) return "—";
  const d = onlyDigits(doc);
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return doc;
}

export function formatBytes(n: number | null | undefined) {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
