"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { saveQuote } from "./actions";
import { parseMoney } from "@/lib/form";
import { quoteTotals } from "@/lib/quotes";
import { formatBRL, todayISO } from "@/lib/utils";
import { addDaysISO } from "@/lib/crm-forte";
import { InstallmentSimulator } from "@/modules/finance/components";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

type Product = { id: string; name: string; price: number; recurring: boolean };
type Item = { product_id: string | null; description: string; quantity: string; unit_price: string; recurring: boolean };
type Initial = {
  id: string; title: string; notes: string | null; valid_until: string | null; discount: number; party: string; items: Item[];
};

const money = (n: number) => String(n).replace(".", ",");

export function QuoteForm({
  parties, products, initial, defaultParty, defaultTitle, defaultNotes, defaultItems,
}: {
  parties: { clients: { id: string; name: string }[]; leads: { id: string; name: string; company: string | null }[] };
  products: Product[]; initial?: Initial; defaultParty?: string;
  defaultTitle?: string; defaultNotes?: string; defaultItems?: Item[];
}) {
  const [state, action, pending] = useActionState(saveQuote.bind(null, initial?.id ?? null), undefined);
  const [items, setItems] = useState<Item[]>(initial?.items ?? defaultItems ?? []);
  const [discount, setDiscount] = useState(initial?.discount ? money(initial.discount) : "");
  const [pick, setPick] = useState("");

  const set = (i: number, patch: Partial<Item>) => setItems((xs) => xs.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const addProduct = () => {
    const p = products.find((x) => x.id === pick);
    if (!p) return;
    setItems((xs) => [...xs, { product_id: p.id, description: p.name, quantity: "1", unit_price: money(p.price), recurring: p.recurring }]);
    setPick("");
  };

  const totals = useMemo(() => quoteTotals(
    items.map((i) => ({
      description: i.description, recurring: i.recurring,
      quantity: parseMoney(i.quantity) || 0, unit_price: parseMoney(i.unit_price) || 0,
    })),
    parseMoney(discount) || 0,
  ), [items, discount]);

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="items" value={JSON.stringify(items)} />

      <Card className="grid gap-4 p-6 md:grid-cols-2">
        <Field label="Para quem" className="md:col-span-2">
          <Select name="party" required defaultValue={initial?.party ?? defaultParty ?? ""}>
            <option value="" disabled>Escolha o cliente ou lead</option>
            <optgroup label="Clientes">{parties.clients.map((c) => <option key={c.id} value={`c:${c.id}`}>{c.name}</option>)}</optgroup>
            <optgroup label="Leads">{parties.leads.map((l) => <option key={l.id} value={`l:${l.id}`}>{l.company ?? l.name}{l.company ? ` (${l.name})` : ""}</option>)}</optgroup>
          </Select>
        </Field>
        <Field label="Título do orçamento" className="md:col-span-2">
          <Input name="title" required defaultValue={initial?.title ?? defaultTitle} placeholder="Ex.: Site institucional + identidade visual" />
        </Field>
        <Field label="Válido até" hint="Padrão: 15 dias. O sistema avisa quando estiver vencendo."><Input name="valid_until" type="date" defaultValue={initial?.valid_until ?? addDaysISO(todayISO(), 15)} /></Field>
      </Card>

      <Card className="p-6">
        <h2 className="mb-4 font-semibold">Itens</h2>
        <div className="mb-4 flex flex-wrap gap-2">
          <Select value={pick} onChange={(e) => setPick(e.target.value)} className="max-w-sm" aria-label="Produto do catálogo">
            <option value="">Escolha um produto do catálogo</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name} — {formatBRL(p.price)}{p.recurring ? "/mês" : ""}</option>)}
          </Select>
          <Button type="button" variant="outline" onClick={addProduct} disabled={!pick}><Plus size={15} /> Adicionar</Button>
          <Button type="button" variant="ghost" onClick={() => setItems((xs) => [...xs, { product_id: null, description: "", quantity: "1", unit_price: "", recurring: false }])}>
            Item personalizado
          </Button>
        </div>

        {items.length === 0 && <p className="text-sm text-ink-soft">Nenhum item ainda. Escolha um produto acima.</p>}
        <div className="space-y-3">
          {items.map((it, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-md border border-line p-3 md:grid-cols-[1fr_5rem_8rem_auto_auto] md:items-center">
              <Input value={it.description} onChange={(e) => set(i, { description: e.target.value })} placeholder="Descrição" aria-label="Descrição" className="col-span-2 md:col-span-1" />
              <Input value={it.quantity} onChange={(e) => set(i, { quantity: e.target.value })} inputMode="decimal" aria-label="Quantidade" placeholder="Qtd" />
              <Input value={it.unit_price} onChange={(e) => set(i, { unit_price: e.target.value })} inputMode="decimal" aria-label="Valor unitário (R$)" placeholder="0,00" />
              <label className="flex items-center gap-1.5 text-xs text-ink-soft">
                <input type="checkbox" checked={it.recurring} onChange={(e) => set(i, { recurring: e.target.checked })} className="size-4 accent-accent" /> Mensal
              </label>
              <button type="button" aria-label="Remover item" onClick={() => setItems((xs) => xs.filter((_, k) => k !== i))} className="text-ink-mute hover:text-danger"><Trash2 size={16} /></button>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-[1fr_260px]">
          <Field label="Observações e condições" >
            <Textarea name="notes" defaultValue={initial?.notes ?? defaultNotes ?? ""} placeholder="Prazo de entrega, o que está incluso, condições..." />
          </Field>
          <div className="space-y-3">
            <Field label="Desconto (R$)" hint="Vale para os itens avulsos."><Input name="discount" value={discount} onChange={(e) => setDiscount(e.target.value)} inputMode="decimal" /></Field>
            <dl className="space-y-1 rounded-md bg-paper p-3 text-sm">
              <div className="flex justify-between"><dt className="text-ink-soft">Itens avulsos</dt><dd>{formatBRL(totals.oneTime)}</dd></div>
              {totals.discount > 0 && <div className="flex justify-between"><dt className="text-ink-soft">Desconto</dt><dd>− {formatBRL(totals.discount)}</dd></div>}
              <div className="flex justify-between font-semibold"><dt>Total avulso</dt><dd>{formatBRL(totals.net)}</dd></div>
              {totals.monthly > 0 && <div className="flex justify-between font-semibold"><dt>Mensalidade</dt><dd>{formatBRL(totals.monthly)}/mês</dd></div>}
            </dl>
            <InstallmentSimulator total={totals.net} monthly={totals.monthly} />
          </div>
        </div>
      </Card>

      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar orçamento"}</Button>
        <Link href={initial ? `/quotes/${initial.id}` : "/quotes"} className={linkButtonClass("outline")}>Cancelar</Link>
      </div>
    </form>
  );
}
