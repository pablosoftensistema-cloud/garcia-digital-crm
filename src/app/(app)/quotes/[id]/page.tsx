import Link from "next/link";
import { notFound } from "next/navigation";
import { Copy, FileText, MessageCircle, Pencil, Send } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button, linkButtonClass } from "@/components/ui/button";
import { ApproveForm } from "@/modules/quotes/approve-form";
import { InstallmentTable } from "@/modules/finance/components";
import { DeleteQuoteButton } from "@/modules/quotes/delete-quote-button";
import { createContractFromQuote, duplicateQuote, extendQuoteValidity, markSent, rejectQuote, reopenQuote } from "@/modules/quotes/actions";
import { quoteStatus, quoteTotals } from "@/lib/quotes";
import { waNumber } from "@/lib/contacts";
import { methodLabel } from "@/lib/form";
import { getOrigin, isLocalOrigin } from "@/lib/origin";
import { formatBRL, formatDate, todayISO } from "@/lib/utils";
import { quoteExpiry } from "@/lib/crm-forte";

export default async function QuotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const profile = await requireStaff();
  const isAdmin = profile.role === "admin";
  const { id } = await params;
  const { erro } = await searchParams;
  const supabase = await createClient();

  const [{ data: q }, { data: lines }, { data: contract }] = await Promise.all([
    supabase.from("quotes").select("*, clients(id, name, phone), leads(id, name, company, phone)").eq("id", id).single(),
    supabase.from("quote_items").select("*").eq("quote_id", id).order("position"),
    supabase.from("contracts").select("id").eq("quote_id", id).maybeSingle(),
  ]);
  if (!q) notFound();

  const client = q.clients as unknown as { id: string; name: string; phone: string | null } | null;
  const lead = q.leads as unknown as { id: string; name: string; company: string | null; phone: string | null } | null;
  const partyName = client?.name ?? lead?.company ?? lead?.name ?? "—";
  const phone = client?.phone ?? lead?.phone ?? null;
  const st = quoteStatus(q.status);
  const items = (lines ?? []).map((l) => ({ ...l, quantity: Number(l.quantity), unit_price: Number(l.unit_price) }));
  const t = quoteTotals(items, Number(q.discount));
  const approved = q.status === "approved";
  const expiry = quoteExpiry(q.valid_until, q.status, todayISO());

  const origin = await getOrigin();
  const link = `${origin}/o/${q.share_token}`;
  const first = (lead?.name ?? client?.name ?? "").split(" ")[0];
  const message =
    `Olá, ${first}! Segue o orçamento ${q.number} da Garcia Digital: ${q.title}.\n` +
    `Total: ${formatBRL(t.net)}${t.monthly > 0 ? ` + ${formatBRL(t.monthly)}/mês` : ""}.` +
    `${q.valid_until ? ` Válido até ${formatDate(q.valid_until)}.` : ""}\nVeja o orçamento completo e baixe o PDF aqui: ${link}`;
  const wa = waNumber(phone);

  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-ink-soft">{q.number} · criado em {formatDate(q.created_at)}</p>
          <h1 className="text-2xl font-semibold">{q.title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
            {client ? <Link href={`/clients/${client.id}`} className="hover:underline">{partyName}</Link>
              : lead ? <Link href={`/leads/${lead.id}`} className="hover:underline">{partyName} (lead)</Link> : partyName}
            {q.valid_until && <>· válido até {formatDate(q.valid_until)}</>}
            <Badge tone={st.tone}>{st.label}</Badge>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/quotes/${id}/document`} className={linkButtonClass("outline")}><FileText size={15} /> PDF / imprimir</Link>
          <form action={duplicateQuote.bind(null, id)}>
            <Button type="submit" variant="outline"><Copy size={15} /> Duplicar</Button>
          </form>
          {wa && (
            <a href={`https://wa.me/${wa}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener" className={linkButtonClass("outline")}>
              <MessageCircle size={15} /> Enviar com link do PDF
            </a>
          )}
          {!approved && <Link href={`/quotes/${id}/edit`} className={linkButtonClass("outline")}><Pencil size={15} /> Editar</Link>}
          {(isAdmin || !approved) && <DeleteQuoteButton id={id} />}
        </div>
      </div>

      {erro === "duplicar" && (
        <p role="alert" className="mb-4 rounded-md bg-danger-tint p-3 text-sm text-danger">
          Não foi possível duplicar o orçamento. Tente novamente.
        </p>
      )}
      {(expiry.state === "expired" || expiry.state === "soon") && (
        <div className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md p-3 text-sm ${expiry.state === "expired" ? "bg-danger-tint text-danger" : "bg-warn-tint text-warn"}`}>
          <p>
            <strong>{expiry.label}.</strong>{" "}
            {expiry.state === "expired"
              ? "Este orçamento perdeu a validade; prorrogue antes de cobrar uma resposta do cliente."
              : "A validade está acabando; vale um retorno gentil ao cliente."}
          </p>
          <form action={extendQuoteValidity.bind(null, id)}>
            <Button type="submit" variant="outline">Prorrogar validade (+15 dias)</Button>
          </form>
        </div>
      )}
      {!q.valid_until && !approved && (
        <p className="mb-4 rounded-md bg-warn-tint p-3 text-sm text-warn">
          Este orçamento está sem data de validade. Edite e defina uma validade para o sistema avisar quando estiver vencendo.
        </p>
      )}
      {isLocalOrigin(origin) && (
        <p className="mb-4 rounded-md bg-warn-tint p-3 text-sm text-warn">
          O link do PDF enviado ao cliente só abre depois que o CRM estiver publicado na Vercel. Em testes no seu computador, ele não funciona para outras pessoas.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="mb-3 font-semibold">Itens</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-ink-mute">
                  <tr><th className="pb-2 font-medium">Descrição</th><th className="pb-2 text-right font-medium">Qtd</th><th className="pb-2 text-right font-medium">Valor</th><th className="pb-2 text-right font-medium">Subtotal</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2">{i.description}{i.recurring && <span className="ml-2"><Badge tone="accent">Mensal</Badge></span>}</td>
                      <td className="py-2 text-right">{i.quantity}</td>
                      <td className="py-2 text-right">{formatBRL(i.unit_price)}</td>
                      <td className="py-2 text-right">{formatBRL(i.quantity * i.unit_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="ml-auto mt-4 w-64 space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-ink-soft">Itens avulsos</dt><dd>{formatBRL(t.oneTime)}</dd></div>
              {t.discount > 0 && <div className="flex justify-between"><dt className="text-ink-soft">Desconto</dt><dd>− {formatBRL(t.discount)}</dd></div>}
              <div className="flex justify-between font-semibold"><dt>Total avulso</dt><dd>{formatBRL(t.net)}</dd></div>
              {t.monthly > 0 && <div className="flex justify-between font-semibold"><dt>Mensalidade</dt><dd>{formatBRL(t.monthly)}/mês</dd></div>}
            </dl>
            {q.notes && <p className="mt-4 whitespace-pre-wrap border-t border-line pt-4 text-sm text-ink-soft">{q.notes}</p>}
          </Card>
          <InstallmentTable total={t.net} />
        </div>

        <div className="space-y-6">
          {!approved && q.status !== "rejected" && (
            <Card className="p-6">
              <h2 className="mb-2 font-semibold">Envio</h2>
              <p className="mb-3 text-sm text-ink-soft">
                {q.status === "sent" ? `Marcado como enviado em ${formatDate(q.sent_at)}.` : "Baixe o PDF, envie ao cliente e marque como enviado."}
              </p>
              {q.status !== "sent" && (
                <form action={markSent.bind(null, id)}><Button type="submit" variant="outline"><Send size={15} /> Marcar como enviado</Button></form>
              )}
            </Card>
          )}

          {approved ? (
            <Card className="border-accent/40 p-6">
              <h2 className="mb-2 font-semibold">Orçamento aprovado</h2>
              <p className="text-sm text-ink-soft">
                Pagamento: <strong>{methodLabel(q.payment_method)}</strong>{q.installments > 1 ? ` em ${q.installments}x` : ""}<br />
                Aprovado em {formatDate(q.approved_at)}
              </p>
              {isAdmin && (
                <div className="mt-4 space-y-2">
                  {contract ? (
                    <Link href={`/contracts/${contract.id}/document`} className={linkButtonClass()}>Abrir contrato</Link>
                  ) : (
                    <form action={createContractFromQuote.bind(null, id)}><Button type="submit">Gerar contrato</Button></form>
                  )}
                </div>
              )}
            </Card>
          ) : isAdmin ? (
            <Card className="p-6">
              <h2 className="mb-3 font-semibold">Aprovação</h2>
              <ApproveForm quoteId={id} hasOneTime={t.net > 0} />
              {q.status === "rejected" ? (
                <form action={reopenQuote.bind(null, id)} className="mt-3"><button className="text-xs text-ink-soft hover:underline">Voltar para rascunho</button></form>
              ) : (
                <form action={rejectQuote.bind(null, id)} className="mt-3"><button className="text-xs text-danger hover:underline">Marcar como recusado</button></form>
              )}
            </Card>
          ) : (
            <Card className="p-6 text-sm text-ink-soft">A aprovação e o registro do pagamento são feitos por um administrador.</Card>
          )}
        </div>
      </div>
    </div>
  );
}
