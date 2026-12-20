/** Agente Virtual do Instagram — planos, limites e entrada (produto avulso). */
export const AGENT_PLANS = {
  pequena: { label: "Pequena", fee: 249, postsPerDay: 1, repliesPerDay: 50, detail: "1 post/dia · até 50 respostas/dia" },
  media: { label: "Média", fee: 499, postsPerDay: 3, repliesPerDay: 120, detail: "até 3 posts/dia · até 120 respostas/dia" },
  grande: { label: "Grande", fee: 899, postsPerDay: 3, repliesPerDay: 200, detail: "3+ posts/carrossel por dia · 200+ respostas/dia · 24h (R$ 899–1.499)" },
} as const;
export type AgentPlan = keyof typeof AGENT_PLANS;
export const ENTRY_FEE = 150;
export const MIN_MONTHS = 6;
/** Sem entrada: R$ 150 divididos nas 6 primeiras mensalidades (+R$ 25). */
export const entryInstallment = ENTRY_FEE / MIN_MONTHS;
export function firstMonthsFee(fee: number, entryMode: string) {
  return entryMode === "sem_entrada" ? fee + entryInstallment : fee;
}
/** Multa: 50% das mensalidades restantes do prazo mínimo. */
export function cancellationFine(fee: number, monthsElapsed: number) {
  return Math.max(0, MIN_MONTHS - monthsElapsed) * fee * 0.5;
}
export type InstagramAgent = {
  id: string; business_name: string; instagram_handle: string;
  owner_name: string | null; owner_whatsapp: string | null;
  plan: AgentPlan; monthly_fee: number; entry_mode: string; entry_fee: number;
  agent_name: string | null; voice: string; tone: string | null;
  post_times: string | null; status: string; contract_start: string | null;
  min_months: number; posts_today: number; replies_today: number;
  usage_date: string; notes: string | null; created_at: string;
  // Conexão oficial Meta (migration 0022). access_token nunca entra aqui:
  // a tela não seleciona essa coluna.
  ig_user_id: string | null; ig_username: string | null;
  token_expires_at: string | null; connected_at: string | null;
  // Recebimento via webhook (migration 0023).
  webhook_subscribed_at: string | null; webhook_fields: string | null;
  webhook_last_attempt_at: string | null; webhook_last_error: string | null;
};
export type InstagramAgentEvent = {
  id: string; agent_id: string | null; ig_user_id: string | null;
  field: string; sender_id: string | null; sender_username: string | null;
  text: string | null; event_at: string | null; created_at: string;
};
export const AGENT_EVENT_LABELS: Record<string, string> = {
  messages: "Mensagem", message_echo: "Mensagem enviada pela conta",
  comments: "Comentário", mentions: "Menção",
  message_reactions: "Reação", messaging_postbacks: "Botão da conversa",
  messaging_seen: "Mensagem visualizada",
  messaging_referral: "Chegou por anúncio/link",
  messaging_delivery: "Entrega de mensagem", standby: "Mensagem em espera",
};
export type AgentReport = {
  id: string; agent_id: string; report_date: string; posts_published: number;
  replies_done: number; pending_negotiations: string | null; summary: string | null;
};
export const AGENT_STATUS: Record<string, string> = {
  aguardando_implantacao: "Aguardando implantação", ativo: "Ativo",
  pausado: "Pausado", cancelado: "Cancelado",
};
