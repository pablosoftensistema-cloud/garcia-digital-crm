"use client";

// Item 4: antes/depois visual — conversa com foto solta e preço um por um
// × vitrine organizada com total. Só exemplo, sem dado real. Deslize ou
// toque em Antes/Depois.

import { useState, type ReactNode } from "react";
import { Check, MessageCircle, ShoppingCart } from "lucide-react";

function Bubble({ from, children }: { from: "cliente" | "loja"; children: ReactNode }) {
  return (
    <div className={`flex ${from === "loja" ? "justify-end" : "justify-start"}`}>
      <p
        className={`max-w-[80%] rounded-xl px-3 py-2 text-xs leading-snug shadow-sm ${
          from === "loja" ? "rounded-br-sm bg-green-100 text-green-950" : "rounded-bl-sm bg-white text-ink"
        }`}
      >
        {children}
      </p>
    </div>
  );
}

function Antes() {
  return (
    <div className="flex h-full flex-col bg-[#ECE5DD] p-3">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
        <MessageCircle size={14} aria-hidden /> Conversa de exemplo
      </p>
      <div className="space-y-1.5">
        <Bubble from="cliente">Oi! Tem bolo de chocolate?</Bubble>
        <Bubble from="loja">
          <span className="mb-1 grid h-14 place-items-center rounded-lg bg-amber-100 text-2xl" aria-hidden>
            🎂
          </span>
          Tem sim, esse aqui 👆
        </Bubble>
        <Bubble from="cliente">Quanto custa?</Bubble>
        <Bubble from="loja">R$ 65 o quilo</Bubble>
        <Bubble from="cliente">E brigadeiro, quanto é?</Bubble>
        <Bubble from="loja">R$ 3 cada um</Bubble>
        <Bubble from="cliente">Quero 1 bolo e 12 brigadeiros. Qual o total?</Bubble>
        <Bubble from="loja">Peraí que já calculo…</Bubble>
      </div>
      <p className="mt-auto pt-2 text-center text-[11px] font-medium text-ink-soft">
        Foto solta, preço um por um, total na calculadora — e o cliente esperando.
      </p>
    </div>
  );
}

function Depois() {
  const rows: [string, string][] = [
    ["1x Bolo de chocolate (1 kg)", "R$ 65,00"],
    ["1x Caixa com 12 brigadeiros", "R$ 36,00"],
  ];
  return (
    <div className="flex h-full flex-col bg-white p-3">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-accent-dark">
        <ShoppingCart size={14} aria-hidden /> Vitrine de exemplo
      </p>
      <div className="space-y-2">
        {rows.map(([name, price]) => (
          <div key={name} className="flex items-center justify-between rounded-xl border border-line px-3 py-2.5 text-xs">
            <span className="font-medium">{name}</span>
            <span className="font-semibold">{price}</span>
          </div>
        ))}
        <div className="flex items-center justify-between rounded-xl bg-paper px-3 py-2.5 text-sm font-bold">
          <span>Total</span>
          <span>R$ 101,00</span>
        </div>
        <p className="flex h-10 items-center justify-center gap-2 rounded-xl bg-green-600 text-xs font-semibold text-white">
          <MessageCircle size={15} aria-hidden /> Enviar pedido no WhatsApp
        </p>
      </div>
      <p className="mt-auto flex items-start gap-1.5 pt-2 text-[11px] font-medium text-ink-soft">
        <Check size={13} className="mt-0.5 shrink-0 text-accent-dark" aria-hidden />
        O cliente monta sozinho, vê o total na hora e o pedido chega pronto no seu WhatsApp.
      </p>
    </div>
  );
}

export function BeforeAfter() {
  // 0 = só Antes, 100 = só Depois.
  const [pos, setPos] = useState(50);

  return (
    <section aria-labelledby="antes-depois-titulo" className="mt-8">
      <h2 id="antes-depois-titulo" className="text-lg font-semibold">
        Antes × depois
      </h2>
      <p className="mt-1 text-sm text-ink-soft">Deslize para comparar. Conversa e preços são só de exemplo.</p>

      <div className="relative mt-3 h-[380px] overflow-hidden rounded-2xl border border-line shadow-sm">
        <div className="absolute inset-0">
          <Antes />
        </div>
        <div
          className="absolute inset-0"
          style={{ clipPath: `inset(0 0 0 ${pos}%)` }}
          aria-hidden={pos === 0}
        >
          <Depois />
        </div>
        <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-bold text-white">
          Antes
        </span>
        <span className="absolute right-2 top-2 rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">
          Depois
        </span>
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-black/60"
          style={{ left: `${pos}%` }}
          aria-hidden
        >
          <span className="absolute top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black text-xs font-bold text-white shadow">
            ↔
          </span>
        </div>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Comparar antes e depois"
        className="mt-3 w-full accent-[#1F6F5C]"
      />
      <div className="mt-1 flex gap-2">
        <button
          type="button"
          onClick={() => setPos(0)}
          className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-semibold ${
            pos === 0 ? "border-black bg-black text-white" : "border-line bg-white"
          }`}
        >
          Ver o antes
        </button>
        <button
          type="button"
          onClick={() => setPos(100)}
          className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-semibold ${
            pos === 100 ? "border-accent bg-accent text-white" : "border-line bg-white"
          }`}
        >
          Ver o depois
        </button>
      </div>
    </section>
  );
}
