export const PAYMENT_STATUS = [
  { value: "pending", label: "Pendente", tone: "neutral" },
  { value: "paid", label: "Pago", tone: "accent" },
  { value: "overdue", label: "Em atraso", tone: "danger" },
  { value: "cancelled", label: "Cancelado", tone: "warn" },
] as const;

export const paymentStatus = (s: string) =>
  PAYMENT_STATUS.find((x) => x.value === s) ?? PAYMENT_STATUS[0];

export const EXPENSE_CATEGORIES = [
  { value: "aluguel", label: "Aluguel" },
  { value: "internet_telefone", label: "Internet/telefone" },
  { value: "ferramentas_assinaturas", label: "Ferramentas/assinaturas" },
  { value: "marketing", label: "Marketing" },
  { value: "impostos", label: "Impostos" },
  { value: "transporte", label: "Transporte" },
  { value: "material", label: "Material" },
  { value: "outros", label: "Outros" },
] as const;

export const expenseCategoryLabel = (c: string | null | undefined) =>
  EXPENSE_CATEGORIES.find((x) => x.value === c)?.label ?? "Outros";

export const EXPENSE_PAYMENT_METHODS = [
  { value: "pix", label: "Pix" },
  { value: "boleto", label: "Boleto" },
  { value: "card", label: "Cartão" },
  { value: "transfer", label: "Transferência" },
  { value: "cash", label: "Dinheiro" },
] as const;

export const expenseMethodLabel = (m: string | null | undefined) =>
  EXPENSE_PAYMENT_METHODS.find((x) => x.value === m)?.label ?? null;

/** Situação exibida da despesa: vencida é pending com vencimento passado. */
export function expenseStatus(status: string, dueDate: string, today: string) {
  if (status === "paid") return { key: "paid", label: "Paga", tone: "accent" as const };
  if (status === "cancelled") return { key: "cancelled", label: "Cancelada", tone: "warn" as const };
  if (dueDate < today) return { key: "overdue", label: "Vencida", tone: "danger" as const };
  if (dueDate === today) return { key: "today", label: "Vence hoje", tone: "warn" as const };
  return { key: "pending", label: "A vencer", tone: "neutral" as const };
}
