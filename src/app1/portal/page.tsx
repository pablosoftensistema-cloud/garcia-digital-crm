import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { ticketStatus } from "@/modules/tickets/constants";
import { formatBRL, formatDate, todayISO } from "@/lib/utils";

export default async function PortalPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const [{ data: tickets }, { data: docs }, { data: payments }] = await Promise.all([
    supabase.from("tickets").select("id, protocol, title, status, created_at").order("created_at", { ascending: false }).limit(10),
    supabase.from("documents").select("id, name, category, created_at").order("created_at", { ascending: false }).limit(10),
    supabase.from("payments").select("id, amount, due_date, status").in("status", ["pending", "overdue"]).order("due_date"),
  ]);

  const today = todayISO();
  const open = payments ?? [];
  const overdue = open.filter((p) => p.due_date < today);
  const upcoming = open.find((p) => p.due_date >= today);
  const sum = (rows: { amount: number }[]) => rows.reduce((s, r) => s + Number(r.amount), 0);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Olá, {profile.full_name}</h1>
        <p className="text-sm text-ink-soft">Acompanhe suas mensalidades, chamados e documentos.</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-ink-soft">Em aberto</p>
          <p className="mt-1 text-xl font-semibold">{formatBRL(sum(open))}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-soft">Em atraso</p>
          <p className={`mt-1 text-xl font-semibold ${overdue.length ? "text-danger" : ""}`}>{formatBRL(sum(overdue))}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-soft">Próximo vencimento</p>
          <p className="mt-1 text-xl font-semibold">{upcoming ? formatDate(upcoming.due_date) : "—"}</p>
          {upcoming && <p className="text-xs text-ink-mute">{formatBRL(Number(upcoming.amount))}</p>}
        </Card>
        <Link href="/portal/mensalidades" className="text-sm text-accent-dark hover:underline sm:col-span-3">Ver todas as mensalidades →</Link>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Seus chamados</h2>
          <Link href="/portal/new" className={linkButtonClass()}><Plus size={16} /> Novo chamado</Link>
        </div>
        <Card className="divide-y divide-line">
          {(tickets ?? []).length === 0 && <p className="p-4 text-sm text-ink-soft">Você ainda não abriu nenhum chamado.</p>}
          {(tickets ?? []).map((t) => {
            const st = ticketStatus(t.status);
            return (
              <Link key={t.id} href={`/portal/tickets/${t.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-paper">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{t.title}</p>
                  <p className="text-xs text-ink-mute">{t.protocol} · {formatDate(t.created_at)}</p>
                </div>
                <Badge tone={st.tone}>{st.label}</Badge>
              </Link>
            );
          })}
        </Card>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Documentos disponíveis</h2>
        <Card className="divide-y divide-line">
          {(docs ?? []).length === 0 && <p className="p-4 text-sm text-ink-soft">Nenhum documento disponível no momento.</p>}
          {(docs ?? []).map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{d.name}</p>
                <p className="text-xs text-ink-mute">{d.category ?? "Documento"} · {formatDate(d.created_at)}</p>
              </div>
              <a href={`/api/documents/${d.id}`} className="flex items-center gap-1 text-sm text-accent-dark hover:underline">
                <Download size={14} /> Baixar
              </a>
            </div>
          ))}
        </Card>
      </section>
    </div>
  );
}
