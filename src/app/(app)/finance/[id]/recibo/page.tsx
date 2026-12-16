import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { PrintButton } from "@/components/print-button";
import { CopyTextButton } from "@/components/copy-text-button";
import { WhatsAppChargeLink } from "@/modules/finance/components";
import { waNumber } from "@/lib/contacts";
import { cents, receiptNumberFor, receiptText } from "@/lib/finance";
import { formatBRL, formatDate } from "@/lib/utils";

/** Recibo da cobrança baixada (item 60) — somente administrador. */
export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: payment }, { data: company }] = await Promise.all([
    supabase.from("payments")
      .select("id, description, amount, due_date, paid_at, status, clients(id, name, phone)")
      .eq("id", id).single(),
    supabase.from("company_settings").select("*").eq("id", true).single(),
  ]);
  if (!payment) notFound();

  const client = payment.clients as unknown as { id: string; name: string; phone: string | null } | null;

  // Desconto concedido e número gravados na baixa (migration 0014), se existirem.
  let discount = 0;
  let storedNumber: string | null = null;
  const { data: extras } = await supabase.from("payments")
    .select("discount_amount, receipt_number").eq("id", id).single();
  if (extras) {
    discount = Number(extras.discount_amount ?? 0);
    storedNumber = extras.receipt_number ?? null;
  }

  if (payment.status !== "paid" || !payment.paid_at) {
    return (
      <div className="max-w-3xl">
        <h1 className="mb-2 text-2xl font-semibold">Recibo</h1>
        <p className="mb-4 text-sm text-ink-soft">
          Esta cobrança ainda não foi baixada como paga, então não há recibo.
          Ao marcar como pago no Financeiro, o recibo é gerado aqui.
        </p>
        <Link href="/finance" className={linkButtonClass("outline")}>Voltar ao Financeiro</Link>
      </div>
    );
  }

  const amount = Number(payment.amount);
  const net = cents(amount - discount);
  const number = storedNumber ?? receiptNumberFor(payment.id, payment.paid_at);
  const companyName = company?.trade_name ?? "Garcia Digital";
  const text = receiptText({
    number,
    companyName,
    clientName: client?.name ?? "cliente",
    description: payment.description,
    amount,
    discount,
    paidAt: payment.paid_at,
    dueDate: payment.due_date,
  });

  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-semibold">Recibo {number}</h1>
          <p className="text-sm text-ink-soft">Gerado ao baixar o pagamento. Imprima, salve em PDF ou envie no WhatsApp.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PrintButton label="Imprimir / salvar em PDF" />
          <CopyTextButton text={text} label="Copiar recibo" />
          <WhatsAppChargeLink phone={waNumber(client?.phone)} message={text} label="Enviar recibo no WhatsApp" />
          <Link href="/finance" className={linkButtonClass("outline")}>Voltar</Link>
        </div>
      </div>

      <Card className="p-8 print:border-0 print:shadow-none">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
          <div>
            <p className="text-lg font-semibold">{companyName}</p>
            {company?.legal_name && <p className="text-sm text-ink-soft">{company.legal_name}</p>}
            {company?.cnpj && <p className="text-sm text-ink-soft">CNPJ {company.cnpj}</p>}
          </div>
          <div className="text-right">
            <p className="font-semibold">RECIBO</p>
            <p className="text-sm text-ink-soft">{number}</p>
            <p className="text-sm text-ink-soft">{formatDate(payment.paid_at)}</p>
          </div>
        </div>

        <p className="text-sm leading-relaxed">
          Recebemos de <strong>{client?.name ?? "cliente"}</strong> o valor de{" "}
          <strong>{formatBRL(net)}</strong>
          {payment.description ? <> referente a {payment.description}</> : null},
          com vencimento em {formatDate(payment.due_date)}, pago em {formatDate(payment.paid_at)}.
        </p>

        <dl className="ml-auto mt-6 w-72 space-y-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Valor da cobrança</dt><dd>{formatBRL(amount)}</dd>
          </div>
          {discount > 0 && (
            <div className="flex justify-between">
              <dt className="text-ink-soft">Desconto por antecipação</dt><dd>− {formatBRL(discount)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-line pt-1 font-semibold">
            <dt>Valor recebido</dt><dd>{formatBRL(net)}</dd>
          </div>
        </dl>

        <p className="mt-8 text-sm text-ink-soft">Obrigado pela parceria!</p>
        <p className="mt-10 border-t border-line pt-2 text-sm">{companyName}</p>
      </Card>
    </div>
  );
}
