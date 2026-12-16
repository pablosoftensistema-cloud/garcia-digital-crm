import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print-button";
import { quoteTotals } from "@/lib/quotes";
import { formatBRL, formatDate } from "@/lib/utils";

// 54 · Proposta em PDF de 1 página a partir do prompt aceito pelo cliente.
// Impressão/PDF do navegador, desenhada para caber numa folha A4.

const PROMPT_MARKER =
  "PROMPT DO PROJETO ACEITO PELO CLIENTE — iniciar o projeto exatamente com este prompt:";

export default async function PropostaPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const supabase = await createClient();

  const { data: lead } = await supabase.from("leads").select("*").eq("id", id).single();
  if (!lead) notFound();

  const [{ data: company }, { data: quotes }] = await Promise.all([
    supabase.from("company_settings").select("trade_name, legal_name, cnpj, email, phone, city, state").eq("id", true).single(),
    supabase.from("quotes").select("id, number, title, status, valid_until, discount, created_at")
      .eq("lead_id", id).order("created_at", { ascending: false }).limit(1),
  ]);
  const quote = quotes?.[0] ?? null;
  const { data: lines } = quote
    ? await supabase.from("quote_items").select("description, quantity, unit_price, recurring").eq("quote_id", quote.id).order("position")
    : { data: [] };
  const items = (lines ?? []).map((l) => ({
    description: l.description, quantity: Number(l.quantity),
    unit_price: Number(l.unit_price), recurring: l.recurring,
  }));
  const totals = quoteTotals(items, Number(quote?.discount ?? 0));

  const prompt: string = lead.notes?.includes(PROMPT_MARKER)
    ? lead.notes.split(PROMPT_MARKER)[1]?.trim() ?? ""
    : "";
  // Resumo do prompt para caber em 1 página: linhas "Chave: valor" viram lista;
  // o texto completo continua guardado no cadastro do lead.
  const promptLines = prompt.split("\n").map((l) => l.trim()).filter(Boolean);
  const facts = promptLines
    .filter((l) => /^[^:]{2,40}:/.test(l))
    .slice(0, 8)
    .map((l) => {
      const [k, ...rest] = l.split(":");
      return { k: k.trim(), v: rest.join(":").trim() };
    })
    .filter((f) => f.v);
  const summary = promptLines.filter((l) => !/^[^:]{2,40}:/.test(l)).join(" ").slice(0, 700);

  const party = lead.company ?? lead.name;
  const today = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/leads/${id}`} className="text-sm text-ink-soft hover:underline">← Voltar ao lead</Link>
        <PrintButton label="Salvar proposta em PDF (1 página)" />
      </div>
      {!prompt && (
        <p className="mb-4 rounded-md bg-warn-tint p-3 text-sm text-warn print:hidden">
          Este lead ainda não tem prompt de projeto aceito pela Fabrisia; a proposta sai com os dados do cadastro
          {quote ? " e do orçamento mais recente" : ""}. Gere um orçamento para incluir valores.
        </p>
      )}

      <article className="flex min-h-[260mm] flex-col rounded-lg border border-line bg-white text-[13px] leading-snug print:min-h-0 print:rounded-none print:border-0">
        <header className="print-exact flex items-center justify-between gap-4 rounded-t-lg bg-black px-8 py-4 text-white print:rounded-none">
          <img src="/logo-dark.png" alt="Garcia Digital" className="h-14 w-auto" />
          <div className="text-right">
            <p className="text-base font-semibold">PROPOSTA</p>
            <p className="text-white/70">{quote ? quote.number : `Emitida em ${today}`}</p>
            {quote?.valid_until && <p className="text-white/70">Válida até {formatDate(quote.valid_until)}</p>}
          </div>
        </header>

        <div className="flex flex-1 flex-col gap-4 px-8 py-5">
          <section className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Preparada para</p>
              <p className="text-base font-semibold">{party}</p>
              {lead.company && <p>A/C {lead.name}</p>}
              {lead.business_segment && <p className="text-ink-soft">{lead.business_segment}</p>}
              {(lead.email || lead.phone) && <p className="text-ink-soft">{[lead.email, lead.phone].filter(Boolean).join(" · ")}</p>}
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Por</p>
              <p className="font-semibold">{company?.legal_name || company?.trade_name || "Garcia Digital"}</p>
              {company?.cnpj && <p className="text-ink-soft">CNPJ {company.cnpj}</p>}
              {(company?.email || company?.phone) && (
                <p className="text-ink-soft">{[company?.email, company?.phone].filter(Boolean).join(" · ")}</p>
              )}
            </div>
          </section>

          <section>
            <h1 className="mb-1 text-lg font-semibold">{quote?.title ?? `Projeto para ${party}`}</h1>
            <p className="text-ink-soft">
              {prompt
                ? "Proposta montada a partir do projeto que você descreveu e aceitou com a Fabrisia, nossa assistente virtual."
                : "Proposta preparada pela Garcia Digital a partir da nossa conversa."}
            </p>
          </section>

          {(facts.length > 0 || summary) && (
            <section>
              <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-mute">O que será feito</h2>
              {facts.length > 0 && (
                <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5">
                  {facts.map((f) => (
                    <div key={f.k} className="flex gap-2">
                      <dt className="shrink-0 font-medium">{f.k}:</dt>
                      <dd className="text-ink-soft">{f.v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {summary && <p className="mt-2 line-clamp-4 text-ink-soft">{summary}</p>}
            </section>
          )}

          {items.length > 0 ? (
            <section>
              <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Investimento</h2>
              <table className="w-full">
                <tbody>
                  {items.slice(0, 8).map((i, k) => (
                    <tr key={k} className="border-b border-line">
                      <td className="py-1.5 pr-2">{i.description}{i.recurring ? " (mensal)" : ""}</td>
                      <td className="py-1.5 text-right">{formatBRL(i.quantity * i.unit_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {items.length > 8 && <p className="mt-1 text-xs text-ink-mute">+ {items.length - 8} itens no orçamento completo {quote?.number}.</p>}
              <dl className="ml-auto mt-2 w-64 space-y-1">
                {totals.discount > 0 && (
                  <div className="flex justify-between"><dt>Desconto</dt><dd>− {formatBRL(totals.discount)}</dd></div>
                )}
                {totals.oneTime > 0 && (
                  <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd>{formatBRL(totals.net)}</dd></div>
                )}
                {totals.monthly > 0 && (
                  <div className="flex justify-between text-base font-semibold"><dt>Mensalidade</dt><dd>{formatBRL(totals.monthly)}/mês</dd></div>
                )}
              </dl>
            </section>
          ) : (
            <section className="rounded-md bg-paper p-3">
              <p>
                Valores e condições vão no orçamento detalhado que acompanha esta proposta.
                {lead.estimated_value != null && (
                  <> Investimento estimado conversado: <strong>{formatBRL(Number(lead.estimated_value))}</strong>.</>
                )}
              </p>
            </section>
          )}

          <section className="mt-auto grid grid-cols-3 gap-4 border-t border-line pt-3 text-center">
            {[
              ["1", "Você aprova a proposta"],
              ["2", "Assinamos o contrato"],
              ["3", "Começamos o projeto"],
            ].map(([n, label]) => (
              <div key={n}>
                <p className="mx-auto mb-1 grid size-6 place-items-center rounded-full bg-accent text-xs font-bold text-white">{n}</p>
                <p className="text-xs font-medium">{label}</p>
              </div>
            ))}
          </section>
        </div>

        <footer className="border-t border-line px-8 py-3 text-center text-xs text-ink-mute">
          {company?.trade_name || "Garcia Digital"} · Gestão, relacionamento e tecnologia em um só lugar.
          {quote?.valid_until ? ` Proposta válida até ${formatDate(quote.valid_until)}.` : ""}
        </footer>
      </article>
      <p className="mt-3 text-center text-xs text-ink-mute print:hidden">
        Para salvar em PDF, toque no botão acima e escolha “Salvar como PDF”. A folha foi desenhada para caber em 1 página A4.
      </p>
    </div>
  );
}
