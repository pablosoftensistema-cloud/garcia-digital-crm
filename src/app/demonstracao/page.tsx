import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { DemoApp } from "@/components/demo/demo-app";
import { parseDemoSegmento } from "@/components/demo/demo-segments";
import { WhatsAppFloat } from "@/components/whatsapp-float";
import { parseChannel } from "@/lib/channel";
import { VisitTracker } from "@/components/visit-tracker";
import { DemoVideo } from "@/components/demo-video";

export const metadata = {
  title: "Demonstração Garcia Digital · Vitrine, agendamento, loja, landing page, CRM e Agente Instagram",
  description:
    "Teste no celular como funciona uma vitrine com pedido no WhatsApp, uma página de agendamento, uma loja virtual, uma landing page, o Garcia CRM e o Agente Virtual do Instagram. Toque, agende, monte um pedido e fale com a Fabrisia.",
  openGraph: {
    title: "Demonstração Garcia Digital",
    description: "Veja e teste no celular o que a Garcia Digital cria para o seu negócio.",
    type: "website",
    locale: "pt_BR",
  },
};

export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<{ empresa?: string; o?: string; segmento?: string }>;
}) {
  const sp = await searchParams;
  const empresa = (sp.empresa ?? "").replace(/[<>"']/g, "").trim().slice(0, 60);
  const channel = parseChannel(sp.o);
  // ?segmento=bolos|beleza|oficina|loja — fora da lista fixa, ignora.
  const segmento = parseDemoSegmento(sp.segmento);
  const supabase = await createClient();
  const { data: co } = await supabase.rpc("public_company");
  const wa = waNumber(co?.phone);
  const waLink = wa
    ? `https://wa.me/${wa}?text=${encodeURIComponent("Olá! Vi a demonstração da Garcia Digital e quero um assim para o meu negócio.")}`
    : null;

  return (
    <main className="min-h-screen bg-paper">
      <VisitTracker page="demonstracao" />
      <header className="bg-black px-6 py-8 text-center text-white">
        <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-24 w-auto" />
        <h1 className="mx-auto mt-4 max-w-md text-2xl font-semibold leading-tight">
          {empresa ? `${empresa}, veja como pode ficar o seu negócio` : "Veja funcionando, direto no seu celular"}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-white/70">
          Vitrine com pedido no WhatsApp, agendamento, loja virtual, landing page, gestão e o Agente Virtual do
          Instagram — toque nas abas e teste como o seu cliente testaria.
        </p>
      </header>

      <DemoApp empresa={empresa || undefined} channel={channel} segmento={segmento} whatsappNumber={wa} />

      {/* Site na Hora: prévia do site do próprio negócio */}
      <section className="mx-auto w-full max-w-md px-4 pb-10 text-center">
        <h2 className="text-lg font-semibold">Quer ver o site do seu negócio?</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Escreva o nome, escolha o ramo e veja pronto no celular, antes de pagar.
        </p>
        <a
          href={`/site-na-hora${channel ? `?o=${channel}` : ""}`}
          className="mt-4 inline-flex h-12 items-center justify-center rounded-xl bg-black px-6 text-sm font-semibold text-white hover:bg-ink"
        >
          Montar minha prévia no Site na Hora
        </a>
        {/* Carro de Som, Comercial na Hora e Fachada Nova (29/12/2026) */}
        <div className="mt-6 grid gap-3 text-left">
          {[
            { href: "/carro-de-som", t: "Carro de Som Digital", d: "Sua promoção em voz de locutor para os grupos de WhatsApp." },
            { href: "/comercial-na-hora", t: "Comercial na Hora", d: "Vídeo animado de 15 segundos para status e Reels." },
            { href: "/fachada-nova", t: "Fachada Nova", d: "Antes e depois da frente da loja com letreiro novo." },
          ].map((x) => (
            <a
              key={x.href}
              href={`${x.href}${channel ? `?o=${channel}` : ""}`}
              className="rounded-xl border border-line bg-white px-5 py-4 hover:bg-paper"
            >
              <span className="block font-semibold">{x.t}</span>
              <span className="mt-0.5 block text-sm text-ink-soft">{x.d}</span>
            </a>
          ))}
        </div>
      </section>

      {/* 12 ideias (item 12): vídeo de tela de 30s, sem personagem */}
      <section className="mx-auto w-full max-w-md px-4 pb-16">
        <h2 className="mb-4 text-center text-lg font-semibold">Prefere só assistir? 30 segundos</h2>
        <DemoVideo />
      </section>

      <footer className="bg-black px-6 py-6 text-center text-xs text-white/60">
        Garcia Digital{co?.city ? ` · ${co.city}${co.state ? `/${co.state}` : ""}` : ""} · Gestão, relacionamento e
        tecnologia em um só lugar.
      </footer>

      <WhatsAppFloat link={waLink} />
      <FabrisiaChat mode="publico" whatsappLink={waLink} source={channel} page="demonstracao" />
    </main>
  );
}
