// Regras puras do Lote 3 (CRM forte), usadas no servidor e no navegador.

import type { LeadStage } from "@/types/database";

/** Probabilidade de fechamento por etapa — base do valor esperado ponderado (48). */
export const STAGE_PROBABILITY: Record<LeadStage, number> = {
  new: 0.1,
  contacted: 0.25,
  proposal: 0.5,
  negotiation: 0.75,
  won: 1,
  lost: 0,
};

export const stageProbabilityLabel = (stage: string) =>
  `${Math.round((STAGE_PROBABILITY[stage as LeadStage] ?? 0) * 100)}%`;

/** Valor esperado = valor estimado × probabilidade da etapa. */
export function weightedValue(estimated: number | null | undefined, stage: string): number {
  return Math.round(Number(estimated ?? 0) * (STAGE_PROBABILITY[stage as LeadStage] ?? 0) * 100) / 100;
}

/** Motivos de perda do funil (46). */
export const LOSS_REASONS = [
  "Preço alto",
  "Sem retorno do cliente",
  "Escolheu concorrente",
  "Sem orçamento no momento",
  "Momento errado",
  "Não era o perfil",
  "Projeto cancelado",
  "Outro",
] as const;

/** Cores oferecidas para as etiquetas (45). */
export const TAG_COLORS = [
  "#B42318", "#B4531C", "#A16207", "#1F6F5C",
  "#0E7490", "#2563EB", "#7C3AED", "#BE185D",
] as const;

export type WhatsappTemplate = {
  id: string;
  situation: string;
  title: string;
  body: string;
};

export const TEMPLATE_SITUATIONS = [
  { value: "primeiro_contato", label: "Primeiro contato" },
  { value: "apresentacao", label: "Apresentação" },
  { value: "retorno", label: "Retorno" },
  { value: "proposta_enviada", label: "Proposta enviada" },
  { value: "negociacao", label: "Negociação" },
  { value: "lembrete_reuniao", label: "Lembrete de reunião" },
  { value: "pos_venda", label: "Pós-venda" },
  { value: "chamado_resolvido", label: "Chamado resolvido" },
  { value: "outra", label: "Outra situação" },
] as const;

export const situationLabel = (s: string) =>
  TEMPLATE_SITUATIONS.find((x) => x.value === s)?.label ?? s;

/**
 * Modelos padrão (38), usados quando a tabela ainda não foi criada/semeada.
 * A migration 0013 semeia os mesmos textos em whatsapp_templates.
 */
export const DEFAULT_WHATSAPP_TEMPLATES: WhatsappTemplate[] = [
  { id: "padrao-primeiro-contato", situation: "primeiro_contato", title: "Primeiro contato",
    body: "Olá, {nome}! Aqui é da Garcia Digital. Vi seu interesse e queria entender melhor o que você precisa para o seu negócio. Podemos conversar por aqui?" },
  { id: "padrao-apresentacao", situation: "apresentacao", title: "Enviar apresentação",
    body: "Olá, {nome}! Aqui é da Garcia Digital. Preparei uma apresentação do que fazemos (sites, lojas virtuais, aplicativos e identidade visual): {apresentacao}" },
  { id: "padrao-retorno", situation: "retorno", title: "Retorno gentil",
    body: "Olá, {nome}! Tudo bem? Passando para saber se ainda faz sentido conversarmos sobre o seu projeto. Quer que eu te mande mais detalhes?" },
  { id: "padrao-proposta", situation: "proposta_enviada", title: "Proposta enviada",
    body: "Olá, {nome}! Acabei de te enviar a proposta da Garcia Digital. Dá uma olhada com calma e me conta o que achou — ajusto o que precisar." },
  { id: "padrao-negociacao", situation: "negociacao", title: "Em negociação",
    body: "Olá, {nome}! Sobre a proposta: consigo manter as condições combinadas se fecharmos ainda esta semana. Quer que eu prepare o contrato?" },
  { id: "padrao-reuniao", situation: "lembrete_reuniao", title: "Lembrete de reunião",
    body: "Olá, {nome}! Passando para confirmar nosso compromisso. Se precisar remarcar, é só me avisar por aqui." },
  { id: "padrao-pos-venda", situation: "pos_venda", title: "Pós-venda",
    body: "Olá, {nome}! Como está indo com o projeto? Se precisar de qualquer ajuste ou tiver alguma dúvida, é só chamar." },
  { id: "padrao-chamado", situation: "chamado_resolvido", title: "Chamado resolvido",
    body: "Olá, {nome}! Seu chamado foi resolvido por aqui. Confere se ficou tudo certo e me avisa, por favor." },
];

/** Troca {nome}, {empresa} e {apresentacao} pelos dados reais do contato. */
export function applyTemplate(
  body: string,
  vars: { nome?: string | null; empresa?: string | null; apresentacao?: string | null },
): string {
  const first = (vars.nome ?? "").trim().split(/\s+/)[0] ?? "";
  return body
    .replaceAll("{nome}", first || "tudo bem")
    .replaceAll("{empresa}", (vars.empresa ?? "").trim() || "sua empresa")
    .replaceAll("{apresentacao}", vars.apresentacao ?? "");
}

export type QuoteExpiry = {
  state: "none" | "ok" | "soon" | "expired";
  days: number | null;
  label: string | null;
};

/** Validade do orçamento (53): vencido, vencendo em até 3 dias ou tranquilo. */
export function quoteExpiry(
  validUntil: string | null | undefined,
  status: string,
  today: string,
): QuoteExpiry {
  if (!validUntil || status === "approved" || status === "rejected") {
    return { state: "none", days: null, label: null };
  }
  const days = Math.round(
    (Date.parse(`${validUntil}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000,
  );
  if (Number.isNaN(days)) return { state: "none", days: null, label: null };
  if (days < 0) return { state: "expired", days, label: days === -1 ? "Venceu ontem" : `Venceu há ${-days} dias` };
  if (days === 0) return { state: "soon", days, label: "Vence hoje" };
  if (days <= 3) return { state: "soon", days, label: days === 1 ? "Vence amanhã" : `Vence em ${days} dias` };
  return { state: "ok", days, label: `Vence em ${days} dias` };
}

/** Data AAAA-MM-DD somando dias (para validade padrão e prorrogação). */
export function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Escapa uma célula de CSV (separador ;, padrão do Excel em português). */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const s = typeof value === "object" ? JSON.stringify(value) : String(value);
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

/** Linhas (objetos) -> CSV com BOM, para abrir certo no Excel. */
export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "﻿";
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const lines = [cols.map(csvCell).join(";")];
  for (const r of rows) lines.push(cols.map((c) => csvCell(r[c])).join(";"));
  return `﻿${lines.join("\r\n")}\r\n`;
}

/** Normaliza cabeçalho de planilha: minúsculas, sem acento, sem pontuação. */
export const normHeader = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Escapa curingas do ilike do Postgres para a busca global (37). */
export const escapeLike = (s: string) => s.replace(/[%_\\]/g, (c) => `\\${c}`);

/** Texto de concordância exibido e guardado na assinatura simples (55). */
export const SIGNATURE_CONSENT =
  "Declaro que li o contrato, concordo com as condições e assino eletronicamente desenhando minha assinatura na tela.";
