"use client";

import { useMemo, useState } from "react";
import { Calculator, MessageCircle } from "lucide-react";
import { formatBRL } from "@/lib/utils";

export type CatalogItem = { name: string; price: number; recurring?: boolean; description?: string };

/**
 * Calculador de orçamento interativo (item 5): visitante marca os serviços
 * do catálogo público e vê o total estimado "a partir de". Não fecha preço
 * nem desconto: o valor final é confirmado na proposta da Garcia Digital.
 */
export function BudgetCalculator({ products }: { products: CatalogItem[] }) {
  const items = useMemo(
    () => products.filter((p) => p.price > 0).sort((a, b) => a.price - b.price),
    [products],
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  if (items.length === 0) return null;

  const chosen = items.filter((p) => selected.has(p.name));
  const oneOff = chosen.filter((p) => !p.recurring).reduce((s, p) => s + p.price, 0);
  const monthly = chosen.filter((p) => p.recurring).reduce((s, p) => s + p.price, 0);

  function toggle(name: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  function askFabrisia() {
    const list = chosen.map((p) => `${p.name} (a partir de ${formatBRL(p.price)}${p.recurring ? "/mês" : ""})`).join("; ");
    const total = `Total estimado a partir de ${formatBRL(oneOff)}${monthly ? ` + ${formatBRL(monthly)}/mês` : ""}.`;
    window.dispatchEvent(
      new CustomEvent("fabrisia:ask", {
        detail: `Usei o calculador de orçamento e escolhi: ${list}. ${total} Pode me ajudar a montar o prompt do meu projeto com esses itens?`,
      }),
    );
  }

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-line bg-white p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="grid size-10 place-items-center rounded-md bg-accent-tint text-accent-dark">
          <Calculator size={20} />
        </span>
        <div>
          <h3 className="font-semibold">Calculador de orçamento</h3>
          <p className="text-xs text-ink-soft">Marque o que você precisa e veja a estimativa na hora.</p>
        </div>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((p) => (
          <li key={p.name}>
            <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${selected.has(p.name) ? "border-accent bg-accent-tint" : "border-line hover:bg-paper"}`}>
              <input
                type="checkbox"
                checked={selected.has(p.name)}
                onChange={() => toggle(p.name)}
                className="mt-0.5 size-4 accent-emerald-600"
              />
              <span className="flex-1">
                <span className="font-medium">{p.name}</span>
                <span className="block text-xs text-ink-soft">
                  a partir de {formatBRL(p.price)}{p.recurring ? "/mês" : ""}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="text-sm">
          {chosen.length === 0 ? (
            <span className="text-ink-soft">Selecione ao menos um serviço.</span>
          ) : (
            <>
              Estimativa: <strong>a partir de {formatBRL(oneOff)}</strong>
              {monthly > 0 && <> + <strong>{formatBRL(monthly)}/mês</strong></>}
              <span className="block text-xs text-ink-mute">Valor final confirmado na proposta, conforme o escopo.</span>
            </>
          )}
        </p>
        <button
          type="button"
          disabled={chosen.length === 0}
          onClick={askFabrisia}
          className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          <MessageCircle size={16} /> Enviar para a Fabrisia
        </button>
      </div>
    </div>
  );
}
