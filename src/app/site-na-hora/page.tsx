import { CalendarCheck, Check, Globe, MessageCircle, ShoppingBag, Wrench, Zap } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { formatBRL } from "@/lib/utils";
import { parseChannel, withChannel } from "@/lib/channel";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { WhatsAppFloat } from "@/components/whatsapp-float";
import { VisitTracker } from "@/components/visit-tracker";
import { SiteNaHoraBuilder } from "@/components/site-na-hora/builder";
import { findCatalogItem, type CatalogItem } from "@/components/presentation/steps-compare";

export const metadata = {
  title: "Site na Hora · Veja o site do seu negócio antes de pagar — Garcia Digital",
  description:
    "Escreva o nome do seu negócio, escolha o ramo e veja o seu site pronto dentro do celular, na hora e antes de pagar. Barbearia, salão, lanches, oficina, pet shop, loja de roupas, clínica e serviços em casa.",
  openGraph: {
    title: "Site na Hora · Garcia Digital",
    description: "Veja como ficaria o site do seu negócio antes de pagar. Monte a prévia em segundos.",
    type: "website",
    locale: "pt_BR",
  },
};

/**
 * Site na Hora (ideia aprovada por Pablo em 29/12/2026 para aprovar a
 * versão antes da divulgação): prévia automática do site do negócio
 * dentro de um celular, com pedido caindo no WhatsApp da Garcia.
 * Preço de entrada sugerido: R$ 197 pagamento único — decisão final de
 * Pablo e da CEO Leticia; se o item entrar no catálogo, o preço passa a
 * vir de lá como os demais degraus.
 */
const PRECO_SUGERIDO = 197;

