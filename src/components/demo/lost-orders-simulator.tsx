"use client";

// Item 3: simulador de pedido perdido. Só calcula na tela, com os números
// do próprio visitante — nada é salvo e não é promessa de resultado.

import { useState } from "react";
import { Calculator } from "lucide-react";
import { formatBRL } from "@/lib/utils";

function parseNumber(v: string): number {
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

const inputClass =
  "h-11 w-full rounded-xl border border-line px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

export function LostOrdersSimulator() {
  const [pedidos, setPedidos] = useState("");
  const [ticket, setTicket] = useState("");
  const porSemana = parseNumber(pedidos) * parseNumber(ticket);
  const porMes = porSemana * 4.33;

  return (
    <section aria-labelledby="simulador-titulo" className="mt-8 rounded-2xl border border-line bg-white p-4 shadow-sm">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-accent-dark">
        <Calculator size={15} aria-hidden /> Simulador
      </p>
      <h2 id="simulador-titulo" className="mt-1 text-lg font-semibold">
        Quanto pedido se perde na conversa?
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        Cliente que pede foto, espera preço, some… Faça a conta com os seus números:
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-semibold" htmlFor="sim-pedidos">
            Pedidos perdidos por semana
          </label>
          <input
            id="sim-pedidos"
            value={pedidos}
            onChange={(e) => setPedidos(e.target.value)}
            inputMode="numeric"
            placeholder="Ex.: 5"
            className={`${inputClass} mt-1`}
          />
        </div>
        <div>
          <label className="block text-sm font-semibold" htmlFor="sim-ticket">
            Valor médio do pedido (R$)
          </label>
          <input
            id="sim-ticket"
            value={ticket}
            onChange={(e) => setTicket(e.target.value)}
            inputMode="decimal"
            placeholder="Ex.: 60"
            className={`${inputClass} mt-1`}
          />
        </div>
      </div>

      {porMes > 0 ? (
        <div className="mt-4 rounded-xl bg-paper p-4 text-center" role="status">
          <p className="text-sm text-ink-soft">Isso dá cerca de</p>
          <p className="text-3xl font-bold text-accent-dark">{formatBRL(porMes)}<span className="text-base font-semibold">/mês</span></p>
          <p className="mt-1 text-xs text-ink-soft">
            ({formatBRL(porSemana)} por semana × 4,33 semanas · ≈ {formatBRL(porMes * 12)} por ano)
          </p>
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-paper p-4 text-center text-sm text-ink-soft">
          Preencha os dois campos e veja a estimativa aqui.
        </p>
      )}

      <p className="mt-3 text-xs text-ink-mute">
        É uma estimativa sua, feita com os números que você informou — não é promessa de resultado da Garcia
        Digital. Nada do que você digita aqui é salvo.
      </p>
    </section>
  );
}
