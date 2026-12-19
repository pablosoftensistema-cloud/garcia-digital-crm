"use client";

// Formulários públicos dos produtos do cliente (77, 78, 82, 84, 86, 88).
// Todos pedem nome, WhatsApp e consentimento, têm honeypot e falam com
// /api/negocio/publico (origem + limite por IP no servidor).

import { useMemo, useState } from "react";
import { MessageCircle, Minus, Plus } from "lucide-react";
import { formatBRL } from "@/lib/utils";
import {
  effectivePrice, groupByCategory, promoCountdown,
  type CatalogKind, type PublicGiftList, type PublicItem, type PublicPoll,
} from "@/modules/client-products/constants";

const input =
  "w-full rounded-md border border-line bg-white px-3 py-2.5 text-sm text-ink placeholder:text-ink-mute focus-visible:border-accent";

async function postPublic(body: Record<string, unknown>) {
  const res = await fetch("/api/negocio/publico", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as
    | { ok?: boolean; error?: string; wa?: string | null; card_url?: string | null }
    | null;
  if (!res.ok || !data?.ok) throw new Error(data?.error ?? "Não foi possível enviar agora.");
  return data;
}

function ContactFields({ name, setName, phone, setPhone, consent, setConsent, hp, setHp, businessName }: {
  name: string; setName: (v: string) => void;
  phone: string; setPhone: (v: string) => void;
  consent: boolean; setConsent: (v: boolean) => void;
  hp: string; setHp: (v: string) => void;
  businessName: string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120}
        placeholder="Seu nome" aria-label="Seu nome" className={input} />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} required maxLength={40}
        placeholder="Seu WhatsApp com DDD" aria-label="Seu WhatsApp com DDD" className={input} />
      <input value={hp} onChange={(e) => setHp(e.target.value)} tabIndex={-1}
        autoComplete="off" aria-hidden="true" className="hidden" />
      <label className="flex items-start gap-2 text-xs text-ink-soft sm:col-span-2">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
          required className="mt-0.5 size-4 accent-accent" />
        Autorizo {businessName} a entrar em contato comigo pelo WhatsApp informado.
      </label>
    </div>
  );
}

function useContact() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [hp, setHp] = useState("");
  return { name, setName, phone, setPhone, consent, setConsent, hp, setHp };
}

// ───────── 77/78/82 · Vitrine com pedido no WhatsApp ─────────

