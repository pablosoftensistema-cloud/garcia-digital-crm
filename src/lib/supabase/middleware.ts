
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
    path === "/contato" ||
    path === "/checklist" ||
    path === "/feira" ||
    path === "/api/captacao";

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
