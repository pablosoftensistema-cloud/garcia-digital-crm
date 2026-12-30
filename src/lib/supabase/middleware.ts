
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { CookieOptions } from "@supabase/ssr";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(
          list: {
            name: string;
            value: string;
            options?: CookieOptions;
          }[],
        ) {
          list.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );

          response = NextResponse.next({ request });

          list.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  const isPublic =
    path.startsWith("/login") ||
    path.startsWith("/o/") ||
    path === "/apresentacao" ||
    path === "/demonstracao" ||
    // Site na Hora: prévia pública do site do negócio, sem login.
    path === "/site-na-hora" ||
    // Carro de Som Digital, Comercial na Hora e Fachada Nova:
    // prévias públicas aprovadas por Pablo em 29/12/2026, sem login.
    path === "/carro-de-som" ||
    path === "/comercial-na-hora" ||
    path === "/fachada-nova" ||
    path === "/cartao" ||
    path.startsWith("/agendar/") ||
    path.startsWith("/avaliar/") ||
    path.startsWith("/negocio/") ||
    path.startsWith("/os/") ||
    path.startsWith("/fidelidade/") ||
    path === "/api/negocio/publico" ||
    path === "/api/fabrisia/negocio" ||
    path === "/api/agendamento" ||
    path === "/api/agendamento/publico" ||
    path.startsWith("/api/fabrisia/publico") ||
    // Voz do locutor do Carro de Som: prévia pública sem login,
    // com limite por IP na própria rota.
    path === "/api/carro-de-som/voz" ||
    path === "/contato" ||
    path === "/privacidade" ||
    path === "/checklist" ||
    path === "/feira" ||
    path === "/api/captacao" ||
    // 12 ideias (item 12): vídeo de tela de 30s da demonstração/apresentação,
    // público como as páginas de divulgação que o exibem.
    path === "/api/demo-video" ||
    // Lote 7 (item 99): página pública do parceiro e sua captação,
    // com as mesmas proteções das outras páginas de cliente.
    path.startsWith("/parceiro/") ||
    path === "/api/parceiro" ||
    // Assinatura de contrato pelo celular: página e API públicas,
    // protegidas pelo token de uso único do link.
    path.startsWith("/assinar/") ||
    path.startsWith("/api/assinatura/") ||
    // Agente Instagram: retorno da Meta e webhook chamam sem login,
    // protegidos por state assinado / token de verificação. A rota
    // /conectar continua exigindo administrador logado.
    path === "/api/agente-instagram/callback" ||
    path === "/api/agente-instagram/webhook";

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user && path.startsWith("/login")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return response;
}
