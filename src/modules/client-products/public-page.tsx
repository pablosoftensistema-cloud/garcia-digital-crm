import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import type { PublicBusiness } from "./constants";

// Lote 6 — casca das páginas públicas do negócio (/negocio/<slug>/...).
// Sem login, como apresentação/demonstração/agendamento: lê só pela
// função public_business_page (seções ativas + itens publicados).

export async function getPublicBusiness(slug: string): Promise<PublicBusiness> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_business_page", { p_slug: slug });
  if (!data) notFound();
  return data as PublicBusiness;
}

export function businessWaLink(biz: PublicBusiness, text?: string) {
  const wa = waNumber(biz.whatsapp_phone);
  if (!wa) return null;
  return `https://wa.me/${wa}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function BusinessShell({ biz, title, subtitle, children }: {
  biz: PublicBusiness; title: string; subtitle?: string; children: React.ReactNode;
}) {
  const base = `/negocio/${biz.slug}`;
  const links = [
    { href: base, label: "Início", on: true },
    { href: `${base}/cardapio`, label: "Cardápio", on: biz.menu_enabled },
    { href: `${base}/catalogo`, label: "Catálogo", on: biz.catalog_enabled },
    { href: `${base}/promocoes`, label: "Promoções", on: biz.promo_enabled },
    { href: `${base}/fidelidade`, label: "Fidelidade", on: biz.loyalty_enabled },
    { href: `${base}/enquetes`, label: "Enquetes", on: biz.polls_enabled },
    { href: `${base}/presentes`, label: "Presentes", on: biz.gifts_enabled },
  ].filter((l) => l.on);
  const waLink = businessWaLink(biz, `Olá, ${biz.business_name}! Vim pela página de vocês.`);

  return (
    <main className="min-h-screen bg-paper">
      <header className="bg-black px-6 py-10 text-center text-white">
        <p className="text-xs uppercase tracking-widest text-white/60">{title}</p>
        <h1 className="mt-2 text-2xl font-semibold">{biz.business_name}</h1>
        {subtitle && <p className="mx-auto mt-2 max-w-xl text-sm text-white/70">{subtitle}</p>}
        {biz.hours_text && <p className="mt-2 text-sm text-white/60">{biz.hours_text}</p>}
        {waLink && (
          <a href={waLink} target="_blank" rel="noreferrer"
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-md bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-dark">
            <MessageCircle size={17} /> Chamar no WhatsApp
          </a>
        )}
      </header>
      <nav aria-label="Páginas do negócio" className="border-b border-line bg-white">
        <ul className="mx-auto flex max-w-3xl flex-wrap justify-center gap-x-5 gap-y-1 px-4 py-3 text-sm font-medium">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="text-ink-soft hover:text-accent-dark">{l.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <section className="mx-auto max-w-3xl px-4 py-8">{children}</section>
      <footer className="px-6 pb-28 pt-4 text-center text-xs text-ink-mute">
        {biz.business_name} · página criada com a Garcia Digital
      </footer>
      {biz.assistant_enabled && (
        <FabrisiaChat mode="publico" whatsappLink={waLink}
          businessSlug={biz.slug} businessName={biz.business_name} page="negocio" />
      )}
    </main>
  );
}
