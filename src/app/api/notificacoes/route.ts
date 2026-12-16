import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";

// 41/42 · Lead novo e chamado novo para o aviso no painel/navegador.
// Equipe logada; sem serviço pago (o painel consulta a cada minuto).

export async function GET(req: NextRequest) {
  const profile = await getProfile();
  if (!profile) return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });
  if (profile.role === "client") {
    return NextResponse.json({ error: "Avisos internos da equipe." }, { status: 403 });
  }

  const desdeRaw = req.nextUrl.searchParams.get("desde") ?? "";
  const desdeDate = new Date(desdeRaw);
  const desde = Number.isNaN(desdeDate.getTime())
    ? new Date(Date.now() - 7 * 86400000).toISOString()
    : desdeDate.toISOString();

  const supabase = await createClient();
  const [{ data: leads }, { data: tickets }] = await Promise.all([
    supabase
      .from("leads")
      .select("id, name, company, source, created_at")
      .gt("created_at", desde)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("tickets")
      .select("id, protocol, title, opened_by, created_at, clients(name)")
      .gt("created_at", desde)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const notices = [
    ...(leads ?? []).map((l) => ({
      kind: "lead" as const,
      id: l.id,
      title: l.company ?? l.name,
      detail: l.source ? `Chegou por: ${l.source}` : "Lead cadastrado no CRM",
      href: `/leads/${l.id}`,
      at: l.created_at,
    })),
    ...(tickets ?? [])
      // Chamado aberto pela própria pessoa não precisa de aviso para ela.
      .filter((t) => t.opened_by !== profile.id)
      .map((t) => {
        const client = t.clients as unknown as { name: string } | null;
        return {
          kind: "ticket" as const,
          id: t.id,
          title: `${t.protocol} · ${t.title}`,
          detail: client?.name ?? "Chamado de suporte",
          href: `/tickets/${t.id}`,
          at: t.created_at,
        };
      }),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return NextResponse.json(
    { notices, serverTime: new Date().toISOString() },
    { headers: { "cache-control": "no-store" } },
  );
}
