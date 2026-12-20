import { CalendarCheck, Globe, MapPin, MessageCircle, QrCode, Smartphone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { parseChannel, withChannel } from "@/lib/channel";
import { VisitTracker } from "@/components/visit-tracker";
import { InstagramAgentSection } from "@/components/instagram-agent-section";

export const metadata = {
  title: "Pablo Garcia · Garcia Digital",
  description: "Cartão de visita digital da Garcia Digital: WhatsApp, demonstração, apresentação, agendamento e Agente Virtual do Instagram.",
};

export default async function CardPage({ searchParams }: { searchParams: Promise<{ o?: string }> }) {
  const channel = parseChannel((await searchParams).o) ?? "cartao";
  const supabase = await createClient();
  const { data: co } = await supabase.rpc("public_company");
  const wa = waNumber(co?.phone);
  const waLink = wa ? `https://wa.me/${wa}?text=${encodeURIComponent("Olá, Pablo! Vi seu cartão digital e gostaria de conversar.")}` : null;
  const btn = "flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold";
  return (
    <main className="min-h-screen bg-paper px-4 py-10">
      <VisitTracker page="cartao" />
      <section className="mx-auto max-w-md overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
        <div className="bg-black px-6 py-8 text-center text-white">
          <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-28 w-auto" />
          <h1 className="mt-4 text-xl font-semibold">Pablo Garcia</h1>
          <p className="text-sm text-white/70">Garcia Digital · Gestão, relacionamento e tecnologia</p>
          {co?.city && <p className="mt-1 text-xs text-white/50">{co.city}{co.state ? `/${co.state}` : ""}</p>}
        </div>
        <div className="space-y-3 p-6">
          {waLink && <a href={waLink} className={`${btn} bg-[#25D366] text-white`}><MessageCircle size={18} /> Chamar no WhatsApp</a>}
          <a href={withChannel("/demonstracao", channel)} className={`${btn} bg-black text-white`}><Smartphone size={18} /> Testar a demonstração</a>
          <a href={withChannel("/apresentacao", channel)} className={`${btn} border border-line hover:bg-paper`}><Globe size={18} /> Ver a apresentação</a>
          <a href={withChannel("/agendar/garcia-digital", channel)} className={`${btn} border border-line hover:bg-paper`}><CalendarCheck size={18} /> Agendar uma conversa</a>
          <a href="https://www.google.com/maps/search/?api=1&query=Garcia+Digital+Jos%C3%A9+Bonif%C3%A1cio+SP"
             target="_blank" rel="noreferrer" className={`${btn} border border-line hover:bg-paper`}>
            <MapPin size={18} /> Garcia Digital no Google</a>
          <a href="/qr-cartao.png" download="garcia-digital-qr-cartao.png" className={`${btn} border border-line hover:bg-paper`}>
            <QrCode size={18} /> QR Code para imprimir</a>
          <p className="pt-2 text-center text-xs text-ink-mute">Sites, lojas virtuais, agendamento online, Garcia CRM e Agente Virtual do Instagram.</p>
        </div>
      </section>
      <div className="mx-auto mt-6 max-w-md"><InstagramAgentSection compact /></div>
      <FabrisiaChat mode="publico" whatsappLink={waLink} source={channel} page="cartao" />
    </main>
  );
}
