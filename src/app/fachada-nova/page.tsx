import { MessageCircle, Store } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { formatBRL } from "@/lib/utils";
import { parseChannel, withChannel } from "@/lib/channel";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { WhatsAppFloat } from "@/components/whatsapp-float";
import { VisitTracker } from "@/components/visit-tracker";
import { FachadaBuilder } from "@/components/tres-ideias/fachada-builder";
import { EscadaSection } from "@/components/tres-ideias/escada";
import { findCatalogItem, type CatalogItem } from "@/components/presentation/steps-compare";

export const metadata = {
  title: "Fachada Nova · Veja como ficaria a frente da sua loja — Garcia Digital",
  description:
    "Tire uma foto da frente da loja e veja o antes e depois com letreiro, cores e marca novos, pronto para postar. Prévia para imaginar, feita pela Garcia Digital.",
  openGraph: {
    title: "Fachada Nova · Garcia Digital",
    description: "Sua loja de cara nova: veja o antes e depois da fachada.",
    type: "website",
    locale: "pt_BR",
  },
};

/**
 * Fachada Nova (ideia aprovada por Pablo em 29/12/2026 para aprovar a
 * versão antes da divulgação): foto fica só no aparelho do visitante,
 * prévia de letreiro editável e imagem antes/depois baixável. É prévia
 * para imaginar, não projeto final; identidade visual pelos preços do
 * catálogo quando existirem; gráfica local como possibilidade a
 * combinar, sem nome inventado.
 */
export default async function FachadaNovaPage({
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
    "Olá, Garcia Digital! Vi a Fachada Nova e quero ver como ficaria a frente da minha loja.",
  )}`;
  const identidade = findCatalogItem(catalog, ["identidade visual"], { recurring: false });
  const logotipo = findCatalogItem(catalog, ["logotipo"], { recurring: false });
  const vitrine = findCatalogItem(catalog, ["vitrine"], { recurring: false });
  const agendamento = findCatalogItem(catalog, ["agendamento"], { recurring: false });
  const landing = findCatalogItem(catalog, ["landing"], { recurring: false });
  const manutencao = findCatalogItem(catalog, ["manutenção", "manutencao"], { recurring: true });

  return (
    <main className="min-h-screen bg-paper">
      <VisitTracker page="fachada-nova" />
      <header className="px-6 py-12 text-center text-white" style={{ backgroundColor: "#0a1e3c" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-28 w-auto" />
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.25em]" style={{ color: "#c9a227" }}>
          Fachada Nova
        </p>
        <h1 className="mx-auto mt-2 max-w-2xl text-3xl font-semibold leading-tight">
          Veja como ficaria a frente da sua loja, de cara nova
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-white/75">
          Envie a foto da fachada, ajuste letreiro e cores e veja o antes e depois lado a lado, pronto para postar.
        </p>
        {(identidade || logotipo) && (
          <p className="mt-4 text-lg font-semibold" style={{ color: "#c9a227" }}>
            Identidade visual a partir de {formatBRL((identidade ?? logotipo)!.price)}
          </p>
        )}
      </header>

      <FachadaBuilder whatsappNumber={wa} />

      <section className="px-6 pb-4">
        <div className="mx-auto grid max-w-5xl gap-4 sm:grid-cols-3">
          {[
            { t: "1. Você fotografa", d: "A frente da loja, do outro lado da rua, com o celular mesmo." },
            { t: "2. Você imagina", d: "Letreiro, cores e estilo novos sobre a foto, ajustando do seu jeito." },
            { t: "3. A Garcia faz de verdade", d: "Identidade visual completa e o caminho para produzir o letreiro com gráfica da cidade, a combinar." },
          ].map((s) => (
            <div key={s.t} className="rounded-lg border border-line bg-white p-5">
              <Store size={20} style={{ color: "#c9a227" }} />
              <h3 className="mt-2 font-semibold">{s.t}</h3>
              <p className="mt-1 text-sm text-ink-soft">{s.d}</p>
            </div>
          ))}
        </div>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xs text-ink-mute">
          A prévia é para imaginar como ficaria — não é o projeto final do letreiro, que precisa de medidas e
          material combinados. Condições finais combinadas com a Garcia Digital antes de fechar.
        </p>
      </section>

      <EscadaSection
        channel={channel}
        atual="fachada-nova"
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
      <FabrisiaChat mode="publico" whatsappLink={waLink} source={channel} page="fachada-nova" />
    </main>
  );
}
