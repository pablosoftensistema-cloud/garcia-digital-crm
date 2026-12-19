import { CalendarCheck, Globe, Smartphone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { PartnerLeadForm } from "@/components/partner-lead-form";

export const metadata = {
  title: "Garcia Digital · Indicação de parceiro",
  description: "Você chegou por indicação de um parceiro da Garcia Digital. Conheça sites, lojas, agendamento online e o Garcia CRM.",
};

/**
 * Página pública do parceiro (item 99): /parceiro/<codigo>. Mostra só
 * nome/negócio de parceiro ativo (função public_partner); código
 * inexistente ou parceiro desativado cai numa página genérica, sem
 * revelar nada. Lead deixado aqui nasce vinculado ao parceiro.
 */
export default async function PartnerPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const supabase = await createClient();
  const [{ data: partner }, { data: co }] = await Promise.all([
    supabase.rpc("public_partner", { p_code: code.slice(0, 40) }),
    supabase.rpc("public_company"),
  ]);
  const p = (partner && typeof partner === "object" ? partner : null) as
    | { name: string; business_name?: string; code: string }
    | null;
  const wa = waNumber(co?.phone);
  const waLink = wa
    ? `https://wa.me/${wa}?text=${encodeURIComponent(
        p
          ? `Olá, Garcia Digital! Cheguei por indicação de ${p.business_name ?? p.name} e quero conhecer o trabalho de vocês.`
          : "Olá, Garcia Digital! Quero conhecer o trabalho de vocês.",
      )}`
    : null;
  const btn = "flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold";

  return (
    <main className="min-h-screen bg-paper px-4 py-10">
      {/* Visita registrada pelo PartnerLeadForm via /api/parceiro (canal parceiro) */}
      <section className="mx-auto max-w-md overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
        <div className="bg-black px-6 py-8 text-center text-white">
          <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-28 w-auto" />
          {p ? (
            <>
              <h1 className="mt-4 text-xl font-semibold">
                {p.business_name ?? p.name} indicou a Garcia Digital para você
              </h1>
              <p className="mt-2 text-sm text-white/70">
                Sites, lojas virtuais, agendamento online e o Garcia CRM para o seu negócio vender mais.
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-4 text-xl font-semibold">Garcia Digital</h1>
              <p className="mt-2 text-sm text-white/70">
                Este link de indicação não está ativo, mas você pode conhecer a Garcia Digital mesmo assim.
              </p>
            </>
          )}
        </div>
        <div className="space-y-3 p-6">
          {p && <PartnerLeadForm code={p.code} partnerName={p.business_name ?? p.name} />}
          <a href="/apresentacao?o=parceiro" className={`${btn} bg-black text-white`}>
            <Globe size={18} /> Ver a apresentação
          </a>
          <a href="/demonstracao?o=parceiro" className={`${btn} border border-line hover:bg-paper`}>
            <Smartphone size={18} /> Testar a demonstração
          </a>
          <a href="/agendar/garcia-digital?o=parceiro" className={`${btn} border border-line hover:bg-paper`}>
            <CalendarCheck size={18} /> Agendar uma conversa
          </a>
        </div>
      </section>
      <FabrisiaChat mode="publico" whatsappLink={waLink} source="parceiro" page="parceiro" />
    </main>
  );
}
