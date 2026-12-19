/**
 * Canais de origem das páginas públicas (item 92): o parâmetro ?o= dos
 * links divulgados (status, Google, grupo, Instagram, Facebook,
 * WhatsApp, QR impresso, cartão digital, parceiro) acompanha o
 * visitante até a Fabrisia, o contato e o lead, e alimenta o ranking
 * mensal de canal no painel (item 100).
 */
export const CHANNELS = [
  "status", "google", "grupo", "instagram", "facebook", "whatsapp",
  "qr", "cartao", "parceiro", "indicacao", "apresentacao", "demonstracao",
] as const;
export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABELS: Record<string, string> = {
  status: "Status do WhatsApp",
  google: "Google",
  grupo: "Grupo local",
  instagram: "Instagram",
  facebook: "Facebook",
  whatsapp: "WhatsApp",
  qr: "QR Code impresso",
  cartao: "Cartão digital",
  parceiro: "Parceiro",
  indicacao: "Indicação",
  apresentacao: "Apresentação",
  demonstracao: "Demonstração",
  direto: "Acesso direto",
  sem_canal: "Sem canal registrado",
};

export const channelLabel = (ch: string | null | undefined) =>
  ch ? (CHANNEL_LABELS[ch] ?? ch) : CHANNEL_LABELS.sem_canal;

export function parseChannel(v?: string | null): Channel | null {
  return CHANNELS.includes(v as Channel) ? (v as Channel) : null;
}

export function withChannel(path: string, channel: Channel | null) {
  return channel ? `${path}${path.includes("?") ? "&" : "?"}o=${channel}` : path;
}

/**
 * Espelho da função lead_channel_from_source da migration 0017: deduz o
 * canal padronizado a partir do texto de origem do lead. Origem
 * desconhecida devolve null — nunca chute.
 */
export function channelFromSource(source: string | null | undefined): Channel | null {
  const s = (source ?? "").toLowerCase();
  if (!s) return null;
  for (const ch of CHANNELS) {
    if (s.includes(`(${ch})`)) return ch;
  }
  if (s.includes("(cartão)")) return "cartao";
  if (s.includes("parceiro")) return "parceiro";
  if (s.includes("status")) return "status";
  if (s.includes("grupo")) return "grupo";
  if (s.includes("instagram")) return "instagram";
  if (s.includes("facebook")) return "facebook";
  if (s.includes("cartão") || s.includes("cartao")) return "cartao";
  if (s.includes("feira") || s.includes("qr code") || s === "qr") return "qr";
  if (s.includes("google")) return "google";
  if (s.includes("indicação") || s.includes("indicacao")) return "indicacao";
  if (s.includes("whatsapp")) return "whatsapp";
  if (s.includes("demonstra")) return "demonstracao";
  if (s.includes("apresenta") || s.includes("checklist")) return "apresentacao";
  return null;
}
