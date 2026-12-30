"use client";

// Item 1: aba Vitrine da demonstração. Produtos e preços são de exemplo
// (rotulados na tela); o pedido montado abre no WhatsApp público da Garcia
// Digital só para demonstrar — na vitrine do cliente, cai no WhatsApp do
// lojista. O selo "Oferta da semana" conta até domingo às 23h59, calculado
// na hora, sem data inventada.

import { useEffect, useMemo, useState } from "react";
import { Check, MessageCircle, Minus, Plus, ShoppingCart, Tag, Trash2 } from "lucide-react";
import { AskFabrisiaButton } from "@/components/fabrisia/ask-button";
import { formatBRL } from "@/lib/utils";
import type { DemoSegmento } from "./demo-segments";

type VitrineProduct = { id: string; name: string; price: number; emoji: string; oferta?: boolean };

const CATALOGS: Record<DemoSegmento, { business: string; tagline: string; products: VitrineProduct[] }> = {
  bolos: {
    business: "Doceria da Ana",
    tagline: "Bolos e doces por encomenda. Monte o pedido e envie pelo WhatsApp.",
    products: [
      { id: "bolo-chocolate", name: "Bolo de chocolate (1 kg)", price: 65, emoji: "🎂", oferta: true },
      { id: "bolo-cenoura", name: "Bolo de cenoura com cobertura", price: 55, emoji: "🥕" },
      { id: "brigadeiros", name: "Caixa com 12 brigadeiros", price: 36, emoji: "🍫" },
      { id: "beijinhos", name: "Caixa com 12 beijinhos", price: 36, emoji: "🥥" },
      { id: "brownie", name: "Brownie (unidade)", price: 9, emoji: "🍩" },
      { id: "torta-limao", name: "Torta de limão", price: 70, emoji: "🍋" },
    ],
  },
  beleza: {
    business: "Studio Beleza",
    tagline: "Produtos e vale-presente do salão. Monte o pedido e envie pelo WhatsApp.",
    products: [
      { id: "shampoo", name: "Shampoo profissional 300 ml", price: 49.9, emoji: "🧴", oferta: true },
      { id: "mascara", name: "Máscara capilar 250 g", price: 39.9, emoji: "💆" },
      { id: "oleo", name: "Óleo finalizador 60 ml", price: 34.9, emoji: "✨" },
      { id: "kit-manicure", name: "Kit manicure completo", price: 59.9, emoji: "💅" },
      { id: "esmalte", name: "Esmalte em gel", price: 24.9, emoji: "🎨" },
      { id: "vale-corte", name: "Vale-presente: corte + escova", price: 90, emoji: "🎁" },
    ],
  },
  oficina: {
    business: "Oficina Central",
    tagline: "Peças e itens do dia a dia. Monte o pedido e envie pelo WhatsApp.",
    products: [
      { id: "oleo-motor", name: "Óleo de motor 5W30 (1 litro)", price: 42, emoji: "🛢️", oferta: true },
      { id: "filtro-oleo", name: "Filtro de óleo", price: 28, emoji: "🔩" },
      { id: "pastilha", name: "Pastilha de freio (jogo)", price: 119, emoji: "🛑" },
      { id: "bateria", name: "Bateria 60 Ah", price: 399, emoji: "🔋" },
      { id: "lampada", name: "Lâmpada de farol", price: 35, emoji: "💡" },
      { id: "palhetas", name: "Kit de palhetas do para-brisa", price: 49, emoji: "🚗" },
    ],
  },
  loja: {
    business: "Papelaria Central",
    tagline: "Loja aberta 24 horas. Monte o pedido e envie pelo WhatsApp.",
    products: [
      { id: "caderno", name: "Caderno pautado 200 folhas", price: 24.9, emoji: "📓", oferta: true },
      { id: "caneta", name: "Kit canetas coloridas (12)", price: 39.9, emoji: "🖊️" },
      { id: "mochila", name: "Mochila escolar reforçada", price: 129.9, emoji: "🎒" },
      { id: "garrafa", name: "Garrafa térmica 750 ml", price: 59.9, emoji: "🍶" },
      { id: "estojo", name: "Estojo organizador", price: 34.9, emoji: "✏️" },
      { id: "papel", name: "Papel sulfite A4 (500 folhas)", price: 29.9, emoji: "📄" },
    ],
  },
};

