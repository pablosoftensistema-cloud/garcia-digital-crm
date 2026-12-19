// Lote 5 — Portal do cliente (itens 66–75): rótulos e ajudantes puros.

export const PROJECT_STATUS = [
  { value: "active", label: "Em andamento" },
  { value: "paused", label: "Pausado" },
  { value: "done", label: "Concluído" },
  { value: "cancelled", label: "Cancelado" },
] as const;

export const STAGE_STATUS = [
  { value: "pending", label: "A fazer" },
  { value: "in_progress", label: "Em andamento" },
  { value: "done", label: "Concluída" },
] as const;

export const APPROVAL_STATUS = [
  { value: "pending", label: "Aguardando sua aprovação" },
  { value: "approved", label: "Aprovada" },
  { value: "changes_requested", label: "Ajustes pedidos" },
] as const;

export const REFERRAL_STATUS = [
  { value: "new", label: "Recebida" },
  { value: "contacted", label: "Em contato" },
  { value: "converted", label: "Virou cliente/lead" },
  { value: "rejected", label: "Não seguiu" },
] as const;

export const MAINTENANCE_STATUS = [
  { value: "scheduled", label: "Programado" },
  { value: "done", label: "Realizado" },
  { value: "cancelled", label: "Cancelado" },
] as const;

const labelOf = (list: readonly { value: string; label: string }[], v: string) =>
  list.find((x) => x.value === v)?.label ?? v;

export const projectStatusLabel = (v: string) => labelOf(PROJECT_STATUS, v);
export const stageStatusLabel = (v: string) => labelOf(STAGE_STATUS, v);
export const approvalStatusLabel = (v: string) => labelOf(APPROVAL_STATUS, v);
export const referralStatusLabel = (v: string) => labelOf(REFERRAL_STATUS, v);
export const maintenanceStatusLabel = (v: string) => labelOf(MAINTENANCE_STATUS, v);

export const stageTone = (v: string): "neutral" | "accent" | "warn" =>
  v === "done" ? "accent" : v === "in_progress" ? "warn" : "neutral";

export const approvalTone = (v: string): "neutral" | "accent" | "warn" =>
  v === "approved" ? "accent" : v === "pending" ? "warn" : "neutral";

/** Percentual de etapas concluídas (0 quando ainda não há etapas). */
export function projectProgress(stages: { status: string }[]) {
  if (stages.length === 0) return 0;
  return Math.round((stages.filter((s) => s.status === "done").length / stages.length) * 100);
}

/** Próximo aniversário (AAAA-MM-DD) a partir de hoje, ou null sem data. */
export function nextBirthday(birthDate: string | null | undefined, today: string) {
  if (!birthDate) return null;
  const [, m, d] = birthDate.split("-");
  const year = Number(today.slice(0, 4));
  // 29/02 em ano não bissexto cai para 28/02.
  const clamp = (y: number) => {
    const last = new Date(Date.UTC(y, Number(m), 0)).getUTCDate();
    return `${y}-${m}-${String(Math.min(Number(d), last)).padStart(2, "0")}`;
  };
  const thisYear = clamp(year);
  return thisYear >= today ? thisYear : clamp(year + 1);
}

/** Dias até uma data AAAA-MM-DD (negativo = já passou). */
export function daysUntil(date: string, today: string) {
  const ms = Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** Mensagem de aniversário pronta para a equipe revisar e enviar (72). */
export function birthdayMessage(name: string) {
  const first = name.trim().split(/\s+/)[0] || name;
  return `Feliz aniversário, ${first}! 🎉 A Garcia Digital deseja um novo ano de muita saúde, sucesso e boas vendas para você e sua empresa. Conte com a gente!`;
}

/** Link de incorporação seguro para YouTube/Vimeo; null = só link externo. */
export function videoEmbedUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^www\./, "");
  if (host === "youtube.com" || host === "m.youtube.com") {
    const id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|embed)\/([\w-]{6,})/)?.[1];
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "youtu.be") {
    const id = url.pathname.slice(1);
    return /^[\w-]{6,}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com") {
    const id = url.pathname.match(/^\/(\d+)/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}

/** URL externa válida (https) para links do mural/aprovações/vídeos. */
export function isHttpsUrl(raw: string | null | undefined) {
  if (!raw) return false;
  try {
    return new URL(raw).protocol === "https:";
  } catch {
    return false;
  }
}
