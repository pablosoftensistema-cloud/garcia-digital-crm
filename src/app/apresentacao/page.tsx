import { Globe, LayoutTemplate, MessageCircle, Palette, ShoppingBag, Smartphone, Wrench } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";

export const metadata = {
  title: "Garcia Digital · O que fazemos",
  description: "Sites, lojas virtuais, aplicativos, identidade visual e redes sociais para o seu negócio.",
};

const services = [
  { icon: Globe, title: "Sites profissionais", text: "Site institucional ou empresarial completo, rápido, bonito e pronto para ser encontrado no Google." },
  { icon: LayoutTemplate, title: "Landing pages", text: "Páginas focadas em um único objetivo: transformar visitantes em contatos e clientes." },
  { icon: ShoppingBag, title: "Lojas virtuais", text: "Venda pela internet 24 horas por dia, do modelo básico ao personalizado." },
  { icon: Smartphone, title: "Aplicativos", text: "Do aplicativo simples ao completo, com banco de dados, para Android e iPhone." },
  { icon: Palette, title: "Identidade visual", text: "Logotipo, manual de marca e artes para redes sociais com a cara profissional do seu negócio." },
  { icon: Wrench, title: "Manutenção e suporte", text: "Seu site sempre no ar, atualizado e seguro, com quem entende do assunto." },
];

const steps = [
  { n: "1", title: "Conversa", text: "Entendemos o seu negócio e o que você precisa." },
  { n: "2", title: "Proposta", text: "Você recebe um orçamento claro, sem surpresas." },
  { n: "3", title: "Criação", text: "Desenvolvemos e mostramos o andamento para aprovação." },
  { n: "4", title: "Entrega e suporte", text: "Publicamos tudo e seguimos ao seu lado." },
];

export default async function PresentationPage({ searchParams }: { searchParams: Promise<{ n?: string }> }) {
  const { n } = await searchParams;
  const name = (n ?? "").replace(/[^\p{L}\s'-]/gu, "").trim().slice(0, 40);
  const supabase = await createClient();
  const { data: co } = await supabase.rpc("public_company");
  const wa = waNumber(co?.phone);
  const waLink = wa ? `https://wa.me/${wa}?text=${encodeURIComponent("Olá! Vi a apresentação da Garcia Digital e gostaria de conversar.")}` : null;

  return (
    <main>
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
          <a href="/contato?o=apresentacao" className="inline-flex h-11 items-center rounded-md border border-white/30 px-6 text-sm font-semibold hover:bg-white/10">
            Pedir um orçamento
          </a>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-14">
        <h2 className="mb-2 text-center text-2xl font-semibold">O que fazemos</h2>
        <p className="mx-auto mb-10 max-w-xl text-center text-ink-soft">Soluções digitais completas para pequenas e médias empresas e profissionais.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-lg border border-line bg-white p-6">
              <span className="mb-3 grid size-10 place-items-center rounded-md bg-accent-tint text-accent-dark"><Icon size={20} /></span>
              <h3 className="mb-1 font-semibold">{title}</h3>
              <p className="text-sm text-ink-soft">{text}</p>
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

      <FabrisiaChat mode="publico" whatsappLink={waLink} />
    </main>
  );
}
