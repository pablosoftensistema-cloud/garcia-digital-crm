export const TICKET_STATUS = [
  { value: "open", label: "Aberto", tone: "warn" },
  { value: "in_progress", label: "Em andamento", tone: "accent" },
  { value: "waiting_client", label: "Aguardando cliente", tone: "neutral" },
  { value: "resolved", label: "Resolvido", tone: "accent" },
  { value: "closed", label: "Fechado", tone: "neutral" },
] as const;

export const OPEN_STATUSES = ["open", "in_progress", "waiting_client"];

export const TICKET_PRIORITY = [
  { value: "low", label: "Baixa", tone: "neutral" },
  { value: "medium", label: "Média", tone: "neutral" },
  { value: "high", label: "Alta", tone: "warn" },
  { value: "urgent", label: "Urgente", tone: "danger" },
] as const;

export const CATEGORIES = ["Suporte técnico", "Dúvida", "Melhoria", "Financeiro", "Outro"];

export const ticketStatus = (s: string) => TICKET_STATUS.find((x) => x.value === s) ?? TICKET_STATUS[0];
export const ticketPriority = (s: string) => TICKET_PRIORITY.find((x) => x.value === s) ?? TICKET_PRIORITY[1];
