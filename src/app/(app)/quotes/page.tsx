import Link from "next/link";
import { Plus } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { QUOTE_STATUS, quoteStatus, quoteTotals } from "@/lib/quotes";
import { formatBRL, formatDate, todayISO } from "@/lib/utils";
import { quoteExpiry } from "@/lib/crm-forte";
import { duplicateQuote } from "@/modules/quotes/actions";
import { Copy } from "lucide-react";

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ status?: string; vencendo?: string }> }) {
  await requireModule("quotes");
  const { status = "", vencendo = "" } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("quotes")
    .select("id, number, title, status, discount, valid_until, created_at, clients(name), leads(name, company)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (QUOTE_STATUS.some((s) => s.value === status)) query = query.eq("status", status);
  const { data } = await query;
  const today = todayISO();
  const quotes = (data ?? []).filter((q) =>
    vencendo === "1" ? ["soon", "expired"].includes(quoteExpiry(q.valid_until, q.status, today).state) : true,
  );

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
        <label className="inline-flex h-10 items-center gap-2 rounded-md border border-line bg-white px-3 text-sm">
          <input type="checkbox" name="vencendo" value="1" defaultChecked={vencendo === "1"} className="size-4 accent-accent" />
          Vencidos ou vencendo em 3 dias
        </label>
      </form>

      <Card className="divide-y divide-line">
        {quotes.length === 0 && <p className="p-6 text-sm text-ink-soft">Nenhum orçamento ainda.</p>}
        {quotes.map((q) => {
          const st = quoteStatus(q.status);
          const expiry = quoteExpiry(q.valid_until, q.status, today);
          const t = quoteTotals(
            (lines ?? []).filter((l) => l.quote_id === q.id).map((l) => ({ description: "", quantity: Number(l.quantity), unit_price: Number(l.unit_price), recurring: l.recurring })),
            Number(q.discount),
          );
          const client = q.clients as unknown as { name: string } | null;
          const lead = q.leads as unknown as { name: string; company: string | null } | null;
          return (
            <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-paper">
              <Link href={`/quotes/${q.id}`} className="min-w-0 flex-1">
                <p className="truncate font-medium">{q.title}</p>
                <p className="truncate text-sm text-ink-soft">
                  {q.number} · {client?.name ?? lead?.company ?? lead?.name ?? "—"} · {formatDate(q.created_at)}
                  {q.valid_until ? ` · válido até ${formatDate(q.valid_until)}` : " · sem validade"}
                </p>
              </Link>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm">
                  {formatBRL(t.net)}{t.monthly > 0 && <span className="text-ink-mute"> + {formatBRL(t.monthly)}/mês</span>}
                </span>
                {expiry.label && expiry.state !== "ok" && (
                  <Badge tone={expiry.state === "expired" ? "danger" : "warn"}>{expiry.label}</Badge>
                )}
                <Badge tone={st.tone}>{st.label}</Badge>
                <form action={duplicateQuote.bind(null, q.id)}>
                  <button type="submit" title="Duplicar orçamento" aria-label={`Duplicar o orçamento ${q.number}`}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-line bg-white px-2.5 text-xs font-medium hover:bg-paper">
                    <Copy size={13} aria-hidden /> Duplicar
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </Card>
    </div>
  );
}
