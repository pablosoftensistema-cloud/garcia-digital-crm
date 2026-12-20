import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  META_STATE_COOKIE, exchangeMetaCode, fetchConnectedInstagram,
  metaConfig, verifyMetaState,
} from "@/lib/instagram-agent-meta";
import { activateInstagramWebhookReceiving } from "@/lib/instagram-agent-webhook";

export const dynamic = "force-dynamic";

function back(request: NextRequest, query: string) {
  const response = NextResponse.redirect(
    new URL(`/agente-instagram?${query}`, request.url),
  );
  response.cookies.delete(META_STATE_COOKIE);
  return response;
}

/**
 * Retorno da Meta após o cliente autorizar. Rota pública (a Meta chama sem
 * login), protegida pelo state assinado. Token nunca vai para URL/log.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  if (params.get("error")) return back(request, "erro=autorizacao_cancelada");
  const code = params.get("code");
  const cfg = metaConfig();
  if (!cfg) return back(request, "erro=config_meta");
  const agentId = verifyMetaState(
    params.get("state"), cfg.appSecret,
    request.cookies.get(META_STATE_COOKIE)?.value,
  );
  if (!agentId || !code) return back(request, "erro=retorno_invalido");

  const admin = createAdminClient();
  if (!admin) return back(request, "erro=servidor");
  const { data: agent } = await admin
    .from("instagram_agents").select("id, instagram_handle, status")
    .eq("id", agentId).single();
  if (!agent) return back(request, "erro=agente_nao_encontrado");

  const token = await exchangeMetaCode(cfg, code);
  if (!token) return back(request, "erro=troca_do_codigo");

  const connected = await fetchConnectedInstagram(
    token.accessToken, agent.instagram_handle,
  );
  if (!connected) return back(request, "erro=sem_conta_compartilhada");

  const { error } = await admin.from("instagram_agents").update({
    ig_user_id: connected.igUserId,
    ig_username: connected.username,
    instagram_handle: connected.username ?? agent.instagram_handle,
    access_token: token.accessToken,
    token_expires_at: token.expiresAt,
    connected_at: new Date().toISOString(),
    meta_business_id: connected.businessId,
    status: agent.status === "aguardando_implantacao" ? "ativo" : agent.status,
    updated_at: new Date().toISOString(),
  }).eq("id", agentId);
  if (error) return back(request, "erro=salvar_conexao");

  // Ativa comentários/mensagens na conta. Se a Meta recusar, a conexão
  // continua válida e o erro fica no card para tentar pelo botão.
  const receiving = await activateInstagramWebhookReceiving(agentId)
    .catch(() => ({ ok: false }));
  return back(
    request,
    `conectado=1&recebimento=${receiving.ok ? "ativo" : "erro"}`,
  );
}
