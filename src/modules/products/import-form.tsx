"use client";

import { useActionState, useState } from "react";
import { importProducts } from "./actions";
import { parseCsv, parsePrice } from "@/lib/csv";
import { formatBRL } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Row = { name: string; price: number; sku: string | null; recurring: boolean };

export function ImportProductsForm() {
  const [rows, setRows] = useState<Row[]>([]);
  const [err, setErr] = useState("");
  const [state, action, pending] = useActionState(importProducts, undefined);

  async function onFile(file?: File) {
    setErr(""); setRows([]);
    if (!file) return;
    const table = parseCsv(await file.text());
    if (table.length < 2) { setErr("O arquivo está vazio."); return; }
    const head = table[0].map((h) => h.trim().toLowerCase());
    const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
    const iName = col("produto", "nome", "name", "descrição", "descricao");
    const iPrice = col("venda", "preço", "preco", "valor", "price");
    const iSku = col("sku", "código", "codigo");
    if (iName < 0 || iPrice < 0) { setErr("Não achei as colunas de nome (Produto) e de valor (Venda)."); return; }
    const out: Row[] = [];
    for (const r of table.slice(1)) {
      const name = (r[iName] ?? "").trim().replace(/:$/, "");
      const price = parsePrice(r[iPrice] ?? "");
      if (name && price !== null) out.push({ name, price, sku: iSku >= 0 ? (r[iSku] ?? "").trim() || null : null, recurring: false });
    }
    if (out.length === 0) setErr("Nenhum produto válido encontrado.");
    setRows(out);
  }

  const toggle = (i: number) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, recurring: !r.recurring } : r)));

  return (
    <div className="space-y-4">
      <Card className="p-6">
        <p className="mb-3 text-sm text-ink-soft">Envie uma planilha CSV com as colunas <strong>Produto</strong> e <strong>Venda</strong> (e, se tiver, <strong>SKU</strong>). Produtos que já existem com o mesmo nome são ignorados.</p>
        <input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])}
          className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-paper file:px-3 file:py-2 file:text-sm" />
        {err && <p role="alert" className="mt-3 text-sm text-danger">{err}</p>}
      </Card>

      {rows.length > 0 && (
        <Card className="p-6">
          <p className="mb-3 text-sm font-medium">{rows.length} produtos encontrados. Marque os que são cobrados todo mês:</p>
          <ul className="mb-4 max-h-96 divide-y divide-line overflow-y-auto">
            {rows.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate">{r.name}</span>
                <span className="flex shrink-0 items-center gap-4">
                  <span>{formatBRL(r.price)}</span>
                  <label className="flex items-center gap-1 text-xs text-ink-soft">
                    <input type="checkbox" checked={r.recurring} onChange={() => toggle(i)} className="size-4 accent-accent" /> Mensal
                  </label>
                </span>
              </li>
            ))}
          </ul>
          <form action={action}>
            <input type="hidden" name="rows" value={JSON.stringify(rows)} />
            {state?.error && <p role="alert" className="mb-2 text-sm text-danger">{state.error}</p>}
            {state?.ok && <p role="status" className="mb-2 text-sm text-accent-dark">{state.ok}</p>}
            <Button type="submit" disabled={pending}>{pending ? "Importando..." : `Importar ${rows.length} produtos`}</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
