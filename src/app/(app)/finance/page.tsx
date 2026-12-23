import Link from "next/link";
import { Plus, Receipt } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import {
  EXPENSE_CATEGORIES, EXPENSE_PAYMENT_METHODS, PAYMENT_STATUS,
  expenseCategoryLabel, expenseMethodLabel, expenseStatus, paymentStatus,
} from "@/modules/finance/constants";
import {
  cancelExpense, markExpensePaid, markPaid, markReminderSent,
  reopenExpense, reopenPayment, cancelPayment,
} from "@/modules/finance/actions";
import { DeleteExpenseButton, ExpenseForm } from "@/modules/finance/expense-form";
import { DeletePaymentButton } from "@/modules/finance/delete-payment-button";
import { ChargeToolsToggle, FinanceSettingsForm, WhatsAppChargeLink } from "@/modules/finance/components";
import { waNumber } from "@/lib/contacts";
import {
  REMINDER_STEPS, cashFlow, chargeMessage, delinquencyRanking, diffDays,
  earlyDiscount, expenseSummary, pixPayload, pixTxid, recurringByClient, reminderStage,
} from "@/lib/finance";
import { formatBRL, formatDate, monthRange, todayISO } from "@/lib/utils";

type ClientRef = { id: string; name: string; phone?: string | null } | null;
type PaymentRow = {
  id: string; description: string | null; amount: number; due_date: string;
  paid_at: string | null; status: string; client_id?: string; clients: unknown;
};

