import { CalendarCheck, Check, ClipboardCheck, Globe, LayoutTemplate, MessageCircle, Palette, ShoppingBag, Smartphone, Wrench, X } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { AskFabrisiaButton } from "@/components/fabrisia/ask-button";
import { WhatsAppFloat } from "@/components/whatsapp-float";
import { parseChannel, withChannel } from "@/lib/channel";
import { formatBRL } from "@/lib/utils";
import { BudgetCalculator } from "@/components/presentation/budget-calculator";
import { ListenPresentation } from "@/components/presentation/listen-presentation";
import { VisitTracker } from "@/components/visit-tracker";
import { LANGS, LANG_LABELS, PRESENTATION, parseLang, presentationHref } from "@/lib/i18n";
import { getPublicGrowth } from "@/lib/growth";
import { GrowthSections } from "@/components/presentation/growth-sections";
import { FabrisiaOfferSection } from "@/components/fabrisia-offer-section";
import { InstagramAgentSection } from "@/components/instagram-agent-section";
import { Remarketing } from "@/components/remarketing";
import { StepsCompare } from "@/components/presentation/steps-compare";
import { FounderSpots } from "@/components/presentation/founder-spots";
import { ObjectionsFaq } from "@/components/presentation/objections-faq";
import { DemoVideo } from "@/components/demo-video";

export const metadata = {
  title: "Garcia Digital · Sites, lojas, aplicativos e sistemas para o seu negócio",
  description:
    "Sites profissionais, landing pages, lojas virtuais, aplicativos, identidade visual, o Garcia CRM e o Agente Virtual do Instagram. Conte sua ideia para a Fabrisia, monte o prompt do seu projeto e receba um orçamento sem compromisso.",
  openGraph: {
    title: "Garcia Digital · Presença digital que vende",
    description:
      "Gestão, relacionamento e tecnologia em um só lugar. Monte o prompt do seu projeto com a Fabrisia e fale com a Garcia Digital.",
    type: "website",
    locale: "pt_BR",
  },
};

const serviceMeta = [
  { icon: Globe, kw: "site", ask: "Quero um site profissional para o meu negócio. Pode me ajudar a montar o prompt do projeto?" },
  { icon: LayoutTemplate, kw: "landing", ask: "Quero uma landing page para captar clientes. Pode me ajudar a montar o prompt do projeto?" },
  { icon: ShoppingBag, kw: "loja", ask: "Quero uma loja virtual para vender pela internet. Pode me ajudar a montar o prompt do projeto?" },
  { icon: Smartphone, kw: "aplicativo", ask: "Quero um aplicativo para o meu negócio. Pode me ajudar a montar o prompt do projeto?" },
  { icon: Palette, kw: "identidade", ask: "Quero uma identidade visual profissional para a minha marca. Pode me ajudar a montar o prompt do projeto?" },
  { icon: Wrench, kw: "manutenção", ask: "Quero manutenção e suporte para o meu site. Como funciona e quanto custa?" },
];


