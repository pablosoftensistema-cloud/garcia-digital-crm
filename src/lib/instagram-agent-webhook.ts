import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { META_GRAPH_VERSION } from "@/lib/instagram-agent-meta";

/**
 * Recebimento de eventos do Agente Virtual do Instagram.
 * Só servidor: usa o token salvo do agente sem expô-lo em tela, URL ou log.
 */
export const INSTAGRAM_WEBHOOK_FIELDS = [
  "comments",
  "messages",
  "mentions",
  "message_reactions",
  "messaging_postbacks",
  "messaging_seen",
] as const;
const CORE_WEBHOOK_FIELDS = ["comments", "messages"] as const;

type JsonRecord = Record<string, unknown>;

export type ParsedInstagramEvent = {
  ig_user_id: string | null;
  field: string;
  external_id: string | null;
  dedupe_key: string;
  sender_id: string | null;
  sender_username: string | null;
  recipient_id: string | null;
  text: string | null;
  event_at: string | null;
  payload: JsonRecord;
};

function record(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : {};
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function textValue(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function isoFromTimestamp(value: unknown): string | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  // entry.time vem em segundos; messaging.timestamp vem em milissegundos.
  const ms = n < 10_000_000_000 ? n * 1000 : n;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function dedupeKey(parts: unknown[]) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

function messagingField(item: JsonRecord): string {
  if (record(item.message).is_echo) return "message_echo";
  if (item.message) return "messages";
  if (item.reaction) return "message_reactions";
  if (item.postback) return "messaging_postbacks";
  if (item.read) return "messaging_seen";
  if (item.referral) return "messaging_referral";
  if (item.delivery) return "messaging_delivery";
  if (item.optin) return "messaging_optins";
  return "messaging";
}

function messagingExternalId(item: JsonRecord): string | null {
  return (
    textValue(record(item.message).mid) ??
    textValue(record(item.reaction).mid) ??
    textValue(record(item.postback).mid) ??
    textValue(record(item.read).mid) ??
    textValue(record(item.delivery).mid)
  );
}

function messagingText(item: JsonRecord): string | null {
  return (
    textValue(record(item.message).text) ??
    textValue(record(item.postback).title) ??
    textValue(record(item.postback).payload) ??
    textValue(record(item.reaction).reaction) ??
    textValue(record(item.referral).ref)
  );
}

/** Extrai eventos de entry.changes e entry.messaging/standby da Meta. */
export function parseInstagramWebhook(payload: unknown): ParsedInstagramEvent[] {
  const root = record(payload);
  if (root.object !== "instagram") return [];

  const events: ParsedInstagramEvent[] = [];
  for (const rawEntry of list(root.entry)) {
    const entry = record(rawEntry);
    const igUserId = textValue(entry.id);
    const entryTime = isoFromTimestamp(entry.time);

    for (const rawChange of list(entry.changes)) {
      const change = record(rawChange);
      const value = record(change.value);
      const from = record(value.from);
      const field = textValue(change.field) ?? "changes";
      const externalId =
        textValue(value.id) ??
        textValue(value.comment_id) ??
        textValue(value.message_id) ??
        textValue(record(value.message).id);
      events.push({
        ig_user_id: igUserId,
        field,
        external_id: externalId,
        dedupe_key: externalId
          ? dedupeKey([igUserId, field, externalId])
          : dedupeKey([igUserId, field, entry.time, change]),
        sender_id: textValue(from.id) ?? textValue(value.sender_id),
        sender_username:
          textValue(from.username) ?? textValue(value.username),
        recipient_id: igUserId,
        text:
          textValue(value.text) ??
          textValue(value.message) ??
          textValue(record(value.message).text) ??
          textValue(value.caption),
        event_at: isoFromTimestamp(value.timestamp) ?? entryTime,
        payload: {
          object: "instagram",
          entry_id: igUserId,
          entry_time: entry.time ?? null,
          change,
        },
      });
    }

    for (const bucket of ["messaging", "standby"] as const) {
      for (const rawItem of list(entry[bucket])) {
        const item = record(rawItem);
        const sender = record(item.sender);
        const recipient = record(item.recipient);
        const field = bucket === "standby" ? "standby" : messagingField(item);
        const externalId = messagingExternalId(item);
        events.push({
          ig_user_id: igUserId,
          field,
          external_id: externalId,
          dedupe_key: externalId
            ? dedupeKey([igUserId, field, externalId])
            : dedupeKey([igUserId, field, item.timestamp, item]),
          sender_id: textValue(sender.id),
          sender_username: textValue(sender.username),
          recipient_id: textValue(recipient.id) ?? igUserId,
          text: messagingText(item),
          event_at: isoFromTimestamp(item.timestamp) ?? entryTime,
          payload: {
            object: "instagram",
            entry_id: igUserId,
            entry_time: entry.time ?? null,
            [bucket]: item,
          },
        });
      }
    }
  }
  return events;
}

/**
 * Salva eventos recebidos, ignorando retries duplicados da Meta.
 * Evento de conta sem agente conectado no CRM é descartado: depois da
 * retirada de um agente, notificação atrasada ou teste da Meta (id 0)
 * não volta a poluir “Últimos recebidos”.
 */
export async function storeInstagramWebhookEvents(payload: unknown) {
  const events = parseInstagramWebhook(payload);
  if (events.length === 0) return { ok: true, stored: 0 };

  const admin = createAdminClient();
  if (!admin) return { ok: false, stored: 0, error: "sem_chave_servico" };

  const accountIds = [...new Set(events.map((e) => e.ig_user_id).filter(Boolean))];
  const agentByAccount = new Map<string, string>();
  if (accountIds.length > 0) {
    const { data, error: lookupError } = await admin
      .from("instagram_agents")
      .select("id, ig_user_id, connected_at")
      .in("ig_user_id", accountIds)
      .order("connected_at", { ascending: false, nullsFirst: false });
    if (lookupError) {
      console.error("instagram webhook: falha ao localizar agente da conta", {
        events: events.length,
        code: lookupError.code ?? null,
      });
      return { ok: false, stored: 0, error: "consultar_agentes" };
    }
    for (const agent of data ?? []) {
      if (agent.ig_user_id && !agentByAccount.has(agent.ig_user_id)) {
        agentByAccount.set(agent.ig_user_id, agent.id);
      }
    }
  }

  const rows = events.flatMap((event) => {
    const agentId = event.ig_user_id
      ? agentByAccount.get(event.ig_user_id)
      : undefined;
    return agentId ? [{ ...event, agent_id: agentId }] : [];
  });
  if (rows.length === 0) return { ok: true, stored: 0 };
  const { error } = await admin
    .from("instagram_agent_events")
    .upsert(rows, { onConflict: "dedupe_key", ignoreDuplicates: true });
  if (error) {
    console.error("instagram webhook: falha ao guardar eventos", {
      events: rows.length,
      code: error.code ?? null,
    });
    return { ok: false, stored: 0, error: "salvar_eventos" };
  }
  return { ok: true, stored: rows.length };
}

function friendlyMetaError(
  data: unknown,
  status: number,
  action: "ativar" | "desativar" = "ativar",
): string {
  const error = record(record(data).error);
  const code = Number(error.code);
  if (code === 190) {
    return action === "ativar"
      ? "A autorização da Meta expirou ou foi revogada. Reconecte o Instagram."
      : "A autorização da Meta expirou ou foi revogada, então ela não confirmou a desativação do recebimento.";
  }
  if (code === 10 || code === 200) {
    return action === "ativar"
      ? "A Meta ainda não liberou comentários/mensagens para este app ou conta. Confira as permissões e os campos do webhook no painel da Meta."
      : "A Meta não confirmou a desativação do recebimento para esta conta.";
  }
  const message = textValue(error.message)
    ?.replace(/access_token=[^&\s]+/gi, "access_token=[oculto]")
    .slice(0, 220);
  return message
    ? `A Meta recusou ${action} o recebimento: ${message}`
    : `A Meta recusou ${action} o recebimento (HTTP ${status}).`;
}

export type WebhookActivationResult = {
  ok: boolean;
  fields: string;
  error?: string;
};

/**
 * Ativa comentários/mensagens para a conta já conectada.
 * O token vai no cabeçalho Authorization, nunca na URL.
 */
export async function activateInstagramWebhookReceiving(
  agentId: string,
): Promise<WebhookActivationResult> {
  const fields = INSTAGRAM_WEBHOOK_FIELDS.join(",");
  const admin = createAdminClient();
  if (!admin) {
    return { ok: false, fields, error: "Servidor sem chave de serviço." };
  }

  const { data: agent, error: readError } = await admin
    .from("instagram_agents")
    .select("id, ig_user_id, access_token")
    .eq("id", agentId)
    .single();
  if (readError || !agent?.ig_user_id || !agent.access_token) {
    return {
      ok: false,
      fields,
      error: "Conecte o Instagram antes de ativar o recebimento.",
    };
  }

  const attemptedAt = new Date().toISOString();
  let result: WebhookActivationResult = {
    ok: false,
    fields,
    error: "Não foi possível falar com a Meta agora. Tente ativar de novo.",
  };
  // Tenta os campos já configurados no painel da Meta. Se algum campo
  // opcional for recusado nesta conta, cai para o essencial do teste:
  // comentários + mensagens.
  for (const candidate of [INSTAGRAM_WEBHOOK_FIELDS, CORE_WEBHOOK_FIELDS]) {
    const candidateFields = candidate.join(",");
    try {
      const response = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(agent.ig_user_id)}/subscribed_apps`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${agent.access_token}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({ subscribed_fields: candidateFields }),
          cache: "no-store",
          signal: AbortSignal.timeout(10_000),
        },
      );
      const data = await response.json().catch(() => null);
      result = response.ok && record(data).success !== false
        ? { ok: true, fields: candidateFields }
        : {
            ok: false,
            fields: candidateFields,
            error: friendlyMetaError(data, response.status),
          };
    } catch {
      result = {
        ok: false,
        fields: candidateFields,
        error: "Não foi possível falar com a Meta agora. Tente ativar de novo.",
      };
    }
    if (result.ok) break;
  }

  const { error: updateError } = await admin
    .from("instagram_agents")
    .update({
      ...(result.ok
        ? { webhook_subscribed_at: attemptedAt, webhook_fields: result.fields }
        : {}),
      webhook_last_attempt_at: attemptedAt,
      webhook_last_error: result.ok ? null : result.error,
      updated_at: attemptedAt,
    })
    .eq("id", agentId);
  if (updateError) {
    console.error("instagram webhook: falha ao guardar estado da assinatura", {
      code: updateError.code ?? null,
    });
    if (result.ok) {
      return {
        ok: false,
        fields: result.fields,
        error:
          "A Meta aceitou o recebimento, mas o CRM não salvou o estado. Confira se a migration 0023 já foi aplicada.",
      };
    }
  }
  return result;
}

export type WebhookDeactivationResult = {
  ok: boolean;
  skipped?: boolean;
  error?: string;
};

/**
 * Desativa comentários/mensagens (subscribed_apps) da conta conectada,
 * antes de apagar o token do CRM. Sem conta/token salvos, não há o que
 * desativar na Meta. O token vai no cabeçalho Authorization, nunca na URL.
 */
export async function deactivateInstagramWebhookReceiving(
  igUserId: string | null | undefined,
  accessToken: string | null | undefined,
): Promise<WebhookDeactivationResult> {
  if (!igUserId || !accessToken) return { ok: true, skipped: true };

  try {
    const response = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(igUserId)}/subscribed_apps`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );
    const data = await response.json().catch(() => null);
    if (response.ok && record(data).success !== false) return { ok: true };
    return {
      ok: false,
      error: friendlyMetaError(data, response.status, "desativar"),
    };
  } catch {
    return {
      ok: false,
      error:
        "Não foi possível falar com a Meta para desativar o recebimento agora.",
    };
  }
}
