import Link from "next/link";
import { Plus } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { OPEN_STATUSES, TICKET_STATUS, ticketPriority, ticketStatus } from "@/modules/tickets/constants";
import { formatDate } from "@/lib/utils";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";

export default async function TicketsPage({
  searchParams,
}: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const profile = await requireModule("tickets");
  const { status = "pendentes", q = "" } = await searchParams;
  const term = q.replace(/[,()%*]/g, " ").trim();

  const supabase = await createClient();
  let query = supabase
    .from("tickets")
    .select("id, protocol, title, priority, status, created_at, clients(name)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (status === "pendentes") query = query.in("status", OPEN_STATUSES);
  else if (status !== "todos") query = query.eq("status", status);
  if (term) query = query.or(`title.ilike.%${term}%,protocol.ilike.%${term}%`);
  const { data } = await query;
  const tickets = data ?? [];

  return (
    <div className="max-w-6xl">
      <SectionTabs tabs={SECTION_TABS.portal} activeHref="/tickets" profile={profile} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Chamados</h1>
          <p className="text-sm text-ink-soft">Solicitações abertas pela equipe e pelos clientes.</p>
        </div>
        <Link href="/tickets/new" className={linkButtonClass()}><Plus size={16} /> Novo chamado</Link>
      </div>

      <form className="mb-4 flex flex-wrap gap-2">
        <Input name="q" defaultValue={q} placeholder="Buscar por assunto ou protocolo" className="max-w-xs" />
        <Select name="status" defaultValue={status} className="max-w-48">
          <option value="pendentes">Pendentes</option>
          <option value="todos">Todos</option>
          {TICKET_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
        <Button variant="outline" type="submit">Filtrar</Button>
      </form>

      <Card className="divide-y divide-line">
        {tickets.length === 0 && <p className="p-6 text-sm text-ink-soft">Nenhum chamado encontrado.</p>}
        {tickets.map((t) => {
          const st = ticketStatus(t.status);
          const pr = ticketPriority(t.priority);
          const client = t.clients as unknown as { name: string } | null;
          return (
            <Link key={t.id} href={`/tickets/${t.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-paper">
              <div className="min-w-0">
                <p className="truncate font-medium">{t.title}</p>
                <p className="truncate text-sm text-ink-soft">{t.protocol} · {client?.name ?? "—"} · {formatDate(t.created_at)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge tone={pr.tone}>{pr.label}</Badge>
                <Badge tone={st.tone}>{st.label}</Badge>
              </div>
            </Link>
          );
        })}
      </Card>
    </div>
  );
}
