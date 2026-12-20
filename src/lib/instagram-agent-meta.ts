import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Conexão oficial do Agente Virtual do Instagram com a Meta.
 * Fluxo atual para apps novos: "API do Instagram com login unificado"
 * (Login do Facebook para Empresas com config_id). O cliente autoriza na
 * tela da Meta — nunca passa senha para a Garcia Digital — e o servidor
 * troca o código por um token de usuário do sistema (SUAT).
 * Só servidor: nunca importe em componente de cliente.
 */
export const META_GRAPH_VERSION = "v27.0";
export const META_REDIRECT_URI =
  "https://garcia-crm.vercel.app/api/agente-instagram/callback";
export const META_STATE_COOKIE = "agente_instagram_state";

export type MetaConfig = {
  appId: string;
  appSecret: string;
  configId: string;
};

/** Configuração da Meta ou null se faltar env (a tela mostra o aviso). */
export function metaConfig(): MetaConfig | null {
  const appId = process.env.META_APP_ID || "1884591806075462";
  const appSecret = process.env.META_APP_SECRET;
  // config_id é identificador público da configuração de login unificado.
  const configId = process.env.META_LOGIN_CONFIG_ID || "2002856624105566";
  if (!appSecret) return null;
  return { appId, appSecret, configId };
}

export function metaConfigMissing(): string[] {
  const missing: string[] = [];
  if (!process.env.META_APP_SECRET) missing.push("META_APP_SECRET");
  return missing;
}

function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** State assinado (HMAC) ligando o retorno da Meta ao agente certo. */
export function createMetaState(agentId: string, secret: string) {
  const nonce = randomBytes(16).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ agentId, nonce, exp: Date.now() + 15 * 60 * 1000 }),
  ).toString("base64url");
  return { state: `${payload}.${sign(payload, secret)}`, nonce };
}

export function verifyMetaState(
  state: string | null,
  secret: string,
  cookieNonce: string | undefined,
): string | null {
  if (!state) return null;
  const [payload, signature] = state.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload, secret);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (!data.agentId || !data.nonce || data.exp < Date.now()) return null;
    if (cookieNonce && cookieNonce !== data.nonce) return null;
    return String(data.agentId);
  } catch {
    return null;
  }
}

export function metaLoginUrl(cfg: MetaConfig, state: string) {
  const url = new URL("https://www.facebook.com/dialog/oauth");
  url.search = new URLSearchParams({
    client_id: cfg.appId,
    config_id: cfg.configId,
    redirect_uri: META_REDIRECT_URI,
    response_type: "code",
    display: "popup",
    override_default_response_type: "true",
    prompt: "login",
    state,
  }).toString();
  return url.toString();
}

type TokenResult = { accessToken: string; expiresAt: string | null };

/** Troca o código da Meta pelo token. Nunca registre código/token em log. */
export async function exchangeMetaCode(
  cfg: MetaConfig,
  code: string,
): Promise<TokenResult | null> {
  // A doc do login unificado mostra a troca sem redirect_uri; o fluxo
  // clássico do Facebook exige. Tentamos com, e sem se a Meta recusar.
  for (const withRedirect of [true, false]) {
    const params = new URLSearchParams({
      client_id: cfg.appId,
      client_secret: cfg.appSecret,
      code,
    });
    if (withRedirect) params.set("redirect_uri", META_REDIRECT_URI);
    const res = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/oauth/access_token?${params}`,
      { cache: "no-store" },
    ).catch(() => null);
    if (!res?.ok) continue;
    const data = await res.json().catch(() => null);
    if (!data?.access_token) continue;
    return {
      accessToken: String(data.access_token),
      expiresAt: data.expires_in
        ? new Date(Date.now() + Number(data.expires_in) * 1000).toISOString()
        : null, // configuração "Nunca": token sem expiração
    };
  }
  return null;
}

export type ConnectedInstagram = {
  igUserId: string;
  username: string | null;
  businessId: string | null;
};

/** Contas do Instagram que o cliente compartilhou com o app. */
export async function fetchConnectedInstagram(
  accessToken: string,
  preferredHandle?: string | null,
): Promise<ConnectedInstagram | null> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const [accountsRes, meRes] = await Promise.all([
    fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/me/assigned_instagram_accounts?fields=id,username`,
      { headers, cache: "no-store" },
    ).catch(() => null),
    fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/me?fields=client_business_id`,
      { headers, cache: "no-store" },
    ).catch(() => null),
  ]);
  if (!accountsRes?.ok) return null;
  const accounts = await accountsRes.json().catch(() => null);
  const list: { id: string; username?: string }[] = accounts?.data ?? [];
  if (list.length === 0) return null;
  const wanted = (preferredHandle ?? "").replace(/^@/, "").toLowerCase();
  const chosen =
    list.find((a) => (a.username ?? "").toLowerCase() === wanted) ?? list[0];
  let businessId: string | null = null;
  if (meRes?.ok) {
    const me = await meRes.json().catch(() => null);
    businessId = me?.client_business_id ? String(me.client_business_id) : null;
  }
  return {
    igUserId: String(chosen.id),
    username: chosen.username ? String(chosen.username) : null,
    businessId,
  };
}
