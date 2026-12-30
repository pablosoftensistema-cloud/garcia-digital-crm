import { ClipboardCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { PublicLeadForm } from "@/components/public-lead-form";
import { VisitTracker } from "@/components/visit-tracker";
import { ChecklistInteractive } from "@/components/checklist-interactive";
import { parseChannel, withChannel } from "@/lib/channel";

export const metadata = {
  title: "Checklist gratuito · Seu negócio está pronto para vender online? · Garcia Digital",
  description:
    "Checklist rápido e gratuito para conferir se o seu negócio está pronto para vender pela internet. Deixe seu WhatsApp e veja na hora.",
};

export default async function ChecklistPage({ searchParams }: { searchParams: Promise<{ o?: string }> }) {
  const channel = parseChannel((await searchParams).o);
  const supabase = await createClient();
  const { data: co } = await supabase.rpc("public_company");
  const wa = waNumber(co?.phone);
  const waLink = wa
    ? `https://wa.me/${wa}?text=${encodeURIComponent("Olá! Fiz o checklist da Garcia Digital e quero ajuda para vender online.")}`
    : null;

  return (
    <main className="min-h-screen bg-paper px-4 py-10">
      <VisitTracker page="checklist" />
      <section className="mx-auto max-w-xl">
        <div className="mb-6 text-center">
          <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-28 w-auto rounded-lg" />
          <h1 className="mt-5 flex items-center justify-center gap-2 text-2xl font-semibold">
            <ClipboardCheck size={26} className="text-accent-dark" />
            Seu negócio está pronto para vender online?
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
            Checklist gratuito com 8 pontos para conferir em 2 minutos. Deixe seu nome e WhatsApp, responda
            tocando em Sim ou Não e veja qual degrau combina com o seu negócio.
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-6">
          <PublicLeadForm
            origin="checklist"
            interest="Checklist gratuito — pronto para vender online"
            submitLabel="Ver o checklist gratuito"
          >
            <ChecklistInteractive demoHref={withChannel("/demonstracao", channel)} />
          </PublicLeadForm>
        </div>

        <p className="mt-6 text-center text-xs text-ink-mute">
          Garcia Digital · Sites, lojas virtuais, agendamento online e o Garcia CRM.
        </p>
      </section>
      <FabrisiaChat mode="publico" whatsappLink={waLink} source={null} page="apresentacao" />
    </main>
  );
}
