"use client";

import { useEffect, useState } from "react";

/**
 * Contagem regressiva da promoção (item 14). Só é montada quando há
 * promoção real ativa com prazo no futuro (validado no servidor);
 * ao zerar, some da página sem recarregar.
 */
export function PromoCountdown({ endsAt }: { endsAt: string }) {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const end = new Date(endsAt).getTime();
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [endsAt]);

  if (left === null) return null;
  if (left <= 0) return <p className="text-sm font-semibold">Promoção encerrada.</p>;

  const s = Math.floor(left / 1000);
  const parts = [
    { v: Math.floor(s / 86400), l: "dias" },
    { v: Math.floor((s % 86400) / 3600), l: "horas" },
    { v: Math.floor((s % 3600) / 60), l: "min" },
    { v: s % 60, l: "seg" },
  ];
  return (
    <div className="flex justify-center gap-2" role="timer" aria-label="Tempo restante da promoção">
      {parts.map((p) => (
        <span key={p.l} className="min-w-16 rounded-lg bg-white/10 px-3 py-2">
          <span className="block text-2xl font-semibold tabular-nums">{String(p.v).padStart(2, "0")}</span>
          <span className="block text-[11px] uppercase tracking-widest text-white/60">{p.l}</span>
        </span>
      ))}
    </div>
  );
}
