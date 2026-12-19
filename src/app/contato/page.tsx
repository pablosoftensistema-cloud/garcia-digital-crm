import { ContactForm } from "./contact-form";
import { VisitTracker } from "@/components/visit-tracker";
import { channelLabel, parseChannel } from "@/lib/channel";

export const metadata = { title: "Fale com a Garcia Digital", description: "Peça um orçamento sem compromisso." };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ o?: string }> }) {
  const { o } = await searchParams;
  // Item 92: o canal ?o= (google, qr, status, grupo, parceiro…) acompanha
  // o visitante e vira a origem do lead.
  const channel = parseChannel((o ?? "").toLowerCase());
  const origin = channel ? channelLabel(channel) : "Site";

  return (
    <main className="mx-auto grid min-h-screen max-w-5xl items-center gap-10 px-4 py-10 lg:grid-cols-2">
      <VisitTracker page="contato" />
      <section className="text-center lg:text-left">
        <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-44 w-auto rounded-lg lg:mx-0" />
        <h1 className="mt-6 text-3xl font-semibold leading-tight">Vamos tirar a sua ideia do papel?</h1>
        <p className="mt-3 text-ink-soft">Sites, lojas virtuais, aplicativos e identidade visual. Deixe seus dados e receba um orçamento sem compromisso.</p>
      </section>
      <section className="rounded-lg border border-line bg-white p-6">
        <ContactForm origin={origin} channel={channel} />
      </section>
    </main>
  );
}
