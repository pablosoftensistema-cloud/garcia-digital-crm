import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { PublicLeadForm } from "@/components/public-lead-form";
import { VisitTracker } from "@/components/visit-tracker";

export const metadata = {
  title: "Garcia Digital · Conheça na feira/evento",
  description: "Aponte a câmera para o QR Code, veja a demonstração e deixe seu contato com a Garcia Digital.",
};

/**
 * Item 94 — Modo feira/evento: tela para deixar aberta no tablet/celular do
 * estande, com QR grande para a apresentação (origem qr) e formulário rápido
 * que cai como lead "Feira/Evento" no CRM.
 */
export default async function FeiraPage() {
  const supabase = await createClient();
  const { data: co } = await supabase.rpc("public_company");
  const wa = waNumber(co?.phone);
  const waLink = wa
    ? `https://wa.me/${wa}?text=${encodeURIComponent("Olá! Conheci a Garcia Digital no evento e quero conversar.")}`
    : null;

  return (
    <main className="min-h-screen bg-black px-4 py-10 text-white">
      <VisitTracker page="feira" />
      <section className="mx-auto max-w-xl text-center">
        <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-32 w-auto" />
        <h1 className="mt-4 text-3xl font-semibold leading-tight">
          Seu negócio vendendo pela internet
        </h1>
        <p className="mx-auto mt-2 max-w-md text-white/70">
          Sites, lojas virtuais, agendamento online e o Garcia CRM. Aponte a câmera do seu celular para o QR
          Code e veja funcionando.
        </p>

        <div className="mx-auto mt-8 w-fit rounded-3xl bg-white p-5">
          <img
            src="/qr-apresentacao.png"
            alt="QR Code para a apresentação da Garcia Digital"
            className="h-72 w-72"
          />
          <p className="mt-2 text-sm font-semibold text-black">Aponte a câmera e conheça</p>
        </div>

        <div className="mx-auto mt-8 max-w-md rounded-2xl bg-white p-6 text-left text-black">
          <h2 className="mb-1 text-center font-semibold">Prefere que a gente te chame?</h2>
          <p className="mb-4 text-center text-sm text-ink-soft">
            Deixe nome e WhatsApp e a Garcia Digital entra em contato, sem compromisso.
          </p>
          <PublicLeadForm origin="feira" interest="Contato de feira/evento" submitLabel="Quero ser chamado" />
        </div>
      </section>
      <FabrisiaChat mode="publico" whatsappLink={waLink} source="qr" page="apresentacao" />
    </main>
  );
}
