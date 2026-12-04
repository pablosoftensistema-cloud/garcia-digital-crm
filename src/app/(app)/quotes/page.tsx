import Link from "next/link";
import { Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { QUOTE_STATUS, quoteStatus, quoteTotals } from "@/lib/quotes";
import { formatBRL, formatDate } from "@/lib/utils";

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff();
  const { status = "" } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("quotes")
    .select("id, number, title, status, discount, created_at, clients(name), leads(name, company)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (QUOTE_STATUS.some((s) => s.value === status)) query = query.eq("status", status);
  const { data } = await query;
  const quotes = data ?? [];

  const { data: lines } = quotes.length
    ? await supabase.from("quote_items").select("quote_id, quantity, unit_price, recurring").in("quote_id", quotes.map((q) => q.id))
    : { data: [] };

  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Orçamentos</h1>
          <p className="text-sm text-ink-soft">Monte, envie e acompanhe as propostas para clientes e leads.</p>
        </div>
        <Link href="/quotes/new" className={linkButtonClass()}><Plus size={16} /> Novo orçamento</Link>
      </div>

      <form className="mb-4 flex gap-2">
        <Select name="status" defaultValue={status} className="max-w-48" aria-label="Situação">
          <option value="">Todas as situações</option>
          {QUOTE_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
        <Button type="submit" variant="outline">Filtrar</Button>
      </form>

      <Card className="divide-y divide-line">
        {quotes.length === 0 && <p className="p-6 text-sm text-ink-soft">Nenhum orçamento ainda.</p>}
        {quotes.map((q) => {
          const st = quoteStatus(q.status);
          const t = quoteTotals(
            (lines ?? []).filter((l) => l.quote_id === q.id).map((l) => ({ description: "", quantity: Number(l.quantity), unit_price: Number(l.unit_price), recurring: l.recurring })),
            Number(q.discount),
          );
          const client = q.clients as unknown as { name: string } | null;
          const lead = q.leads as unknown as { name: string; company: string | null } | null;
          return (
            <Link key={q.id} href={`/quotes/${q.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-paper">
              <div className="min-w-0">
                <p className="truncate font-medium">{q.title}</p>
                <p className="truncate text-sm text-ink-soft">{q.number} · {client?.name ?? lead?.company ?? lead?.name ?? "—"} · {formatDate(q.created_at)}</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm">
                  {formatBRL(t.net)}{t.monthly > 0 && <span className="text-ink-mute"> + {formatBRL(t.monthly)}/mês</span>}
                </span>
                <Badge tone={st.tone}>{st.label}</Badge>
              </div>
            </Link>
          );
        })}
      </Card>
    </div>
  );
}