export default async function PresentationPage({ searchParams }: { searchParams: Promise<{ n?: string; o?: string; lang?: string }> }) {
  const { n, o, lang: langParam } = await searchParams;
  const lang = parseLang(langParam); // item 90: PT/EN/ES
  const t = PRESENTATION[lang];
  const channel = parseChannel(o);
  const name = (n ?? "").replace(/[^\p{L}\s'-]/gu, "").trim().slice(0, 40);
  const supabase = await createClient();
  const [{ data: co }, { data: products }, { growth, blocks }] = await Promise.all([
    supabase.rpc("public_company"), supabase.rpc("public_products"),
    // Lote 7: seções que dependem de material real (ocultas sem conteúdo)
    getPublicGrowth(),
  ]);
  const catalog = (Array.isArray(products) ? products : []) as { name: string; price: number; recurring?: boolean; description?: string }[];
  const priceFrom = (kw: string) => {
    const hits = catalog.filter((p) => {
      const name = p.name.toLowerCase();
      if (!name.includes(kw) || p.price <= 0) return false;
      if (kw !== "manutenção" && (p.recurring || name.includes("manutenção") || name.includes("mensal"))) return false;
      return true;
    })
      .sort((a, b) => a.price - b.price);
    return hits[0] ?? null;
  };
  const wa = waNumber(co?.phone);
  const waLink = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(t.waMessage)}` : null;

  return (
    <main>
      <VisitTracker page="apresentacao" />
      <section className="bg-black px-6 py-14 text-center text-white">
        <nav aria-label="Idioma / Language / Idioma" className="mb-6 flex justify-center gap-2 text-sm">
          {LANGS.map((l) => (
            <a key={l} href={presentationHref(l, name || undefined, channel)}
              aria-current={l === lang ? "true" : undefined}
              className={`rounded-full px-3 py-1 font-medium ${l === lang ? "bg-white text-black" : "border border-white/30 text-white hover:bg-white/10"}`}>
              {l.toUpperCase()} · {LANG_LABELS[l]}
            </a>
          ))}
        </nav>
        <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-40 w-auto" />
        <h1 className="mx-auto mt-6 max-w-2xl text-3xl font-semibold leading-tight">
          {name ? `${name}, ` : ""}{t.heroTitle}
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-white/70">{t.heroSubtitle}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {waLink && (
            <a href={waLink} className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark">
              <MessageCircle size={17} /> {t.whatsapp}
            </a>
          )}
          <AskFabrisiaButton
            question="Quero contar o que eu quero fazer e montar o prompt do meu projeto com você."
            label={t.buildPrompt}
            className="inline-flex h-11 items-center gap-2 rounded-md border border-white/30 px-6 text-sm font-semibold text-white hover:bg-white/10"
          />
          <a href={withChannel("/agendar/garcia-digital", channel)} className="inline-flex h-11 items-center gap-2 rounded-md bg-white px-6 text-sm font-semibold text-black hover:bg-white/85">
            <CalendarCheck size={17} /> {t.reserve}
          </a>
          <ListenPresentation className="inline-flex h-11 items-center gap-2 rounded-md border border-white/30 px-6 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-50" />
          <a href={withChannel("/contato", channel ?? "apresentacao")} className="inline-flex h-11 items-center rounded-md border border-white/30 px-6 text-sm font-semibold hover:bg-white/10">
            {t.quote}
          </a>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-14">
        <h2 className="mb-2 text-center text-2xl font-semibold">{t.whatWeDo}</h2>
        <p className="mx-auto mb-10 max-w-xl text-center text-ink-soft">{t.whatWeDoSub}</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {serviceMeta.map(({ icon: Icon, ask, kw }, i) => { const from = priceFrom(kw); const { title, text } = t.services[i]; return (
            <div key={title} className="flex flex-col rounded-lg border border-line bg-white p-6">
              <span className="mb-3 grid size-10 place-items-center rounded-md bg-accent-tint text-accent-dark"><Icon size={20} /></span>
              <h3 className="mb-1 font-semibold">{title}</h3>
              <p className="flex-1 text-sm text-ink-soft">{text}</p>
              {from && <p className="mt-3 text-sm font-semibold text-accent-dark">{t.from} {formatBRL(from.price)}{from.recurring ? t.perMonth : ""}</p>}
              <AskFabrisiaButton
                question={ask}
                label={t.buildWithFabrisia}
                className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-md border border-accent px-4 text-sm font-semibold text-accent-dark hover:bg-accent-tint"
              />
            </div>
          ); })}
        </div>
      </section>

      <FabrisiaOfferSection />

      <InstagramAgentSection />

      <section className="mx-auto max-w-5xl px-6 pb-14">
        <div className="rounded-2xl bg-black px-6 py-10 text-center text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/60">{t.offerKicker}</p>
          <h2 className="mx-auto mt-2 max-w-xl text-2xl font-semibold">{t.offerTitle}</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/70">
            {t.offerText(priceFrom("landing") ? formatBRL(priceFrom("landing")!.price) : null)}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <AskFabrisiaButton
              question="Quero a oferta da primeira página em 7 dias. Pode me ajudar a montar o prompt do projeto?"
              label={t.offerButton}
              className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark"
            />
            <a href={withChannel("/agendar/garcia-digital", channel)} className="inline-flex h-11 items-center gap-2 rounded-md border border-white/30 px-6 text-sm font-semibold hover:bg-white/10">
              <CalendarCheck size={17} /> {t.reserve}
            </a>
          </div>
        </div>
        <div className="mt-10">
          <h2 className="mb-2 text-center text-2xl font-semibold">{t.calculatorTitle}</h2>
          <p className="mx-auto mb-8 max-w-xl text-center text-ink-soft">
            {t.calculatorSub}
          </p>
          <BudgetCalculator products={catalog} />
        </div>
      </section>

      {/* 12 ideias (itens 2 e 11): comparativo de degraus com preços do
          catálogo e vagas de fundador (oculta enquanto FOUNDER_SPOTS=null) */}
      <StepsCompare catalog={catalog} channel={channel} />
      <FounderSpots />

      {/* Lote 7: promoção, avaliações, depoimentos, trabalhos, antes/depois,
          vídeo e garantia — cada seção só existe com conteúdo real ativado */}
      <GrowthSections growth={growth} blocks={blocks} />

      <section className="mx-auto max-w-5xl px-6 pb-14">
        <h2 className="mb-2 text-center text-2xl font-semibold">{t.examplesTitle}</h2>
        <p className="mx-auto mb-10 max-w-xl text-center text-ink-soft">
          {t.examplesSub}
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {t.examples.map((ex) => (
            <div key={ex.title} className="rounded-lg border border-line bg-white p-5">
              <h3 className="mb-1 text-sm font-semibold">{ex.title}</h3>
              <p className="text-sm text-ink-soft">{ex.text}</p>
            </div>
          ))}
        </div>
        {/* 12 ideias (item 12): vídeo de tela de 30s, sem personagem */}
        <div className="mt-10">
          <h3 className="mb-4 text-center text-lg font-semibold">Veja em 30 segundos</h3>
          <DemoVideo />
        </div>
        <div className="mt-8 text-center">
          <a
            href={withChannel("/demonstracao", channel)}
            className="inline-flex h-12 items-center justify-center rounded-xl bg-black px-6 text-sm font-semibold text-white hover:bg-ink"
          >
            {t.demoButton}
          </a>
          <p className="mt-2 text-xs text-ink-mute">{t.demoSub}</p>
          {/* Site na Hora: prévia do site do negócio antes de pagar */}
          <a
            href={withChannel("/site-na-hora", channel)}
            className="mt-4 inline-flex h-12 items-center justify-center rounded-xl border-2 border-black bg-white px-6 text-sm font-semibold hover:bg-paper"
          >
            Site na Hora: veja o site do seu negócio antes de pagar
          </a>
          {/* Carro de Som, Comercial na Hora e Fachada Nova (29/12/2026) */}
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <a
              href={withChannel("/carro-de-som", channel)}
              className="inline-flex h-12 items-center justify-center rounded-xl border-2 border-black bg-white px-5 text-sm font-semibold hover:bg-paper"
            >
              Carro de Som Digital: ouça sua promoção
            </a>
            <a
              href={withChannel("/comercial-na-hora", channel)}
              className="inline-flex h-12 items-center justify-center rounded-xl border-2 border-black bg-white px-5 text-sm font-semibold hover:bg-paper"
            >
              Comercial na Hora: vídeo de 15 segundos
            </a>
            <a
              href={withChannel("/fachada-nova", channel)}
              className="inline-flex h-12 items-center justify-center rounded-xl border-2 border-black bg-white px-5 text-sm font-semibold hover:bg-paper"
            >
              Fachada Nova: antes e depois da loja
            </a>
          </div>
        </div>
        <div className="mt-8 grid gap-4 text-center sm:grid-cols-3">
          {t.benefits.map((b) => (
            <div key={b.title} className="rounded-lg bg-accent-tint p-5">
              <h3 className="mb-1 text-sm font-semibold text-accent-dark">{b.title}</h3>
              <p className="text-sm text-ink-soft">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white px-6 py-14">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-10 text-center text-2xl font-semibold">{t.howTitle}</h2>
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {t.steps.map((s, i) => (
              <li key={s.title} className="text-center">
                <span className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-black text-sm font-semibold text-white">{i + 1}</span>
                <h3 className="mb-1 font-semibold">{s.title}</h3>
                <p className="text-sm text-ink-soft">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>


      <section className="mx-auto max-w-4xl px-6 py-14">
        <h2 className="mb-2 text-center text-2xl font-semibold">{t.compareTitle}</h2>
        <p className="mx-auto mb-8 max-w-xl text-center text-ink-soft">
          {t.compareSub}
        </p>
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          {t.compare.map(([comum, garcia]) => (
            <div key={comum} className="grid gap-0 border-b border-line last:border-b-0 sm:grid-cols-2">
              <p className="flex items-start gap-2 px-5 py-4 text-sm text-ink-soft">
                <X size={16} className="mt-0.5 shrink-0 text-danger" /> {comum}
              </p>
              <p className="flex items-start gap-2 bg-accent-tint px-5 py-4 text-sm font-medium">
                <Check size={16} className="mt-0.5 shrink-0 text-accent-dark" /> {garcia}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-8 rounded-2xl border border-line bg-white px-6 py-8 text-center">
          <ClipboardCheck size={28} className="mx-auto text-accent-dark" />
          <h3 className="mt-2 text-xl font-semibold">{t.checklistTitle}</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
            {t.checklistText}
          </p>
          <a href={withChannel("/checklist", channel)} className="mt-5 inline-flex h-11 items-center rounded-md bg-black px-6 text-sm font-semibold text-white hover:bg-ink">
            {t.checklistButton}
          </a>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-6 py-14">
        <h2 className="mb-8 text-center text-2xl font-semibold">{t.faqTitle}</h2>
        <div className="space-y-3">
          {t.faqs.map((item) => (
            <details key={item.q} className="group rounded-lg border border-line bg-white px-5 py-4">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">{item.q}</summary>
              <p className="mt-2 text-sm text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
        {/* 12 ideias (item 9): FAQ de objeções, só em PT, preços do catálogo */}
        {lang === "pt" && <ObjectionsFaq catalog={catalog} />}
      </section>

      <section className="px-6 py-14 text-center">
        <h2 className="text-2xl font-semibold">{t.finalTitle}</h2>
        <p className="mx-auto mt-2 max-w-md text-ink-soft">{t.finalSub}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {waLink && (
            <a href={waLink} className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark">
              <MessageCircle size={17} /> {t.whatsapp}
            </a>
          )}
          <a href={withChannel("/contato", channel ?? "apresentacao")} className="inline-flex h-11 items-center rounded-md border border-line bg-white px-6 text-sm font-semibold hover:bg-paper">{t.leaveData}</a>
        </div>
      </section>

      <footer className="bg-black px-6 py-6 text-center text-xs text-white/60">
        Garcia Digital{co?.city ? ` · ${co.city}${co.state ? `/${co.state}` : ""}` : ""}
      </footer>

      <WhatsAppFloat link={waLink} />
      <FabrisiaChat mode="publico" whatsappLink={waLink} source={channel} page="apresentacao" />
      {/* Remarketing (98): sem ID/ligado pelo admin, não renderiza nada;
          com ID, só carrega após consentimento do visitante */}
      <Remarketing
        metaPixelId={growth.remarketing?.meta_pixel_id}
        googleAdsId={growth.remarketing?.google_ads_id}
      />
    </main>
  );
}
