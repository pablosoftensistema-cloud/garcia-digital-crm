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

export const metadata = {
  title: "Garcia Digital · Sites, lojas, aplicativos e sistemas para o seu negócio",
  description:
    "Sites profissionais, landing pages, lojas virtuais, aplicativos, identidade visual e o Garcia CRM. Conte sua ideia para a Fabrisia, monte o prompt do seu projeto e receba um orçamento sem compromisso.",
  openGraph: {
    title: "Garcia Digital · Presença digital que vende",
    description:
      "Gestão, relacionamento e tecnologia em um só lugar. Monte o prompt do seu projeto com a Fabrisia e fale com a Garcia Digital.",
    type: "website",
    locale: "pt_BR",
  },
};

const services = [
  { icon: Globe, title: "Sites profissionais", kw: "site", ask: "Quero um site profissional para o meu negócio. Pode me ajudar a montar o prompt do projeto?", text: "Site institucional ou empresarial completo, rápido, bonito e pronto para ser encontrado no Google." },
  { icon: LayoutTemplate, title: "Landing pages", kw: "landing", ask: "Quero uma landing page para captar clientes. Pode me ajudar a montar o prompt do projeto?", text: "Páginas focadas em um único objetivo: transformar visitantes em contatos e clientes." },
  { icon: ShoppingBag, title: "Lojas virtuais", kw: "loja", ask: "Quero uma loja virtual para vender pela internet. Pode me ajudar a montar o prompt do projeto?", text: "Venda pela internet 24 horas por dia, do modelo básico ao personalizado." },
  { icon: Smartphone, title: "Aplicativos", kw: "aplicativo", ask: "Quero um aplicativo para o meu negócio. Pode me ajudar a montar o prompt do projeto?", text: "Do aplicativo simples ao completo, com banco de dados, para Android e iPhone." },
  { icon: Palette, title: "Identidade visual", kw: "identidade", ask: "Quero uma identidade visual profissional para a minha marca. Pode me ajudar a montar o prompt do projeto?", text: "Logotipo, manual de marca e artes para redes sociais com a cara profissional do seu negócio." },
  { icon: Wrench, title: "Manutenção e suporte", kw: "manutenção", ask: "Quero manutenção e suporte para o meu site. Como funciona e quanto custa?", text: "Seu site sempre no ar, atualizado e seguro, com quem entende do assunto." },
];

const steps = [
  { n: "1", title: "Conversa", text: "Entendemos o seu negócio e o que você precisa." },
  { n: "2", title: "Proposta", text: "Você recebe um orçamento claro, sem surpresas." },
  { n: "3", title: "Criação", text: "Desenvolvemos e mostramos o andamento para aprovação." },
  { n: "4", title: "Entrega e suporte", text: "Publicamos tudo e seguimos ao seu lado." },
];

