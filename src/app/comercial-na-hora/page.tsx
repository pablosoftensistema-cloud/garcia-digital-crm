import { Clapperboard, MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { formatBRL } from "@/lib/utils";
import { parseChannel, withChannel } from "@/lib/channel";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { WhatsAppFloat } from "@/components/whatsapp-float";
import { VisitTracker } from "@/components/visit-tracker";
import { ComercialBuilder } from "@/components/tres-ideias/comercial-builder";
import { EscadaSection } from "@/components/tres-ideias/escada";
import { findCatalogItem, type CatalogItem } from "@/components/presentation/steps-compare";

export const metadata = {
  title: "Comercial na Hora · Vídeo de 15 segundos para o seu negócio — Garcia Digital",
  description:
    "Escreva o nome do negócio e a oferta e veja um comercial animado de 15 segundos, no formato de status e Reels. O primeiro é grátis com a marca da Garcia Digital; sem a marca, R$ 29.",
  openGraph: {
    title: "Comercial na Hora · Garcia Digital",
    description: "Seu negócio com cara de propaganda de TV, em 15 segundos.",
    type: "website",
    locale: "pt_BR",
  },
};

/**
 * Comercial na Hora (ideia aprovada por Pablo em 29/12/2026 para
 * aprovar a versão antes da divulgação): prévia animada 9:16 no
 * navegador, gravável como vídeo quando o aparelho permite; arquivo
 * final entregue pela Garcia após o pedido. Preço sugerido: 1º grátis
 * com marca, sem marca R$ 29 — decisão final de Pablo e da CEO
 * Leticia; nada cadastrado no catálogo sem aprovação.
 */
export default async function ComercialNaHoraPage({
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
    "Olá, Garcia Digital! Vi o Comercial na Hora e quero um comercial para o meu negócio.",
  )}`;
  const vitrine = findCatalogItem(catalog, ["vitrine"], { recurring: false });
  const agendamento = findCatalogItem(catalog, ["agendamento"], { recurring: false });
  const landing = findCatalogItem(catalog, ["landing"], { recurring: false });
  const manutencao = findCatalogItem(catalog, ["manutenção", "manutencao"], { recurring: true });

  return (
    <main className="min-h-screen bg-paper">
      <VisitTracker page="comercial-na-hora" />
      <header className="px-6 py-12 text-center text-white" style={{ backgroundColor: "#0a1e3c" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-28 w-auto" />
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.25em]" style={{ color: "#c9a227" }}>
          Comercial na Hora
        </p>
        <h1 className="mx-auto mt-2 max-w-2xl text-3xl font-semibold leading-tight">
          Seu negócio com cara de propaganda de TV, em 15 segundos
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-white/75">
          Escreva o nome e a oferta e veja o comercial animado dentro do celular, já no formato de status e Reels.
        </p>
        <p className="mt-4 text-lg font-semibold" style={{ color: "#c9a227" }}>
          O primeiro é grátis com a marca · sem a marca, R$ 29
        </p>
      </header>

      <ComercialBuilder whatsappNumber={wa} />

      <section className="px-6 pb-4">
        <div className="mx-auto grid max-w-5xl gap-4 sm:grid-cols-3">
          {[
            { t: "1. Você escreve", d: "Nome do negócio, oferta e a cor que combina com a sua marca." },
            { t: "2. Você assiste", d: "A prévia animada de 15 segundos roda na hora, dentro do celular." },
            { t: "3. A Garcia entrega", d: "O arquivo final pronto para status e Reels, no seu WhatsApp." },
          ].map((s) => (
            <div key={s.t} className="rounded-lg border border-line bg-white p-5">
              <Clapperboard size={20} style={{ color: "#c9a227" }} />
              <h3 className="mt-2 font-semibold">{s.t}</h3>
              <p className="mt-1 text-sm text-ink-soft">{s.d}</p>
            </div>
          ))}
        </div>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xs text-ink-mute">
          A gravação feita aqui na página é uma prévia e tenta sair em MP4; se o seu navegador só gravar WebM
          (que pode não abrir no WhatsApp), a Garcia Digital entrega o arquivo final em MP4 após o pedido.
          Condições finais combinadas antes de fechar.
        </p>
      </section>

      <EscadaSection
        channel={channel}
        atual="comercial-na-hora"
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
      <FabrisiaChat mode="publico" whatsappLink={waLink} source={channel} page="comercial-na-hora" />
    </main>
  );
}
