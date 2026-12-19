import Link from "next/link";
import { notFound } from "next/navigation";
import { BusinessShell, getPublicBusiness } from "@/modules/client-products/public-page";
import { formatBRL } from "@/lib/utils";
import { effectivePrice } from "@/modules/client-products/constants";

export const metadata = { title: "Página do negócio" };

// Lote 6 — página pública do cliente da Garcia Digital (76–78, 82, 84, 86, 88).
export default async function BusinessPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getPublicBusiness(slug);
  const base = `/negocio/${biz.slug}`;
  const services = (biz.services_text ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
  const cards = [
    { href: `${base}/cardapio`, title: "Cardápio digital", text: "Veja o cardápio e peça pelo WhatsApp.", on: biz.menu_enabled },
    { href: `${base}/catalogo`, title: "Catálogo digital", text: "Produtos com preço e pedido pelo WhatsApp.", on: biz.catalog_enabled },
    { href: `${base}/promocoes`, title: "Promoções relâmpago", text: "Ofertas por tempo limitado, aproveite.", on: biz.promo_enabled },
    { href: `${base}/fidelidade`, title: "Cartão fidelidade", text: "Carimbos no celular, sem cartão de papel.", on: biz.loyalty_enabled },
    { href: `${base}/enquetes`, title: "Enquetes", text: "Vote e ajude a gente a melhorar.", on: biz.polls_enabled },
    { href: `${base}/presentes`, title: "Lista de presentes", text: "Reserve um presente da lista do evento.", on: biz.gifts_enabled },
  ].filter((c) => c.on);
  if (cards.length === 0 && !biz.assistant_enabled) notFound();

  return (
    <BusinessShell biz={biz} title="Bem-vindo"
      subtitle={biz.greeting ?? undefined}>
      <div className="space-y-8">
        {services.length > 0 && (
          <section className="rounded-lg border border-line bg-white p-6">
            <h2 className="mb-3 font-semibold">Nossos serviços</h2>
            <ul className="grid gap-2 text-sm text-ink-soft sm:grid-cols-2">
              {services.map((s) => <li key={s}>• {s}</li>)}
            </ul>
          </section>
        )}
        {biz.promo_enabled && biz.promo_items.length > 0 && (
          <section className="rounded-lg border border-line bg-accent-tint p-6">
            <h2 className="mb-3 font-semibold">Promoções de agora</h2>
            <ul className="space-y-1 text-sm">
              {biz.promo_items.slice(0, 5).map((i) => {
                const price = effectivePrice(i);
                return (
                  <li key={i.id} className="flex justify-between gap-3">
                    <span>{i.name}</span>
                    <strong className="text-accent-dark">{price != null ? formatBRL(price) : "a consultar"}</strong>
                  </li>
                );
              })}
            </ul>
            <Link href={`${base}/promocoes`} className="mt-3 inline-block text-sm font-medium text-accent-dark hover:underline">
              Ver todas as promoções →
            </Link>
          </section>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {cards.map((c) => (
            <Link key={c.href} href={c.href}
              className="rounded-lg border border-line bg-white p-6 transition hover:border-accent">
              <h2 className="font-semibold">{c.title}</h2>
              <p className="mt-1 text-sm text-ink-soft">{c.text}</p>
            </Link>
          ))}
        </div>
        {biz.assistant_enabled && (
          <p className="text-center text-sm text-ink-soft">
            Dúvida? Toque em <strong>Fabrisia</strong> aqui embaixo: ela conhece nossos serviços e preços.
          </p>
        )}
      </div>
    </BusinessShell>
  );
}
