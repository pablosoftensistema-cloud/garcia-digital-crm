import { quoteTotals } from "@/lib/quotes";
import { methodLabel } from "@/lib/form";
import { formatBRL, formatDate, formatDocument, todayISO } from "@/lib/utils";
import { quoteExpiry } from "@/lib/crm-forte";

export type QuoteDoc = {
  number: string; title: string; notes: string | null; valid_until: string | null; discount: number;
  payment_method: string | null; installments: number | null; created_at: string; status?: string;
  party_name: string; party_contact: string | null; party_document: string | null;
  party_email: string | null; party_phone: string | null;
  items: { description: string; quantity: number; unit_price: number; recurring: boolean }[];
  company: {
    trade_name: string | null; legal_name: string | null; cnpj: string | null; address: string | null;
    city: string | null; state: string | null; email: string | null; phone: string | null; pix_key: string | null;
  } | null;
};

export function QuoteDocument({ q }: { q: QuoteDoc }) {
  const co = q.company;
  const t = quoteTotals(q.items, Number(q.discount));
  return (
    <article className="rounded-lg border border-line bg-white text-sm print:rounded-none print:border-0">
      <header className="print-exact flex items-center justify-between gap-4 rounded-t-lg bg-black px-8 py-5 text-white print:rounded-none">
        <img src="/logo-dark.png" alt="Garcia Digital" className="h-20 w-auto" />
        <div className="text-right">
          <p className="text-lg font-semibold">ORÇAMENTO</p>
          <p className="text-white/70">{q.number}</p>
          <p className="text-white/70">Emitido em {formatDate(q.created_at)}</p>
          {q.valid_until && <p className="text-white/70">Válido até {formatDate(q.valid_until)}</p>}
        </div>
      </header>

      {quoteExpiry(q.valid_until, q.status ?? "sent", todayISO()).state === "expired" && (
        <p className="border-b border-line bg-warn-tint px-8 py-3 text-sm text-warn">
          Este orçamento venceu em {formatDate(q.valid_until)}. Fale com a Garcia Digital para renovar as condições.
        </p>
      )}
      <div className="space-y-6 p-8">
        <section className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-mute">Prestador</p>
            <p className="font-medium">{co?.legal_name || co?.trade_name || "Garcia Digital"}</p>
            {co?.cnpj && <p>CNPJ {co.cnpj}</p>}
            {co?.address && <p>{co.address}{co.city ? `, ${co.city}` : ""}{co.state ? `/${co.state}` : ""}</p>}
            {(co?.email || co?.phone) && <p>{[co?.email, co?.phone].filter(Boolean).join(" · ")}</p>}
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-mute">Cliente</p>
            <p className="font-medium">{q.party_name}</p>
            {q.party_document && <p>{formatDocument(q.party_document)}</p>}
            {q.party_contact && <p>A/C {q.party_contact}</p>}
            {(q.party_email || q.party_phone) && <p>{[q.party_email, q.party_phone].filter(Boolean).join(" · ")}</p>}
          </div>
        </section>

        <section>
          <h1 className="mb-3 text-base font-semibold">{q.title}</h1>
          <table className="w-full">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-mute">
                <th className="pb-2 font-medium">Descrição</th><th className="pb-2 text-right font-medium">Qtd</th>
                <th className="pb-2 text-right font-medium">Valor</th><th className="pb-2 text-right font-medium">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {q.items.map((i, k) => (
                <tr key={k} className="border-b border-line">
                  <td className="py-2 pr-2">{i.description}{i.recurring ? " (mensal)" : ""}</td>
                  <td className="py-2 text-right">{Number(i.quantity)}</td>
                  <td className="py-2 text-right">{formatBRL(Number(i.unit_price))}</td>
                  <td className="py-2 text-right">{formatBRL(Number(i.quantity) * Number(i.unit_price))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="ml-auto mt-4 w-64 space-y-1">
            {t.discount > 0 && <div className="flex justify-between"><dt>Itens avulsos</dt><dd>{formatBRL(t.oneTime)}</dd></div>}
            {t.discount > 0 && <div className="flex justify-between"><dt>Desconto</dt><dd>− {formatBRL(t.discount)}</dd></div>}
            {t.oneTime > 0 && <div className="flex justify-between text-base font-semibold"><dt>Total avulso</dt><dd>{formatBRL(t.net)}</dd></div>}
            {t.monthly > 0 && <div className="flex justify-between text-base font-semibold"><dt>Mensalidade</dt><dd>{formatBRL(t.monthly)}/mês</dd></div>}
          </dl>
        </section>

        {q.notes && (
          <section>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-mute">Observações e condições</p>
            <p className="whitespace-pre-wrap">{q.notes}</p>
          </section>
        )}

        <section>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-mute">Formas de pagamento</p>
          <p>
            {q.payment_method
              ? `${methodLabel(q.payment_method)}${(q.installments ?? 1) > 1 ? ` em ${q.installments}x` : ""}.`
              : "Pix, cartão ou dinheiro, conforme combinado."}
            {co?.pix_key ? ` Chave Pix: ${co.pix_key}.` : ""}
          </p>
        </section>
      </div>

      <footer className="border-t border-line px-8 py-4 text-center text-xs text-ink-mute">
        {co?.trade_name || "Garcia Digital"} · Gestão, relacionamento e tecnologia em um só lugar.
      </footer>
    </article>
  );
}
