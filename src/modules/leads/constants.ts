import type { LeadStage } from "@/types/database";

export const STAGES: { value: LeadStage; label: string }[] = [
  { value: "new", label: "Novo" },
  { value: "contacted", label: "Contato feito" },
  { value: "proposal", label: "Proposta enviada" },
  { value: "negotiation", label: "Em negociação" },
  { value: "won", label: "Ganho" },
  { value: "lost", label: "Perdido" },
];

export const stageLabel = (s: string) => STAGES.find((x) => x.value === s)?.label ?? s;

export const KINDS = [
  { value: "call", label: "Ligação" },
  { value: "meeting", label: "Reunião" },
  { value: "email", label: "E-mail" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "note", label: "Anotação" },
] as const;

export const kindLabel = (k: string) => KINDS.find((x) => x.value === k)?.label ?? k;

export const SOURCES = [
  "Indicação", "Instagram", "Facebook", "Google", "WhatsApp", "Status do WhatsApp",
  "Grupo local", "QR Code impresso", "Cartão digital", "Parceiro", "Site", "Evento", "Outro",
];