type ExpenseRowDb = {
  id: string; description: string; supplier: string | null; category: string;
  amount: number; due_date: string; status: string; paid_at: string | null;
  payment_method: string | null; recurring: boolean; notes: string | null;
};

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{
    mes?: string; status?: string;
    despesa_status?: string; categoria?: string; busca?: string;
  }>;
}) {
  await requireModule("finance");
  const sp = await searchParams;
  const { ym, startDate, endDate } = monthRange(sp.mes);
  const statusFilter = PAYMENT_STATUS.some((s) => s.value === sp.status) ? sp.status : "";
  const expenseStatusFilter = ["pending", "overdue", "paid", "cancelled"].includes(sp.despesa_status ?? "")
    ? sp.despesa_status! : "";
  const categoryFilter = EXPENSE_CATEGORIES.some((c) => c.value === sp.categoria) ? sp.categoria! : "";
  const searchFilter = (sp.busca ?? "").trim().toLowerCase();
  const today = todayISO();

  const supabase = await createClient();
  // Cobranças pendentes com vencimento passado viram "em atraso"
  await supabase.from("payments").update({ status: "overdue" }).eq("status", "pending").lt("due_date", today);

  let listQuery = supabase
    .from("payments")
    .select("id, description, amount, due_date, paid_at, status, client_id, clients(id, name, phone)")
    .gte("due_date", startDate).lt("due_date", endDate)
    .order("due_date");
  if (statusFilter) listQuery = listQuery.eq("status", statusFilter);

  const [
    { data: payments }, { data: dueInMonth }, { data: paidInMonth },
    { data: overdue }, { data: open }, { data: contracts }, { data: company },
    { data: reminderLog }, expensesResult,
  ] = await Promise.all([
    listQuery,
    supabase.from("payments").select("id, amount, due_date, paid_at, status")
      .gte("due_date", startDate).lt("due_date", endDate),
    supabase.from("payments").select("id, amount, due_date, paid_at, status")
      .gte("paid_at", startDate).lt("paid_at", endDate),
    supabase.from("payments").select("id, amount, due_date, client_id, clients(id, name)")
      .eq("status", "overdue").order("due_date"),
    supabase.from("payments")
      .select("id, description, amount, due_date, paid_at, status, client_id, clients(id, name, phone)")
      .in("status", ["pending", "overdue"]).order("due_date").limit(300),
    supabase.from("contracts").select("client_id, monthly_value, clients(id, name)")
      .eq("status", "active").eq("recurring", true),
    supabase.from("company_settings").select("*").eq("id", true).single(),
    // Antes da migration 0014 a tabela não existe: a régua funciona sem o registro.
    supabase.from("payment_reminder_log").select("payment_id, stage, sent_at"),
    // Contas a pagar do mês, pagas no mês e todas as em aberto (vencidas e
    // próximos vencimentos entram no resumo mesmo fora do mês filtrado).
    // Antes da migration 0024 a tabela não existe: a tela avisa e segue.
    supabase.from("expenses")
      .select("id, description, supplier, category, amount, due_date, status, paid_at, payment_method, recurring, notes")
      .or(`and(due_date.gte.${startDate},due_date.lt.${endDate}),and(paid_at.gte.${startDate},paid_at.lt.${endDate}),status.eq.pending`)
      .order("due_date").limit(500),
  ]);
  const expensesMissing = !!expensesResult.error;
  const allExpenses = (expensesResult.data ?? []) as unknown as ExpenseRowDb[];

  // Desconto concedido e número do recibo (migration 0014), sem quebrar antes dela.
  const relevantIds = [...new Set([
    ...(payments ?? []).map((p) => p.id),
    ...(dueInMonth ?? []).map((p) => p.id),
    ...(paidInMonth ?? []).map((p) => p.id),
  ])];
  const extras = new Map<string, { discount_amount: number; receipt_number: string | null }>();
  if (relevantIds.length > 0) {
    const { data } = await supabase.from("payments")
      .select("id, discount_amount, receipt_number").in("id", relevantIds);
    for (const row of data ?? []) {
      extras.set(row.id, {
        discount_amount: Number(row.discount_amount ?? 0),
        receipt_number: row.receipt_number ?? null,
      });
    }
  }
  const withExtras = <T extends { id: string }>(rows: T[] | null) =>
    (rows ?? []).map((r) => ({ ...r, discount_amount: extras.get(r.id)?.discount_amount ?? 0 }));

  // ───────── Configuração Pix / desconto (56, 57, 63) ─────────
  const settings = {
    pix_key: company?.pix_key ?? null,
    pix_receiver_name: company?.pix_receiver_name ?? company?.trade_name ?? null,
    pix_city: company?.pix_city ?? company?.city ?? null,
    early_discount_percent: Number(company?.early_discount_percent ?? 0),
    early_discount_days: Number(company?.early_discount_days ?? 0),
  };
  const pixConfig = {
    key: settings.pix_key,
    receiverName: settings.pix_receiver_name,
    city: settings.pix_city,
  };
  const earlyConfig = {
    percent: settings.early_discount_percent,
    daysBefore: settings.early_discount_days,
  };
  const pixReady = !!settings.pix_key && !!settings.pix_receiver_name && !!settings.pix_city;

  // ───────── Indicadores e fluxo de caixa do mês (61) ─────────
  const cashRows = withExtras([
    ...new Map([...(dueInMonth ?? []), ...(paidInMonth ?? [])].map((r) => [r.id, r])).values(),
  ]);
  const flow = cashFlow(cashRows, ym, allExpenses);
  const expenses = expenseSummary(allExpenses, ym, today);
  const monthExpenses = allExpenses.filter(
    (e) => e.due_date >= startDate && e.due_date < endDate,
  );
  const visibleExpenses = monthExpenses.filter((e) => {
    const key = expenseStatus(e.status, e.due_date, today).key;
    if (expenseStatusFilter === "pending" && key !== "pending" && key !== "today") return false;
    if (expenseStatusFilter && expenseStatusFilter !== "pending" && key !== expenseStatusFilter) return false;
    if (categoryFilter && e.category !== categoryFilter) return false;
    if (searchFilter) {
      const hay = `${e.description} ${e.supplier ?? ""} ${expenseCategoryLabel(e.category)}`.toLowerCase();
      if (!hay.includes(searchFilter)) return false;
    }
    return true;
  });
  const overdueTotal = (overdue ?? []).reduce((s, r) => s + Number(r.amount), 0);
  const recurring = recurringByClient(
    (contracts ?? []).map((c) => ({
      client_id: c.client_id,
      clientName: (c.clients as unknown as ClientRef)?.name ?? "—",
      monthly_value: Number(c.monthly_value),
    })),
  );
  const cards = [
    { label: "Previsto no mês", value: flow.previsto },
    { label: "Recebido no mês", value: flow.recebido },
    { label: "A receber no mês", value: flow.aReceber },
    { label: "Total em atraso", value: overdueTotal, danger: true },
    { label: "Receita recorrente mensal", value: recurring.total },
  ];

  // ───────── Inadimplência (62) e régua de cobrança (58, 59) ─────────
  const delinquency = delinquencyRanking(
    (overdue ?? []).map((r) => ({
      client_id: r.client_id,
      clientName: (r.clients as unknown as ClientRef)?.name ?? "—",
      amount: Number(r.amount),
      due_date: r.due_date,
    })),
    today,
  );
  const sentStages = new Set((reminderLog ?? []).map((r) => `${r.payment_id}:${r.stage}`));
  const openRows = (open ?? []) as unknown as PaymentRow[];
  const dueSoon = openRows.filter((p) => diffDays(today, p.due_date) <= 7);
  const programmedLater = openRows.length - dueSoon.length;

  const chargeTools = (p: PaymentRow) => {
    const client = p.clients as ClientRef;
    const amount = Number(p.amount);
    const early = earlyDiscount(amount, p.due_date, today, earlyConfig);
    const pixAmount = early.eligible ? early.net : amount;
    const pix = pixPayload(pixConfig, pixAmount, pixTxid(p.id));
    const message = chargeMessage({
      clientName: client?.name ?? "cliente",
      description: p.description,
      amount,
      dueDate: p.due_date,
      today,
      pixCode: "payload" in pix ? pix.payload : null,
      early,
    });
    return { client, amount, early, pixAmount, pix, message };
  };

  return (
    <div className="max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Financeiro</h1>
          <p className="text-sm text-ink-soft">Cobranças a receber, contas a pagar, fluxo de caixa e vencimentos. Visível somente para administradores.</p>
        </div>
        <Link href="/finance/new" className={linkButtonClass()}><Plus size={16} /> Nova cobrança</Link>
      </div>

      {!pixReady && (
        <p role="alert" className="mb-6 rounded-md bg-warn-tint p-3 text-sm text-warn">
          O Pix copia e cola e o QR Pix ainda não estão ativos: cadastre a chave Pix,
          o nome e a cidade do recebedor em{" "}
          <Link href="#configuracao-pix" className="font-medium underline">Configuração do Pix</Link>{" "}
          aqui embaixo. O sistema não inventa chave nenhuma.
        </p>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <Card key={c.label} className="p-4">
            <p className="text-xs text-ink-soft">{c.label}</p>
            <p className={`mt-1 text-xl font-semibold ${c.danger && c.value > 0 ? "text-danger" : ""}`}>{formatBRL(c.value)}</p>
          </Card>
        ))}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Contas a pagar no mês", value: expenses.aPagarMes },
          { label: "Despesas pagas no mês", value: expenses.pagasMes },
          { label: `Contas vencidas (${expenses.vencidasCount})`, value: expenses.vencidas, danger: true },
          {
            label: `Vence hoje e próximos 7 dias (${expenses.venceHojeCount + expenses.proximos7Count})`,
            value: expenses.venceHoje + expenses.proximos7,
          },
          { label: "Saldo do mês (recebido − despesas pagas)", value: flow.saldoMes, danger: flow.saldoMes < 0 },
        ].map((c) => (
          <Card key={c.label} className="p-4">
            <p className="text-xs text-ink-soft">{c.label}</p>
            <p className={`mt-1 text-xl font-semibold ${c.danger && c.value !== 0 ? "text-danger" : ""}`}>{formatBRL(c.value)}</p>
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

      {/* Fluxo de caixa do mês (61) */}
      <Card className="mb-6 p-6">
        <h2 className="mb-1 font-semibold">Fluxo de caixa do mês</h2>
        <p className="mb-4 text-sm text-ink-soft">
          Previsto {formatBRL(flow.previsto)} · recebido {formatBRL(flow.recebido)}
          {flow.percentRecebido !== null && <> ({flow.percentRecebido}% do previsto)</>}
          {" "}· a receber {formatBRL(flow.aReceber)}
          {flow.descontos > 0 && <> · descontos por antecipação {formatBRL(flow.descontos)}</>}
          {" "}· despesas previstas {formatBRL(flow.despesasPrevistas)} · despesas pagas {formatBRL(flow.despesasPagas)}
          {" "}· saldo do mês {formatBRL(flow.saldoMes)} · previsto líquido {formatBRL(flow.previstoLiquido)}.
          O recebido e as despesas pagas contam pela data do pagamento; o previsto, pelo vencimento.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-mute">
              <tr>
                <th className="pb-2 font-medium">Período</th>
                <th className="pb-2 text-right font-medium">Previsto (vencimentos)</th>
                <th className="pb-2 text-right font-medium">Recebido</th>
                <th className="pb-2 text-right font-medium">Despesas previstas</th>
                <th className="pb-2 text-right font-medium">Despesas pagas</th>
                <th className="pb-2 text-right font-medium">Saldo acumulado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {flow.weeks.map((w) => (
                <tr key={w.label}>
                  <td className="py-2">{w.label}</td>
                  <td className="py-2 text-right">{formatBRL(w.previsto)}</td>
                  <td className="py-2 text-right">{formatBRL(w.recebido)}</td>
                  <td className="py-2 text-right">{formatBRL(w.despesasPrevistas)}</td>
                  <td className="py-2 text-right">{formatBRL(w.despesasPagas)}</td>
                  <td className={`py-2 text-right font-medium ${w.saldoAcumulado < 0 ? "text-danger" : ""}`}>
                    {formatBRL(w.saldoAcumulado)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Régua de cobrança com links prontos (58, 59) */}
      <Card className="mb-6 p-6">
        <h2 className="mb-1 font-semibold">Régua de cobrança</h2>
        <p className="mb-4 text-sm text-ink-soft">
          Etapas: {REMINDER_STEPS.join(" · ")}. Cada cobrança abaixo já vem com a
          mensagem pronta no WhatsApp{pixReady ? ", incluindo o Pix copia e cola" : ""} —
          você revisa e envia. Depois de enviar, marque como enviado para não repetir.
          {programmedLater > 0 && <> Outras {programmedLater} cobrança(s) vencem em mais de 7 dias e entram aqui quando chegar a hora.</>}
        </p>
        {dueSoon.length === 0 && (
          <p className="text-sm text-ink-soft">Nenhuma cobrança vencendo nos próximos 7 dias nem em atraso. </p>
        )}
        <div className="divide-y divide-line">
          {dueSoon.map((p) => {
            const stage = reminderStage(p.due_date, today);
            const tools = chargeTools(p);
            const sent = sentStages.has(`${p.id}:${stage.key}`);
            return (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {tools.client?.name ?? "—"} <Badge tone={stage.tone}>{stage.label}</Badge>
                    {sent && <Badge tone="accent">Lembrete enviado</Badge>}
                  </p>
                  <p className="truncate text-sm text-ink-soft">
                    {p.description ?? "Cobrança"} · {formatBRL(tools.amount)} · vence {formatDate(p.due_date)}
                    {tools.early.eligible && tools.early.discount > 0 &&
                      ` · com desconto antecipado: ${formatBRL(tools.early.net)} até ${formatDate(tools.early.deadline)}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <WhatsAppChargeLink phone={waNumber(tools.client?.phone)} message={tools.message} label="Lembrete no WhatsApp" />
                  {!sent && stage.key !== "programado" && (
                    <form action={markReminderSent.bind(null, p.id, stage.key)}>
                      <Button type="submit" variant="ghost">Marcar como enviado</Button>
                    </form>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        {/* Inadimplência: ranking (62) */}
        <Card className="p-6">
          <h2 className="mb-1 font-semibold">Inadimplência — ranking</h2>
          <p className="mb-4 text-sm text-ink-soft">
            {delinquency.charges === 0
              ? "Nenhuma cobrança em atraso."
              : `${formatBRL(delinquency.total)} em atraso · ${delinquency.clients} cliente(s) · ${delinquency.charges} cobrança(s).`}
          </p>
          <div className="divide-y divide-line">
            {delinquency.ranking.map((r, i) => (
              <div key={r.clientId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {i + 1}. <Link href={`/clients/${r.clientId}`} className="hover:underline">{r.clientName}</Link>
                  </p>
                  <p className="text-xs text-ink-soft">
                    {r.count} cobrança(s) · mais antiga vence {formatDate(r.oldestDue)} · até {r.maxDaysLate} dia(s) de atraso
                  </p>
                </div>
                <span className="font-semibold text-danger">{formatBRL(r.total)}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Receita recorrente por cliente (65) */}
        <Card className="p-6">
          <h2 className="mb-1 font-semibold">Receita recorrente por cliente</h2>
          <p className="mb-4 text-sm text-ink-soft">
            {recurring.clients === 0
              ? "Nenhum contrato recorrente ativo."
              : `${formatBRL(recurring.total)}/mês (${formatBRL(recurring.yearly)}/ano) em ${recurring.clients} cliente(s), pelos contratos recorrentes ativos.`}
          </p>
          <div className="divide-y divide-line">
            {recurring.rows.map((r) => (
              <div key={r.clientId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    <Link href={`/clients/${r.clientId}`} className="hover:underline">{r.clientName}</Link>
                  </p>
                  <p className="text-xs text-ink-soft">
                    {r.contracts} contrato(s) · {r.sharePercent}% da receita recorrente · {formatBRL(r.yearly)}/ano
                  </p>
                </div>
                <span className="font-semibold">{formatBRL(r.monthly)}/mês</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Cobranças do mês: Pix/QR (56, 57), lembrete (58), recibo (60), desconto (63) */}
      <h2 className="mb-3 font-semibold">Cobranças do mês</h2>
      <Card className="mb-6 divide-y divide-line">
        {(payments ?? []).length === 0 && <p className="p-6 text-sm text-ink-soft">Nenhuma cobrança neste período.</p>}
        {((payments ?? []) as unknown as PaymentRow[]).map((p) => {
          const st = paymentStatus(p.status);
          const tools = chargeTools(p);
          const discountGranted = extras.get(p.id)?.discount_amount ?? 0;
          const open_ = p.status !== "paid" && p.status !== "cancelled";
          return (
            <div key={p.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{tools.client?.name ?? "—"}</p>
                  <p className="truncate text-sm text-ink-soft">
                    {p.description ?? "Cobrança"} · vence {formatDate(p.due_date)}
                    {p.paid_at ? ` · pago em ${formatDate(p.paid_at)}` : ""}
                    {discountGranted > 0 && ` · desconto antecipado de ${formatBRL(discountGranted)}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-medium">{formatBRL(tools.amount)}</span>
                  <Badge tone={st.tone}>{st.label}</Badge>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {open_ && tools.early.eligible && tools.early.discount > 0 ? (
                      <>
                        <form action={markPaid.bind(null, p.id, true)}>
                          <button className="font-medium text-accent-dark hover:underline">
                            Baixar com desconto ({formatBRL(tools.early.net)})
                          </button>
                        </form>
                        <form action={markPaid.bind(null, p.id, false)}>
                          <button className="text-ink-soft hover:underline">Baixar valor cheio</button>
                        </form>
                      </>
                    ) : open_ ? (
                      <form action={markPaid.bind(null, p.id, false)}>
                        <button className="font-medium text-accent-dark hover:underline">Marcar como pago</button>
                      </form>
                    ) : null}
                    {p.status === "paid" && (
                      <>
                        <Link href={`/finance/${p.id}/recibo`} className="inline-flex items-center gap-1 font-medium text-accent-dark hover:underline">
                          <Receipt size={13} aria-hidden /> Recibo
                        </Link>
                        <form action={reopenPayment.bind(null, p.id)}><button className="text-ink-soft hover:underline">Reabrir</button></form>
                      </>
                    )}
                    {open_ && (
                      <form action={cancelPayment.bind(null, p.id)}><button className="text-ink-soft hover:underline">Cancelar</button></form>
                    )}
                    <DeletePaymentButton id={p.id} />
                  </div>
                </div>
              </div>
              {open_ && (
                <ChargeToolsToggle
                  pix={tools.pix}
                  amount={tools.pixAmount}
                  phone={waNumber(tools.client?.phone)}
                  message={tools.message}
                  note={
                    tools.early.eligible && tools.early.discount > 0
                      ? `com desconto até ${formatDate(tools.early.deadline)}`
                      : undefined
                  }
                />
              )}
            </div>
          );
        })}
      </Card>

      {/* Contas a pagar / despesas */}
      <h2 id="contas-a-pagar" className="mb-3 scroll-mt-6 font-semibold">Contas a pagar</h2>
      <Card className="mb-6 p-6">
        <p className="mb-4 text-sm text-ink-soft">
          Despesas da Garcia Digital: {formatBRL(expenses.previstasMes)} previstas no mês ·{" "}
          {formatBRL(expenses.aPagarMes)} ainda a pagar · {formatBRL(expenses.pagasMes)} pagas no mês ·{" "}
          {expenses.vencidasCount} vencida(s) somando {formatBRL(expenses.vencidas)} ·{" "}
          {expenses.venceHojeCount} vence(m) hoje ({formatBRL(expenses.venceHoje)}) e{" "}
          {expenses.proximos7Count} nos próximos 7 dias ({formatBRL(expenses.proximos7)}).
          {expenses.byCategory.length > 0 && (
            <> Por categoria no mês: {expenses.byCategory.map((c) => `${expenseCategoryLabel(c.category)} ${formatBRL(c.total)}`).join(" · ")}.</>
          )}
        </p>
        {expensesMissing ? (
          <p role="alert" className="rounded-md bg-warn-tint p-3 text-sm text-warn">
            As contas a pagar ainda não estão ativas: aplique a migration 0024
            (contas a pagar) no Supabase e recarregue esta tela.
          </p>
        ) : (
          <>
            <form className="mb-4 flex flex-wrap items-end gap-2">
              <input type="hidden" name="mes" value={ym} />
              <label className="flex flex-col gap-1 text-xs text-ink-soft">Buscar
                <Input name="busca" defaultValue={sp.busca ?? ""} placeholder="Descrição ou fornecedor" />
              </label>
              <label className="flex flex-col gap-1 text-xs text-ink-soft">Situação
                <Select name="despesa_status" defaultValue={expenseStatusFilter}>
                  <option value="">Todas</option>
                  <option value="pending">A vencer</option>
                  <option value="overdue">Vencidas</option>
                  <option value="paid">Pagas</option>
                  <option value="cancelled">Canceladas</option>
                </Select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-ink-soft">Categoria
                <Select name="categoria" defaultValue={categoryFilter}>
                  <option value="">Todas</option>
                  {EXPENSE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </Select>
              </label>
              <Button type="submit" variant="outline">Filtrar despesas</Button>
            </form>

            <details className="mb-4 rounded-md border border-line p-4">
              <summary className="cursor-pointer text-sm font-medium">Nova despesa</summary>
              <div className="mt-4"><ExpenseForm /></div>
            </details>

            <div className="divide-y divide-line">
              {visibleExpenses.length === 0 && (
                <p className="py-4 text-sm text-ink-soft">Nenhuma despesa neste período.</p>
              )}
              {visibleExpenses.map((e) => {
                const st = expenseStatus(e.status, e.due_date, today);
                const openExpense = e.status === "pending";
                return (
                  <div key={e.id} className="py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                          {e.description}
                          <Badge tone={st.tone}>{st.label}</Badge>
                          {e.recurring && <Badge tone="accent">Mensal</Badge>}
                        </p>
                        <p className="text-sm text-ink-soft">
                          {expenseCategoryLabel(e.category)}
                          {e.supplier ? ` · ${e.supplier}` : ""} · vence {formatDate(e.due_date)}
                          {e.paid_at ? ` · paga em ${formatDate(e.paid_at)}` : ""}
                          {expenseMethodLabel(e.payment_method) ? ` · ${expenseMethodLabel(e.payment_method)}` : ""}
                          {e.notes ? ` · ${e.notes}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm font-medium">{formatBRL(Number(e.amount))}</span>
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          {e.status === "paid" && (
                            <form action={reopenExpense.bind(null, e.id)}>
                              <button className="text-ink-soft hover:underline">Reabrir</button>
                            </form>
                          )}
                          {openExpense && (
                            <form action={cancelExpense.bind(null, e.id)}>
                              <button className="text-ink-soft hover:underline">Cancelar</button>
                            </form>
                          )}
                          <DeleteExpenseButton id={e.id} />
                        </div>
                      </div>
                    </div>
                    {openExpense && (
                      <form action={markExpensePaid.bind(null, e.id)} className="mt-3 flex flex-wrap items-end gap-2">
                        <label className="flex flex-col gap-1 text-xs text-ink-soft">Data do pagamento
                          <Input type="date" name="paid_at" defaultValue={today} />
                        </label>
                        <label className="flex flex-col gap-1 text-xs text-ink-soft">Forma
                          <Select name="payment_method" defaultValue="pix">
                            {EXPENSE_PAYMENT_METHODS.map((m) => (
                              <option key={m.value} value={m.value}>{m.label}</option>
                            ))}
                          </Select>
                        </label>
                        <Button type="submit" variant="outline">
                          Marcar como paga{e.recurring ? " e gerar a do mês que vem" : ""}
                        </Button>
                      </form>
                    )}
                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs text-ink-soft hover:underline">Editar despesa</summary>
                      <div className="mt-3">
                        <ExpenseForm expense={{ ...e, amount: Number(e.amount) }} />
                      </div>
                    </details>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {/* Configuração do Pix e do desconto antecipado (56, 63) */}
      <Card id="configuracao-pix" className="scroll-mt-6 p-6">
        <h2 className="mb-1 font-semibold">Configuração do Pix e do desconto antecipado</h2>
        <p className="mb-4 text-sm text-ink-soft">
          Somente administradores. A chave cadastrada aqui é a mesma que aparece nos
          orçamentos e contratos; o Pix copia e cola e o QR são gerados aqui dentro,
          sem enviar a chave para nenhum serviço externo.
          {earlyConfig.percent > 0
            ? ` Desconto atual: ${earlyConfig.percent}% pagando ${earlyConfig.daysBefore} dia(s) antes do vencimento.`
            : " O desconto por pagamento antecipado está desligado (0%)."}
        </p>
        <FinanceSettingsForm settings={settings} />
      </Card>
    </div>
  );
}
