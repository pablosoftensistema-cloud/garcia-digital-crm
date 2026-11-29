export const PAYMENT_STATUS = [
  { value: "pending", label: "Pendente", tone: "neutral" },
  { value: "paid", label: "Pago", tone: "accent" },
  { value: "overdue", label: "Em atraso", tone: "danger" },
  { value: "cancelled", label: "Cancelado", tone: "warn" },
] as const;

export const paymentStatus = (s: string) =>
  PAYMENT_STATUS.find((x) => x.value === s) ?? PAYMENT_STATUS[0];
