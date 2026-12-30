import { MessageCircle, Megaphone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { formatBRL } from "@/lib/utils";
import { parseChannel, withChannel } from "@/lib/channel";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { WhatsAppFloat } from "@/components/whatsapp-float";
import { VisitTracker } from "@/components/visit-tracker";
import { CarroDeSomBuilder } from "@/components/tres-ideias/carro-de-som-builder";
import { EscadaSection } from "@/components/tres-ideias/escada";
import { findCatalogItem, type CatalogItem } from "@/components/presentation/steps-compare";

export const metadata = {
  title: "Carro de Som Digital · Áudio de locutor para o seu negócio — Garcia Digital",
  description:
    "Escreva a promoção e ouça um áudio com voz de locutor, estilo carro de som, pronto para mandar nos grupos de WhatsApp. R$ 19 por áudio ou R$ 49 por mês.",
  openGraph: {
    title: "Carro de Som Digital · Garcia Digital",
    description: "Atenção, moradores! Ouça como ficaria o carro de som do seu negócio.",
    type: "website",
    locale: "pt_BR",
  },
};

/**
 * Carro de Som Digital (ideia aprovada por Pablo em 29/12/2026 para
 * aprovar a versão antes da divulgação): prévia com a voz do aparelho
 * do visitante, pedido caindo no WhatsApp da Garcia. Preços sugeridos
 * R$ 19/áudio ou R$ 49/mês — decisão final de Pablo e da CEO Leticia;
 * nada cadastrado no catálogo sem aprovação.
 */
export default async function CarroDeSomPage({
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
  const wa = waNumber(co?.phone) ?? "5517996481854";
  const waLink = `https://wa.me/${wa}?text=${encodeURIComponent(
    "Olá, Garcia Digital! Vi o Carro de Som Digital e quero um áudio para o meu negócio.",
  )}`;
  const vitrine = findCatalogItem(catalog, ["vitrine"], { recurring: false });
  const agendamento = findCatalogItem(catalog, ["agendamento"], { recurring: false });
  const landing = findCatalogItem(catalog, ["landing"], { recurring: false });
  const manutencao = findCatalogItem(catalog, ["manutenção", "manutencao"], { recurring: true });

  return (
    <main className="min-h-screen bg-paper">
      <VisitTracker page="carro-de-som" />
      <header className="px-6 py-12 text-center text-white" style={{ backgroundColor: "#0a1e3c" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-28 w-auto" />
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.25em]" style={{ color: "#c9a227" }}>
          Carro de Som Digital
        </p>
        <h1 className="mx-auto mt-2 max-w-2xl text-3xl font-semibold leading-tight">
          Atenção, moradores! Sua promoção em voz de locutor
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-white/75">
          Escreva a promoção, ouça a prévia na hora e receba o áudio pronto para mandar nos grupos de WhatsApp.
          Engraçado, com a cara do interior — e todo mundo reconhece.
        </p>
        <p className="mt-4 text-lg font-semibold" style={{ color: "#c9a227" }}>
          R$ 19 por áudio · ou R$ 49 por mês
        </p>
      </header>

      <CarroDeSomBuilder whatsappNumber={wa} />

      <section className="px-6 pb-4">
        <div className="mx-auto grid max-w-5xl gap-4 sm:grid-cols-3">
          {[
            { t: "1. Você escreve", d: "Nome do negócio, cidade ou bairro e a promoção do dia." },
            { t: "2. A Garcia entrega", d: "O arquivo de áudio pronto, com voz de locutor, no seu WhatsApp." },
            { t: "3. Você posta", d: "Nos seus grupos e status, respeitando as regras de cada grupo." },
          ].map((s) => (
            <div key={s.t} className="rounded-lg border border-line bg-white p-5">
              <Megaphone size={20} style={{ color: "#c9a227" }} />
              <h3 className="mt-2 font-semibold">{s.t}</h3>
              <p className="mt-1 text-sm text-ink-soft">{s.d}</p>
            </div>
          ))}
        </div>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xs text-ink-mute">
          A prévia usa a voz do navegador só para você ouvir na hora — ela não entra em arquivo salvo. Para o
          arquivo, grave a sua própria voz aqui na página (sai com efeito de alto-falante) ou peça o áudio pronto
          para a Garcia Digital. Condições finais combinadas antes de fechar.
        </p>
      </section>

      <EscadaSection
        channel={channel}
        atual="carro-de-som"
        precos={{
          vitrine: vitrine ? formatBRL(vitrine.price) : null,
          agendamento: agendamento ? formatBRL(agendamento.price) : landing ? formatBRL(landing.price) : null,
          manutencao: manutencao ? formatBRL(manutencao.price) : null,
        }}
      />

      <section className="px-6 py-12 text-center">
        <h2 className="text-2xl font-semibold">Quer ver mais antes de decidir?</h2>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href={withChannel("/demonstracao", channel)} className="inline-flex h-11 items-center rounded-md bg-black px-6 text-sm font-semibold text-white hover:bg-ink">
            Ver a demonstração completa
          </a>
          <a href={waLink} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark">
            <MessageCircle size={17} /> Falar no WhatsApp
          </a>
        </div>
      </section>

      <footer className="px-6 py-6 text-center text-xs text-white/60" style={{ backgroundColor: "#0a1e3c" }}>
        Garcia Digital{co?.city ? ` · ${co.city}${co.state ? `/${co.state}` : ""}` : ""} · WhatsApp (17) 99648-1854
      </footer>

      <WhatsAppFloat link={waLink} />
      <FabrisiaChat mode="publico" whatsappLink={waLink} source={channel} page="carro-de-som" />
    </main>
  );
}
