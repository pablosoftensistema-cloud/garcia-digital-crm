export type QuoteLine = { description: string; quantity: number; unit_price: number; recurring: boolean };

const cents = (n: number) => Math.round(n * 100) / 100;

/** Itens avulsos (cobrados uma vez) e mensais (recorrentes). O desconto vale para os avulsos. */
export function quoteTotals(items: QuoteLine[], discount = 0) {
  const oneTime = cents(items.filter((i) => !i.recurring).reduce((s, i) => s + i.quantity * i.unit_price, 0));
  const monthly = cents(items.filter((i) => i.recurring).reduce((s, i) => s + i.quantity * i.unit_price, 0));
  return { oneTime, monthly, discount: cents(discount), net: cents(Math.max(oneTime - discount, 0)) };
}

export const QUOTE_STATUS = [
  { value: "draft", label: "Rascunho", tone: "neutral" },
  { value: "sent", label: "Enviado", tone: "warn" },
  { value: "approved", label: "Aprovado", tone: "accent" },
  { value: "rejected", label: "Recusado", tone: "danger" },
] as const;

export const quoteStatus = (s: string) => QUOTE_STATUS.find((x) => x.value === s) ?? QUOTE_STATUS[0];