type Pagamento = "Pix" | "Cartão" | "Dinheiro";
type Entrega = "retirada" | "entrega";

/** Domingo desta semana às 23h59 (hoje, se hoje for domingo). */
function ofertaDeadline(from: Date): Date {
  const d = new Date(from);
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  d.setHours(23, 59, 59, 999);
  return d;
}

function useOfertaCountdown(): string | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  const diff = ofertaDeadline(now).getTime() - now.getTime();
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  if (days > 0) return `faltam ${days} ${days === 1 ? "dia" : "dias"} e ${hours}h`;
  if (hours > 0) return `faltam ${hours}h ${minutes}min`;
  return `faltam ${minutes}min`;
}

const inputClass =
  "h-11 w-full rounded-xl border border-line px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

export function Vitrine({
  empresa,
  segmento,
  whatsappNumber,
}: {
  empresa?: string;
  segmento?: DemoSegmento | null;
  whatsappNumber?: string | null;
}) {
  const catalog = CATALOGS[segmento ?? "loja"];
  const [cart, setCart] = useState<Record<string, number>>({});
  const [name, setName] = useState("");
  const [pagamento, setPagamento] = useState<Pagamento>("Pix");
  const [entrega, setEntrega] = useState<Entrega>("retirada");
  const [endereco, setEndereco] = useState("");
  const countdown = useOfertaCountdown();

  const items = useMemo(
    () => catalog.products.filter((p) => (cart[p.id] ?? 0) > 0),
    [catalog, cart],
  );
  const total = items.reduce((s, p) => s + p.price * cart[p.id], 0);
  const count = items.reduce((s, p) => s + cart[p.id], 0);
  const business = empresa || catalog.business;
  const ready = count > 0 && name.trim().length >= 2 && (entrega === "retirada" || endereco.trim().length >= 5);

  const message = [
    `Olá, ${business}! Quero fazer um pedido pela vitrine:`,
    ...items.map((p) => `• ${cart[p.id]}x ${p.name} — ${formatBRL(p.price * cart[p.id])}`),
    `Total: ${formatBRL(total)}`,
    `Nome: ${name.trim()}`,
    `Pagamento: ${pagamento}`,
    entrega === "retirada" ? "Retirada no local" : `Entrega: ${endereco.trim()}`,
    "",
    "(Pedido montado na demonstração da Garcia Digital)",
  ].join("\n");
  const waHref = `https://wa.me/${whatsappNumber ?? ""}?text=${encodeURIComponent(message)}`;

  const setQty = (id: string, qty: number) =>
    setCart((c) => ({ ...c, [id]: Math.max(0, qty) }));

  return (
    <div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-lg font-semibold">{business}</p>
            <p className="text-sm text-ink-soft">{catalog.tagline}</p>
          </div>
          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900">
            Exemplo
          </span>
        </div>
        <p className="mt-2 text-xs text-ink-mute">
          Produtos e preços de exemplo, só para você testar. Na sua vitrine entram os seus produtos, com os seus
          preços.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          {catalog.products.map((p) => (
            <div key={p.id} className="relative rounded-xl border border-line p-3">
              {p.oferta && (
                <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-white">
                  <Tag size={11} aria-hidden /> Oferta da semana
                </span>
              )}
              <p className="text-3xl" aria-hidden>
                {p.emoji}
              </p>
              <p className="mt-2 min-h-10 text-sm font-medium leading-tight">{p.name}</p>
              <p className="mt-1 font-semibold">{formatBRL(p.price)}</p>
              {p.oferta && (
                <p className="mt-0.5 text-[11px] font-medium text-accent-dark">
                  Até domingo, 23h59{countdown ? ` · ${countdown}` : ""}
                </p>
              )}
              {(cart[p.id] ?? 0) > 0 ? (
                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label={`Diminuir ${p.name}`}
                    onClick={() => setQty(p.id, cart[p.id] - 1)}
                    className="grid size-8 place-items-center rounded-lg border border-line"
                  >
                    <Minus size={15} />
                  </button>
                  <span className="text-sm font-semibold" aria-live="polite">
                    {cart[p.id]}
                  </span>
                  <button
                    type="button"
                    aria-label={`Aumentar ${p.name}`}
                    onClick={() => setQty(p.id, cart[p.id] + 1)}
                    className="grid size-8 place-items-center rounded-lg border border-line"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setQty(p.id, 1)}
                  className="mt-2 flex h-9 w-full items-center justify-center gap-1 rounded-lg bg-black text-xs font-semibold text-white"
                >
                  <Plus size={14} /> Adicionar
                </button>
              )}
            </div>
          ))}
        </div>

        {count > 0 && (
          <div className="sticky bottom-3 z-10 mt-4 flex items-center justify-between rounded-2xl bg-black px-4 py-3 text-white shadow-lg">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <ShoppingCart size={16} aria-hidden />
              {count} {count === 1 ? "item" : "itens"}
            </span>
            <span className="text-base font-bold" aria-live="polite">
              {formatBRL(total)}
            </span>
          </div>
        )}

        {count > 0 && (
          <div className="mt-4 rounded-xl bg-paper p-4">
            <p className="text-sm font-semibold">Seu pedido</p>
            <div className="mt-2 space-y-1 text-sm text-ink-soft">
              {items.map((p) => (
                <p key={p.id} className="flex items-center justify-between gap-2">
                  <span>
                    {cart[p.id]}x {p.name}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-medium text-ink">{formatBRL(p.price * cart[p.id])}</span>
                    <button
                      type="button"
                      aria-label={`Remover ${p.name}`}
                      onClick={() => setQty(p.id, 0)}
                      className="text-ink-mute hover:text-danger"
                    >
                      <Trash2 size={14} />
                    </button>
                  </span>
                </p>
              ))}
              <p className="flex items-center justify-between border-t border-line pt-2 font-semibold text-ink">
                <span>Total</span>
                <span>{formatBRL(total)}</span>
              </p>
            </div>

            <label className="mt-4 block text-sm font-semibold" htmlFor="vitrine-nome">
              Seu nome
            </label>
            <input
              id="vitrine-nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Maria Silva"
              className={`${inputClass} mt-1 bg-white`}
            />

            <p className="mt-4 text-sm font-semibold">Forma de pagamento</p>
            <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Forma de pagamento">
              {(["Pix", "Cartão", "Dinheiro"] as Pagamento[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  role="radio"
                  aria-checked={pagamento === opt}
                  onClick={() => setPagamento(opt)}
                  className={`flex-1 rounded-xl border px-2 py-2.5 text-sm font-medium ${
                    pagamento === opt ? "border-accent bg-accent-tint" : "border-line bg-white"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>

            <p className="mt-4 text-sm font-semibold">Retirada ou entrega?</p>
            <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Retirada ou entrega">
              {(
                [
                  ["retirada", "Retirar no local"],
                  ["entrega", "Entrega"],
                ] as [Entrega, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={entrega === value}
                  onClick={() => setEntrega(value)}
                  className={`flex-1 rounded-xl border px-2 py-2.5 text-sm font-medium ${
                    entrega === value ? "border-accent bg-accent-tint" : "border-line bg-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {entrega === "entrega" && (
              <>
                <label className="mt-3 block text-sm font-semibold" htmlFor="vitrine-endereco">
                  Endereço de entrega
                </label>
                <input
                  id="vitrine-endereco"
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  placeholder="Rua, número, bairro"
                  className={`${inputClass} mt-1 bg-white`}
                />
              </>
            )}

            {ready ? (
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="mt-4 flex h-12 items-center justify-center gap-2 rounded-xl bg-green-600 text-sm font-semibold text-white"
              >
                <MessageCircle size={18} aria-hidden /> Enviar pedido no WhatsApp
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-green-600 text-sm font-semibold text-white opacity-40"
              >
                <MessageCircle size={18} aria-hidden /> Enviar pedido no WhatsApp
              </button>
            )}
            <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-soft">
              <Check size={14} className="mt-0.5 shrink-0 text-accent-dark" aria-hidden />
              <span>
                Isto é uma demonstração: o pedido abre no WhatsApp da Garcia Digital, já montado com itens, total,
                pagamento e entrega. Na vitrine do seu negócio, ele cai direto no seu WhatsApp — sem você precisar
                perguntar preço um por um.
              </span>
            </p>
          </div>
        )}
      </div>

      <AskFabrisiaButton
        question="Vi a demonstração da Vitrine e quero uma vitrine assim, com pedido caindo no meu WhatsApp. Pode me ajudar a montar o prompt do projeto?"
        label="Quero uma vitrine assim para o meu negócio"
        className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white shadow hover:bg-accent-dark"
      />
    </div>
  );
}
