import Link from "next/link";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { PAYMENT_STATUS, paymentStatus } from "@/modules/finance/constants";
import { markPaid, reopenPayment, cancelPayment } from "@/modules/finance/actions";
import { DeletePaymentButton } from "@/modules/finance/delete-payment-button";
import { formatBRL, formatDate, monthRange, todayISO } from "@/lib/utils";

export default async function FinancePage({
  searchParams,
}: { searchParams: Promise<{ mes?: string; status?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const { ym, startDate, endDate } = monthRange(sp.mes);
  const statusFilter = PAYMENT_STATUS.some((s) => s.value === sp.status) ? sp.status : "";

  const supabase = await createClient();
  // Cobranças pendentes com vencimento passado viram "em atraso"
  await supabase.from("payments").update({ status: "overdue" }).eq("status", "pending").lt("due_date", todayISO());

  let listQuery = supabase
    .from("payments")
    .select("id, description, amount, due_date, paid_at, status, clients(id, name)")
    .gte("due_date", startDate).lt("due_date", endDate)
    .order("due_date");
  if (statusFilter) listQuery = listQuery.eq("status", statusFilter);

  const [{ data: payments }, { data: month }, { data: overdue }, { data: mrr }] = await Promise.all([
    listQuery,
    supabase.from("payments").select("amount, status").gte("due_date", startDate).lt("due_date", endDate),
    supabase.from("payments").select("amount").eq("status", "overdue"),
    supabase.from("contracts").select("monthly_value").eq("status", "active").eq("recurring", true),
  ]);

  const sum = (rows: { amount: number }[] | null) => (rows ?? []).reduce((s, r) => s + Number(r.amount), 0);
  const valid = (month ?? []).filter((p) => p.status !== "cancelled");
  const cards = [
    { label: "Previsto no mês", value: sum(valid) },
    { label: "Recebido no mês", value: sum(valid.filter((p) => p.status === "paid")) },
    { label: "A receber no mês", value: sum(valid.filter((p) => p.status !== "paid")) },
    { label: "Total em atraso", value: sum(overdue), danger: true },
    { label: "Receita recorrente mensal", value: (mrr ?? []).reduce((s, c) => s + Number(c.monthly_value), 0) },
  ];

  return (
    <div className="max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Financeiro</h1>
          <p className="text-sm text-ink-soft">Cobranças, pagamentos e vencimentos. Visível somente para administradores.</p>
        </div>
        <Link href="/finance/new" className={linkButtonClass()}><Plus size={16} /> Nova cobrança</Link>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <Card key={c.label} className="p-4">
            <p className="text-xs text-ink-soft">{c.label}</p>
            <p className={`mt-1 text-xl font-semibold ${c.danger && c.value > 0 ? "text-danger" : ""}`}>{formatBRL(c.value)}</p>
          </Card>
        ))}
      </div>

      <form className="mb-4 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-ink-soft">Mês<Input type="month" name="mes" defaultValue={ym} /></label>
        <label className="flex flex-col gap-1 text-xs text-ink-soft">Situação
          <Select name="status" defaultValue={statusFilter}>
            <option value="">Todas</option>
            {PAYMENT_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </label>
        <Button type="submit" variant="outline">Filtrar</Button>
      </form>

      <Card className="divide-y divide-line">
        {(payments ?? []).length === 0 && <p className="p-6 text-sm text-ink-soft">Nenhuma cobrança neste período.</p>}
        {(payments ?? []).map((p) => {
          const st = paymentStatus(p.status);
          const client = p.clients as unknown as { id: string; name: string } | null;
          return (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{client?.name ?? "—"}</p>
                <p className="truncate text-sm text-ink-soft">
                  {p.description ?? "Cobrança"} · vence {formatDate(p.due_date)}
                  {p.paid_at ? ` · pago em ${formatDate(p.paid_at)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm font-medium">{formatBRL(Number(p.amount))}</span>
                <Badge tone={st.tone}>{st.label}</Badge>
                <div className="flex items-center gap-3 text-xs">
                  {p.status !== "paid" && p.status !== "cancelled" && (
                    <form action={markPaid.bind(null, p.id)}><button className="font-medium text-accent-dark hover:underline">Marcar como pago</button></form>
                  )}
                  {p.status === "paid" && (
                    <form action={reopenPayment.bind(null, p.id)}><button className="text-ink-soft hover:underline">Reabrir</button></form>
                  )}
                  {p.status !== "paid" && p.status !== "cancelled" && (
                    <form action={cancelPayment.bind(null, p.id)}><button className="text-ink-soft hover:underline">Cancelar</button></form>
                  )}
                  <DeletePaymentButton id={p.id} />
                </div>
              </div>
            </div>
          );
        })}
      </Card>
    </div>
  );
}