export default async function PresentationPage({ searchParams }: { searchParams: Promise<{ n?: string; o?: string }> }) {
  const { n, o } = await searchParams;
  const channel = parseChannel(o);
  const name = (n ?? "").replace(/[^\p{L}\s'-]/gu, "").trim().slice(0, 40);
  const supabase = await createClient();
  const [{ data: co }, { data: products }] = await Promise.all([
    supabase.rpc("public_company"), supabase.rpc("public_products"),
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
  const waLink = wa ? `https://wa.me/${wa}?text=${encodeURIComponent("Olá! Vi a apresentação da Garcia Digital e gostaria de conversar.")}` : null;

  return (
    <main>
      <VisitTracker page="apresentacao" />
      <section className="bg-black px-6 py-14 text-center text-white">
        <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-40 w-auto" />
        <h1 className="mx-auto mt-6 max-w-2xl text-3xl font-semibold leading-tight">
          {name ? `${name}, ` : ""}transformamos o seu negócio em presença digital que vende.
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-white/70">Gestão, relacionamento e tecnologia em um só lugar.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {waLink && (
            <a href={waLink} className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark">
              <MessageCircle size={17} /> Chamar no WhatsApp
            </a>
          )}
          <AskFabrisiaButton
            question="Quero contar o que eu quero fazer e montar o prompt do meu projeto com você."
            label="Montar o prompt do meu projeto"
            className="inline-flex h-11 items-center gap-2 rounded-md border border-white/30 px-6 text-sm font-semibold text-white hover:bg-white/10"
          />
          <a href="/agendar/garcia-digital" className="inline-flex h-11 items-center gap-2 rounded-md bg-white px-6 text-sm font-semibold text-black hover:bg-white/85">
            <CalendarCheck size={17} /> Reserve 15 min com o Pablo
          </a>
          <ListenPresentation className="inline-flex h-11 items-center gap-2 rounded-md border border-white/30 px-6 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-50" />
          <a href="/contato?o=apresentacao" className="inline-flex h-11 items-center rounded-md border border-white/30 px-6 text-sm font-semibold hover:bg-white/10">
            Pedir um orçamento
          </a>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-14">
        <h2 className="mb-2 text-center text-2xl font-semibold">O que fazemos</h2>
        <p className="mx-auto mb-10 max-w-xl text-center text-ink-soft">Soluções digitais completas para pequenas e médias empresas e profissionais.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map(({ icon: Icon, title, text, ask, kw }) => { const from = priceFrom(kw); return (
            <div key={title} className="flex flex-col rounded-lg border border-line bg-white p-6">
              <span className="mb-3 grid size-10 place-items-center rounded-md bg-accent-tint text-accent-dark"><Icon size={20} /></span>
              <h3 className="mb-1 font-semibold">{title}</h3>
              <p className="flex-1 text-sm text-ink-soft">{text}</p>
              {from && <p className="mt-3 text-sm font-semibold text-accent-dark">a partir de {formatBRL(from.price)}{from.recurring ? "/mês" : ""}</p>}
              <AskFabrisiaButton
                question={ask}
                label="Montar meu projeto com a Fabrisia"
                className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-md border border-accent px-4 text-sm font-semibold text-accent-dark hover:bg-accent-tint"
              />
            </div>
          ); })}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-14">
        <div className="rounded-2xl bg-black px-6 py-10 text-center text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/60">Oferta de entrada</p>
          <h2 className="mx-auto mt-2 max-w-xl text-2xl font-semibold">Sua primeira página em 7 dias</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/70">
            Uma landing page simples e profissional para o seu negócio começar a receber contatos,
            {priceFrom("landing") ? `a partir de ${formatBRL(priceFrom("landing")!.price)}` : "com valor do catálogo"}, pronta em até 7 dias úteis após o envio do conteúdo (textos, fotos e logotipo).
            Valor final confirmado na proposta, conforme o escopo.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <AskFabrisiaButton
              question="Quero a oferta da primeira página em 7 dias. Pode me ajudar a montar o prompt do projeto?"
              label="Quero minha página em 7 dias"
              className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark"
            />
            <a href="/agendar/garcia-digital" className="inline-flex h-11 items-center gap-2 rounded-md border border-white/30 px-6 text-sm font-semibold hover:bg-white/10">
              <CalendarCheck size={17} /> Reserve 15 min com o Pablo
            </a>
          </div>
        </div>
        <div className="mt-10">
          <h2 className="mb-2 text-center text-2xl font-semibold">Quanto custa o seu projeto?</h2>
          <p className="mx-auto mb-8 max-w-xl text-center text-ink-soft">
            Monte sua estimativa com os valores reais do nosso catálogo e envie para a Fabrisia.
          </p>
          <BudgetCalculator products={catalog} />
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-14">
        <h2 className="mb-2 text-center text-2xl font-semibold">Exemplos do que criamos</h2>
        <p className="mx-auto mb-10 max-w-xl text-center text-ink-soft">
          Cada projeto nasce de uma conversa: você conta o que quer, a Fabrisia monta o prompt completo e a Garcia
          Digital executa exatamente a partir dele.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: "Papelaria que recebe pedidos pelo WhatsApp", text: "Landing page com catálogo simples e botão direto para o WhatsApp da loja." },
            { title: "Clínica com agendamento online", text: "Site profissional com serviços, equipe e pedido de consulta em poucos toques." },
            { title: "Loja vendendo 24 horas", text: "Loja virtual com produtos, pagamento e gestão de pedidos em um só lugar." },
            { title: "Empresa organizada com o Garcia CRM", text: "Clientes, negociações, orçamentos, contratos e cobranças sob controle, com portal do cliente." },
          ].map((ex) => (
            <div key={ex.title} className="rounded-lg border border-line bg-white p-5">
              <h3 className="mb-1 text-sm font-semibold">{ex.title}</h3>
              <p className="text-sm text-ink-soft">{ex.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 text-center">
          <a
            href={withChannel("/demonstracao", channel)}
            className="inline-flex h-12 items-center justify-center rounded-xl bg-black px-6 text-sm font-semibold text-white hover:bg-ink"
          >
            Testar a demonstração no celular
          </a>
          <p className="mt-2 text-xs text-ink-mute">Agendamento, loja, landing page e CRM funcionando para você tocar.</p>
        </div>
        <div className="mt-8 grid gap-4 text-center sm:grid-cols-3">
          {[
            { title: "Orçamento claro", text: "Valores do catálogo informados na conversa, sem surpresas na proposta." },
            { title: "Você aprova cada etapa", text: "Mostramos o andamento e só publicamos com a sua aprovação." },
            { title: "Suporte de verdade", text: "Depois da entrega, seguimos ao seu lado com manutenção e suporte." },
          ].map((b) => (
            <div key={b.title} className="rounded-lg bg-accent-tint p-5">
              <h3 className="mb-1 text-sm font-semibold text-accent-dark">{b.title}</h3>
              <p className="text-sm text-ink-soft">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white px-6 py-14">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-10 text-center text-2xl font-semibold">Como trabalhamos</h2>
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s) => (
              <li key={s.n} className="text-center">
                <span className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-black text-sm font-semibold text-white">{s.n}</span>
                <h3 className="mb-1 font-semibold">{s.title}</h3>
                <p className="text-sm text-ink-soft">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>


      <section className="mx-auto max-w-4xl px-6 py-14">
        <h2 className="mb-2 text-center text-2xl font-semibold">Site comum x Garcia Digital</h2>
        <p className="mx-auto mb-8 max-w-xl text-center text-ink-soft">
          Não é só uma página bonita: é uma página que capta, registra e organiza os seus clientes.
        </p>
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          {[
            ["Página bonita, mas ninguém sabe quem visitou", "Visitante conversa com a Fabrisia e vira contato registrado no CRM"],
            ["Cliente precisa ligar ou esperar resposta", "Agendamento online e WhatsApp direto, a qualquer hora"],
            ["Contatos perdidos nas conversas", "Funil de leads com origem, prompt do projeto e histórico"],
            ["Preço só depois de muita conversa", "Valores do catálogo na página e no calculador, sem surpresa"],
            ["Entregou e sumiu", "Manutenção, suporte e portal do cliente depois da entrega"],
          ].map(([comum, garcia]) => (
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
          <h3 className="mt-2 text-xl font-semibold">Seu negócio está pronto para vender online?</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
            Faça o checklist gratuito de 8 pontos e descubra em 2 minutos o que falta para vender pela internet.
          </p>
          <a href="/checklist" className="mt-5 inline-flex h-11 items-center rounded-md bg-black px-6 text-sm font-semibold text-white hover:bg-ink">
            Fazer o checklist gratuito
          </a>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-6 py-14">
        <h2 className="mb-8 text-center text-2xl font-semibold">Dúvidas frequentes</h2>
        <div className="space-y-3">
          {[
            {
              q: "Como começo um projeto com a Garcia Digital?",
              a: "Conte sua ideia para a Fabrisia aqui nesta página. Ela entende o que você quer, faz as perguntas que faltarem e monta o prompt completo do seu projeto. Se você aceitar, o prompt fica salvo no seu cadastro e a Garcia Digital começa exatamente a partir dele.",
            },
            {
              q: "Quanto custa um site, uma loja ou um aplicativo?",
              a: "Os valores de referência estão no catálogo da Garcia Digital e a Fabrisia informa na conversa. O valor final depende do escopo do projeto e é confirmado na proposta, sem surpresas.",
            },
            {
              q: "Vocês negociam valores?",
              a: "A negociação é feita diretamente com a Garcia Digital. A Fabrisia informa os valores do catálogo e deixa seu contato pronto para a equipe conversar com você.",
            },
            {
              q: "O que é o Garcia CRM?",
              a: "É o sistema da Garcia Digital para organizar clientes, negociações, orçamentos, contratos, chamados, documentos e cobranças. Pelo painel do cliente você acompanha mensalidades, contratos, chamados e documentos liberados.",
            },
            {
              q: "Preciso já ter logotipo, textos e fotos?",
              a: "Não. Se ainda não tiver, a Garcia Digital cria a identidade visual e ajuda com o conteúdo. No prompt do projeto a Fabrisia registra o que você já tem e o que falta.",
            },
          ].map((item) => (
            <details key={item.q} className="group rounded-lg border border-line bg-white px-5 py-4">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">{item.q}</summary>
              <p className="mt-2 text-sm text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="px-6 py-14 text-center">
        <h2 className="text-2xl font-semibold">Vamos conversar sobre o seu projeto?</h2>
        <p className="mx-auto mt-2 max-w-md text-ink-soft">Fale com a gente e receba um orçamento sem compromisso.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {waLink && (
            <a href={waLink} className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark">
              <MessageCircle size={17} /> Chamar no WhatsApp
            </a>
          )}
          <a href="/contato?o=apresentacao" className="inline-flex h-11 items-center rounded-md border border-line bg-white px-6 text-sm font-semibold hover:bg-paper">Deixar meus dados</a>
        </div>
      </section>

      <footer className="bg-black px-6 py-6 text-center text-xs text-white/60">
        Garcia Digital{co?.city ? ` · ${co.city}${co.state ? `/${co.state}` : ""}` : ""}
      </footer>

      <WhatsAppFloat link={waLink} />
      <FabrisiaChat mode="publico" whatsappLink={waLink} source={channel} page="apresentacao" />
    </main>
  );
}