export function Storefront({ slug, businessName, kind, items, orderLabel }: {
  slug: string; businessName: string; kind: CatalogKind;
  items: PublicItem[]; orderLabel: string;
}) {
  const contact = useContact();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ wa: string | null } | null>(null);

  const chosen = useMemo(
    () => items.filter((i) => (cart[i.id] ?? 0) > 0)
      .map((i) => ({ item: i, qty: cart[i.id] })),
    [items, cart],
  );
  const total = chosen.reduce((sum, { item, qty }) => {
    const price = effectivePrice(item);
    return price == null ? sum : sum + price * qty;
  }, 0);
  const hasUnpriced = chosen.some(({ item }) => effectivePrice(item) == null);

  const setQty = (item: PublicItem, qty: number) => {
    const max = item.stock_quantity ?? 99;
    setCart((c) => ({ ...c, [item.id]: Math.max(0, Math.min(qty, max, 99)) }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || chosen.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const data = await postPublic({
        action: "order", slug, kind,
        name: contact.name, phone: contact.phone, consent: contact.consent,
        contact_ref: contact.hp, notes,
        items: chosen.map(({ item, qty }) => ({ id: item.id, qty })),
      });
      setDone({ wa: data.wa ?? null });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível enviar agora.");
    } finally {
      setLoading(false);
    }
  }

  if (items.length === 0) {
    return <p className="rounded-lg border border-line bg-white p-6 text-sm text-ink-soft">
      Nenhum item publicado no momento. Fale com {businessName} pelo WhatsApp da página.
    </p>;
  }

  return (
    <div className="space-y-8">
      {groupByCategory(items).map(({ category, items: list }) => (
        <section key={category} className="space-y-3">
          <h2 className="text-lg font-semibold">{category}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {list.map((item) => {
              const price = effectivePrice(item);
              const soldOut = item.stock_quantity != null && item.stock_quantity <= 0;
              const countdown = kind === "promo" ? promoCountdown(item.ends_at) : null;
              return (
                <article key={item.id} className="flex flex-col rounded-lg border border-line bg-white p-4">
                  {item.image_url && (
                    // Foto cadastrada pelo negócio (link https).
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image_url} alt={item.name} className="mb-3 h-40 w-full rounded-md object-cover" loading="lazy" />
                  )}
                  <h3 className="font-semibold">{item.name}</h3>
                  {item.description && <p className="mt-1 flex-1 text-sm text-ink-soft">{item.description}</p>}
                  <p className="mt-2 text-sm">
                    {item.promo_price != null && item.price != null && item.promo_price < item.price && (
                      <span className="mr-2 text-ink-mute line-through">{formatBRL(item.price)}</span>
                    )}
                    <strong className="text-accent-dark">
                      {price != null ? formatBRL(price) : "Valor a consultar"}
                    </strong>
                    {countdown && <span className="ml-2 font-medium text-danger">⏳ {countdown}</span>}
                    {soldOut && <span className="ml-2 font-medium text-danger">Esgotado</span>}
                  </p>
                  <div className="mt-3 flex items-center gap-3">
                    <button type="button" aria-label={`Tirar um ${item.name}`} disabled={!cart[item.id]}
                      onClick={() => setQty(item, (cart[item.id] ?? 0) - 1)}
                      className="grid size-9 place-items-center rounded-md border border-line disabled:opacity-40">
                      <Minus size={16} />
                    </button>
                    <span className="min-w-6 text-center font-semibold" aria-live="polite">{cart[item.id] ?? 0}</span>
                    <button type="button" aria-label={`Adicionar um ${item.name}`} disabled={soldOut}
                      onClick={() => setQty(item, (cart[item.id] ?? 0) + 1)}
                      className="grid size-9 place-items-center rounded-md bg-accent text-white disabled:opacity-40">
                      <Plus size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}

      <form onSubmit={submit} className="space-y-4 rounded-lg border border-line bg-white p-5">
        <h2 className="font-semibold">{orderLabel}</h2>
        {chosen.length === 0 ? (
          <p className="text-sm text-ink-soft">Toque no + dos itens que você quer e finalize aqui.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {chosen.map(({ item, qty }) => {
              const price = effectivePrice(item);
              return (
                <li key={item.id} className="flex justify-between gap-3">
                  <span>{qty}× {item.name}</span>
                  <span>{price != null ? formatBRL(price * qty) : "a consultar"}</span>
                </li>
              );
            })}
            <li className="flex justify-between gap-3 border-t border-line pt-2 font-semibold">
              <span>Total{hasUnpriced ? " (parcial)" : ""}</span><span>{formatBRL(total)}</span>
            </li>
          </ul>
        )}
        <ContactFields {...contact} businessName={businessName} />
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={600}
          placeholder="Observação do pedido (opcional)" aria-label="Observação do pedido"
          className={`${input} min-h-20`} />
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {done ? (
          <div className="space-y-3">
            <p role="status" className="text-sm font-medium text-accent-dark">
              Pedido registrado! Agora confirme enviando a mensagem pronta no WhatsApp de {businessName}.
            </p>
            {done.wa && (
              <a href={done.wa} target="_blank" rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-dark">
                <MessageCircle size={17} /> Enviar pedido no WhatsApp
              </a>
            )}
          </div>
        ) : (
          <button type="submit" disabled={loading || chosen.length === 0}
            className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-50">
            <MessageCircle size={17} /> {loading ? "Registrando..." : "Pedir pelo WhatsApp"}
          </button>
        )}
      </form>
    </div>
  );
}

// ───────── 86 · Enquete ─────────

export function PollVote({ slug, businessName, poll }: {
  slug: string; businessName: string; poll: PublicPoll;
}) {
  const contact = useContact();
  const [option, setOption] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const totalVotes = poll.options.reduce((s, o) => s + (o.votes ?? 0), 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || !option) return;
    setLoading(true);
    setError(null);
    try {
      await postPublic({
        action: "poll_vote", slug, poll_id: poll.id, option_id: option,
        name: contact.name, phone: contact.phone, consent: contact.consent,
        contact_ref: contact.hp,
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível votar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-line bg-white p-5">
      <h2 className="font-semibold">{poll.question}</h2>
      <div className="space-y-2">
        {poll.options.map((o) => {
          const pct = totalVotes && o.votes != null ? Math.round((o.votes / totalVotes) * 100) : null;
          return (
            <label key={o.id} className="flex items-center gap-3 rounded-md border border-line px-3 py-2.5 text-sm">
              <input type="radio" name={`poll-${poll.id}`} value={o.id}
                checked={option === o.id} onChange={() => setOption(o.id)}
                required className="size-4 accent-accent" />
              <span className="flex-1">{o.label}</span>
              {poll.show_results && o.votes != null && (
                <span className="text-ink-soft">{o.votes} voto(s){pct != null ? ` · ${pct}%` : ""}</span>
              )}
            </label>
          );
        })}
      </div>
      {done ? (
        <p role="status" className="text-sm font-medium text-accent-dark">Voto registrado. Obrigado por participar!</p>
      ) : (
        <>
          <ContactFields {...contact} businessName={businessName} />
          <p className="text-xs text-ink-mute">Um voto por telefone nesta enquete.</p>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={loading || !option}
            className="h-11 rounded-md bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-50">
            {loading ? "Votando..." : "Votar"}
          </button>
        </>
      )}
    </form>
  );
}

// ───────── 88 · Lista de presentes ─────────

export function GiftListView({ slug, businessName, list }: {
  slug: string; businessName: string; list: PublicGiftList;
}) {
  const contact = useContact();
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || !selected) return;
    setLoading(true);
    setError(null);
    try {
      await postPublic({
        action: "gift_reserve", slug, item_id: selected,
        name: contact.name, phone: contact.phone, consent: contact.consent,
        contact_ref: contact.hp, message,
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível reservar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-line bg-white p-5">
      <div>
        <h2 className="font-semibold">{list.title}</h2>
        {list.message && <p className="mt-1 text-sm text-ink-soft">{list.message}</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.items.map((item) => {
          const full = item.reserved_quantity >= item.desired_quantity;
          return (
            <label key={item.id}
              className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-3 text-sm ${full ? "border-line opacity-60" : "border-line"}`}>
              <input type="radio" name={`gift-${list.id}`} value={item.id} disabled={full}
                checked={selected === item.id} onChange={() => setSelected(item.id)}
                required className="mt-0.5 size-4 accent-accent" />
              <span className="flex-1">
                <span className="font-medium">{item.name}</span>
                {item.description && <span className="block text-ink-soft">{item.description}</span>}
                <span className="block text-xs text-ink-mute">
                  {item.price != null ? `${formatBRL(item.price)} · ` : ""}
                  {full ? "Quantidade já reservada 🎉" : `${item.reserved_quantity}/${item.desired_quantity} reservado(s)`}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {list.items.length === 0 && <p className="text-sm text-ink-soft">Nenhum presente nesta lista ainda.</p>}
      {done ? (
        <p role="status" className="text-sm font-medium text-accent-dark">
          Reserva registrada! {businessName} já sabe que este presente é seu. Obrigado!
        </p>
      ) : list.items.length > 0 && (
        <>
          <ContactFields {...contact} businessName={businessName} />
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={600}
            placeholder="Mensagem para o evento (opcional)" aria-label="Mensagem"
            className={`${input} min-h-20`} />
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={loading || !selected}
            className="h-11 rounded-md bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-50">
            {loading ? "Reservando..." : "Reservar este presente"}
          </button>
        </>
      )}
    </form>
  );
}

// ───────── 84 · Fidelidade (cadastro do cartão) ─────────

export function LoyaltyEnroll({ slug, businessName }: { slug: string; businessName: string }) {
  const contact = useContact();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cardUrl, setCardUrl] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const data = await postPublic({
        action: "loyalty_enroll", slug,
        name: contact.name, phone: contact.phone, consent: contact.consent,
        contact_ref: contact.hp,
      });
      setCardUrl(data.card_url ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível criar o cartão.");
    } finally {
      setLoading(false);
    }
  }

  if (cardUrl) {
    return (
      <div className="space-y-3 rounded-lg border border-line bg-white p-5">
        <p role="status" className="text-sm font-medium text-accent-dark">
          Cartão criado! Guarde este link no celular (adicione à tela inicial) e mostre no balcão a cada visita.
        </p>
        <a href={cardUrl} className="inline-flex h-11 items-center rounded-md bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-dark">
          Abrir meu cartão fidelidade
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-line bg-white p-5">
      <h2 className="font-semibold">Criar meu cartão fidelidade</h2>
      <ContactFields {...contact} businessName={businessName} />
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" disabled={loading}
        className="h-11 rounded-md bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-50">
        {loading ? "Criando..." : "Criar cartão no celular"}
      </button>
    </form>
  );
}
