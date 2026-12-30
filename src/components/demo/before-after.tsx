// Item 4: antes/depois visual, sempre lado a lado em telas maiores e
// empilhado no celular. A ordem é fixa: primeiro a conversa com preço um
// por um (Antes), depois a vitrine organizada com total (Depois).
// Só exemplo, sem dado real.

import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, Check, MessageCircle, ShoppingCart } from "lucide-react";

function Bubble({ from, children }: { from: "cliente" | "loja"; children: ReactNode }) {
  return (
    <div className={`flex ${from === "loja" ? "justify-end" : "justify-start"}`}>
      <p
        className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-snug shadow-sm ${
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
    <article
      aria-labelledby="antes-titulo"
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-[#ECE5DD] shadow-sm"
    >
      <header className="border-b border-black/10 bg-black px-4 py-3 text-white">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">1 · Antes</p>
        <h3 id="antes-titulo" className="mt-1 flex items-center gap-2 text-base font-semibold">
          <MessageCircle size={17} aria-hidden /> Preço um por um no WhatsApp
        </h3>
      </header>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="mb-2 text-xs font-semibold text-ink-soft">Conversa de exemplo</p>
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
        <p className="mt-auto pt-4 text-center text-xs font-medium leading-relaxed text-ink-soft">
          Foto solta, preço um por um, total na calculadora — e o cliente esperando.
        </p>
      </div>
    </article>
  );
}

function Depois() {
  const rows: [string, string][] = [
    ["1x Bolo de chocolate (1 kg)", "R$ 65,00"],
    ["1x Caixa com 12 brigadeiros", "R$ 36,00"],
  ];

  return (
    <article
      aria-labelledby="depois-titulo"
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-accent/40 bg-white shadow-sm"
    >
      <header className="border-b border-accent/20 bg-accent px-4 py-3 text-white">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/80">2 · Depois</p>
        <h3 id="depois-titulo" className="mt-1 flex items-center gap-2 text-base font-semibold">
          <ShoppingCart size={17} aria-hidden /> Vitrine com total pronto
        </h3>
      </header>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="mb-2 text-xs font-semibold text-accent-dark">Vitrine de exemplo</p>
        <div className="space-y-2">
          {rows.map(([name, price]) => (
            <div
              key={name}
              className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-3 text-xs"
            >
              <span className="font-medium">{name}</span>
              <span className="shrink-0 font-semibold">{price}</span>
            </div>
          ))}
          <div className="flex items-center justify-between rounded-xl bg-paper px-3 py-3 text-sm font-bold">
            <span>Total</span>
            <span>R$ 101,00</span>
          </div>
          <p className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-green-600 px-3 py-2 text-center text-xs font-semibold text-white">
            <MessageCircle size={15} aria-hidden /> Enviar pedido no WhatsApp
          </p>
        </div>
        <p className="mt-auto flex items-start gap-1.5 pt-4 text-xs font-medium leading-relaxed text-ink-soft">
          <Check size={14} className="mt-0.5 shrink-0 text-accent-dark" aria-hidden />
          O cliente monta sozinho, vê o total na hora e o pedido chega pronto no seu WhatsApp.
        </p>
      </div>
    </article>
  );
}

export function BeforeAfter() {
  return (
    <section
      aria-labelledby="antes-depois-titulo"
      className="mt-8 md:relative md:left-1/2 md:w-[min(56rem,calc(100vw-2rem))] md:-translate-x-1/2"
    >
      <h2 id="antes-depois-titulo" className="text-lg font-semibold">
        Antes × depois
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        Compare os dois lados: primeiro a conversa bagunçada, depois a vitrine organizada. Conversa e preços são só
        de exemplo.
      </p>

      <div className="mt-3 grid items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-4">
        <Antes />

        <div className="grid place-items-center" aria-hidden>
          <span className="grid size-9 place-items-center rounded-full bg-black text-white shadow-sm">
            <ArrowDown className="md:hidden" size={18} />
            <ArrowRight className="hidden md:block" size={18} />
          </span>
        </div>

        <Depois />
      </div>
    </section>
  );
}
