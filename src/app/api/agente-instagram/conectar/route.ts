import { NextResponse, type NextRequest } from "next/server";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  META_STATE_COOKIE, createMetaState, metaConfig, metaLoginUrl,
} from "@/lib/instagram-agent-meta";

export const dynamic = "force-dynamic";

/** Inicia a conexão oficial: só administrador logado, um agente por vez. */
export async function GET(request: NextRequest) {
  const profile = await getProfile();
  if (!profile) return NextResponse.redirect(new URL("/login", request.url));
  if (profile.role !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  const agentId = request.nextUrl.searchParams.get("agentId") ?? "";
  const cfg = metaConfig();
  if (!cfg) {
    return NextResponse.redirect(
      new URL("/agente-instagram?erro=config_meta", request.url),
    );
  }
  const supabase = await createClient();
  const { data: agent } = await supabase
    .from("instagram_agents").select("id").eq("id", agentId).single();
  if (!agent) {
    return NextResponse.redirect(
      new URL("/agente-instagram?erro=agente_nao_encontrado", request.url),
    );
  }
  const { state, nonce } = createMetaState(agentId, cfg.appSecret);
  const response = NextResponse.redirect(metaLoginUrl(cfg, state));
  response.cookies.set(META_STATE_COOKIE, nonce, {
    httpOnly: true, secure: true, sameSite: "lax",
    path: "/api/agente-instagram", maxAge: 15 * 60,
  });
  return response;
}