export default async function SiteNaHoraPage({
  searchParams,
}: {
  searchParams: Promise<{ o?: string }>;
}) {
  const { o } = await searchParams;
  const channel = parseChannel(o);
  const supabase = await createClient();
  const [{ data: co }, { data: products }] = await Promise.all([
    supabase.rpc("public_company"),
    supabase.rpc("public_products"),
  ]);
  const catalog = (Array.isArray(products) ? products : []) as CatalogItem[];
  // WhatsApp oficial da Garcia Digital; se o cadastro da empresa tiver
  // outro número, vale o do cadastro.
  const wa = waNumber(co?.phone) ?? "5517996481854";
  const waLink = `https://wa.me/${wa}?text=${encodeURIComponent(
    "Olá, Garcia Digital! Vi o Site na Hora e quero ver como ficaria o site do meu negócio.",
  )}`;

  const siteNaHora = findCatalogItem(catalog, ["site na hora"], { recurring: false });
  const vitrine = findCatalogItem(catalog, ["vitrine"], { recurring: false });
  const agendamento = findCatalogItem(catalog, ["agendamento"], { recurring: false });
  const landing = findCatalogItem(catalog, ["landing"], { recurring: false });
  const manutencao = findCatalogItem(catalog, ["manutenção", "manutencao"], { recurring: true });

  const degraus = [
    {
      icon: Zap,
      title: "Site na Hora",
      tag: "1º degrau · pagamento único",
      text: "O site do seu negócio no ar com a sua cara: nome, serviços, preços e botão direto para o seu WhatsApp.",
      price: siteNaHora ? formatBRL(siteNaHora.price) : formatBRL(PRECO_SUGERIDO),
      suffix: "· pagamento único, sem mensalidade",
      yes: [
        "Página do negócio em padrão celular, com a sua marca e cores",
        "Serviços e preços que você aprovar na prévia",
        "Botão de WhatsApp para o cliente chamar você",
        "Link próprio para divulgar no Instagram, status e Google",
      ],
      no: ["Carrinho de pedidos (isso é a Vitrine)", "Agendamento com horários e painel de gestão"],
    },
    {
      icon: ShoppingBag,
      title: "Vitrine Garcia",
      tag: "2º degrau · pagamento único",
      text: "Para quem vende produto: vitrine com carrinho, total na tela e pedido pronto caindo no seu WhatsApp.",
      price: vitrine ? formatBRL(vitrine.price) : null,
      suffix: "· pagamento único, sem mensalidade",
      yes: ["Produtos organizados com foto e preço", "Carrinho com quantidades e total", "Pedido montado no WhatsApp do lojista"],
      no: ["Agendamento com horários", "Painel de gestão e financeiro"],
    },
    {
      icon: CalendarCheck,
      title: "Página de Agendamento / Landing page",
      tag: "3º degrau · página própria do negócio",
      text: "Página profissional para captar clientes e, para quem atende com horário, agendamento online sem depender de você estar livre.",
      price: agendamento ? formatBRL(agendamento.price) : landing ? formatBRL(landing.price) : null,
      suffix: "· página do negócio",
      yes: ["Serviços, valores de referência e botão de WhatsApp", "Agendamento online com horários", "Endereço próprio para Google e QR Code"],
      no: ["Carrinho de compras (isso é a Vitrine)", "Financeiro completo do sistema"],
    },
    {
      icon: Wrench,
      title: "Manutenção mensal",
      tag: "Degrau contínuo · sistema e suporte",
      text: "Para quem quer o sistema completo rodando: painel, financeiro, agendamento e a Garcia cuidando de tudo.",
      price: manutencao ? formatBRL(manutencao.price) : null,
      suffix: "/mês",
      yes: ["Sistema com painel de gestão e financeiro", "Alterações feitas pela Garcia", "Suporte e acompanhamento contínuos"],
      no: ["Não é obrigatória nos degraus de pagamento único", "Não inclui verba de anúncios"],
    },
  ];

  return (
    <main className="min-h-screen bg-paper">
      <VisitTracker page="site-na-hora" />
      <header className="px-6 py-12 text-center text-white" style={{ backgroundColor: "#0a1e3c" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-28 w-auto" />
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.25em]" style={{ color: "#c9a227" }}>
          Site na Hora
        </p>
        <h1 className="mx-auto mt-2 max-w-2xl text-3xl font-semibold leading-tight">
          Veja o site do seu negócio pronto, antes de pagar
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-white/75">
          Escreva o nome, escolha o ramo e ele aparece dentro do celular, na hora. Gostou? A Garcia Digital coloca no
          ar para você — gente da região cuidando de tudo, sem você precisar mexer com tecnologia.
        </p>
      </header>

      <SiteNaHoraBuilder whatsappNumber={wa} />

      <section className="bg-white px-6 py-14">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center text-2xl font-semibold">Comece pequeno, cresça quando quiser</h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-sm text-ink-soft">
            Cada degrau resolve uma coisa. Você começa pelo que cabe no bolso hoje e sobe quando o negócio pedir —
            sem pagar mensalidade para ter o primeiro site no ar.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {degraus.map((d) => (
              <div key={d.title} className="flex flex-col rounded-lg border border-line bg-white p-5">
                <span className="mb-3 grid size-10 place-items-center rounded-md" style={{ backgroundColor: "#0a1e3c", color: "#c9a227" }}>
                  <d.icon size={20} />
                </span>
                <h3 className="font-semibold">{d.title}</h3>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-mute">{d.tag}</p>
                <p className="mt-2 flex-1 text-sm text-ink-soft">{d.text}</p>
                {d.price && (
                  <p className="mt-3 text-lg font-semibold text-accent-dark">
                    {d.price}
                    <span className="text-sm font-medium text-ink-soft"> {d.suffix}</span>
                  </p>
                )}
                <ul className="mt-4 space-y-2 text-sm">
                  {d.yes.map((t) => (
                    <li key={t} className="flex items-start gap-2">
                      <Check size={16} className="mt-0.5 shrink-0 text-accent-dark" /> {t}
                    </li>
                  ))}
                  {d.no.map((t) => (
                    <li key={t} className="flex items-start gap-2 text-ink-soft">
                      <span aria-hidden className="mt-0.5 shrink-0 font-bold text-danger">×</span> {t}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-6 max-w-2xl text-center text-xs text-ink-mute">
            No Site na Hora, o que está incluído é a página do negócio no ar com link próprio, serviços e preços
            aprovados por você e botão de WhatsApp. Prazo de permanência no ar, alterações depois da entrega e
            condições finais são combinados com a Garcia Digital antes de fechar, sem surpresa.
          </p>
        </div>
      </section>

      <section className="px-6 py-14 text-center">
        <Globe size={28} className="mx-auto" style={{ color: "#c9a227" }} />
        <h2 className="mt-2 text-2xl font-semibold">Quer ver mais antes de decidir?</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
          Teste a vitrine com carrinho, o agendamento e o resto do que a Garcia Digital faz, direto no celular.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a
            href={withChannel("/demonstracao", channel)}
            className="inline-flex h-11 items-center rounded-md bg-black px-6 text-sm font-semibold text-white hover:bg-ink"
          >
            Ver a demonstração completa
          </a>
          <a
            href={withChannel("/apresentacao", channel)}
            className="inline-flex h-11 items-center rounded-md border border-line bg-white px-6 text-sm font-semibold hover:bg-paper"
          >
            Conhecer a Garcia Digital
          </a>
          <a
            href={waLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark"
          >
            <MessageCircle size={17} /> Falar no WhatsApp
          </a>
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <a href={withChannel("/carro-de-som", channel)} className="inline-flex h-11 items-center rounded-md border border-line bg-white px-5 text-sm font-semibold hover:bg-paper">
            Carro de Som Digital
          </a>
          <a href={withChannel("/comercial-na-hora", channel)} className="inline-flex h-11 items-center rounded-md border border-line bg-white px-5 text-sm font-semibold hover:bg-paper">
            Comercial na Hora
          </a>
          <a href={withChannel("/fachada-nova", channel)} className="inline-flex h-11 items-center rounded-md border border-line bg-white px-5 text-sm font-semibold hover:bg-paper">
            Fachada Nova
          </a>
        </div>
      </section>

      <footer className="px-6 py-6 text-center text-xs text-white/60" style={{ backgroundColor: "#0a1e3c" }}>
        Garcia Digital{co?.city ? ` · ${co.city}${co.state ? `/${co.state}` : ""}` : ""} · WhatsApp (17) 99648-1854
      </footer>

      <WhatsAppFloat link={waLink} />
      <FabrisiaChat mode="publico" whatsappLink={waLink} source={channel} page="site-na-hora" />
    </main>
  );
}
