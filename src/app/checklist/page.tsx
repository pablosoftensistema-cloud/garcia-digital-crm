import { CheckCircle2, ClipboardCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { waNumber } from "@/lib/contacts";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { PublicLeadForm } from "@/components/public-lead-form";
import { VisitTracker } from "@/components/visit-tracker";

export const metadata = {
  title: "Checklist gratuito · Seu negócio está pronto para vender online? · Garcia Digital",
  description:
    "Checklist rápido e gratuito para conferir se o seu negócio está pronto para vender pela internet. Deixe seu WhatsApp e veja na hora.",
};

const ITEMS = [
  { title: "Seu negócio aparece no Google", text: "Quem procura pelo que você vende na sua cidade encontra você, com telefone e horário certos." },
  { title: "Você tem uma página própria", text: "Um site ou landing page com seus serviços, preços de referência e botão direto para o WhatsApp." },
  { title: "O cliente compra ou agenda sem ligar", text: "Pedido, orçamento ou agendamento pelo celular, a qualquer hora, sem depender de você estar livre." },
  { title: "Todo contato fica registrado", text: "Nome, telefone e interesse de quem chegou guardados num sistema, não perdidos na conversa." },
  { title: "Você responde rápido", text: "Mensagem pronta e retorno no mesmo dia: quem demora, perde para quem responde primeiro." },
  { title: "Preços e condições claros", text: "O cliente sabe quanto custa a partir de quanto, sem precisar perguntar e esperar." },
  { title: "Sua marca parece profissional", text: "Logotipo, cores e artes consistentes no site, no WhatsApp e nas redes sociais." },
  { title: "Você sabe de onde vêm os clientes", text: "Status, Google, grupos, QR Code: medir a origem mostra onde vale investir tempo." },
];

export default async function ChecklistPage() {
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
            Checklist gratuito com 8 pontos para conferir em 2 minutos. Deixe seu nome e WhatsApp e veja o
            checklist completo na tela, na hora.
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-6">
          <PublicLeadForm
            origin="checklist"
            interest="Checklist gratuito — pronto para vender online"
            submitLabel="Ver o checklist gratuito"
          >
            <div className="rounded-xl bg-paper p-4">
              <h2 className="mb-3 font-semibold">Checklist: pronto para vender online</h2>
              <ul className="space-y-3">
                {ITEMS.map((item) => (
                  <li key={item.title} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-accent-dark" />
                    <span>
                      <strong>{item.title}.</strong> <span className="text-ink-soft">{item.text}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-ink-soft">
                Faltou algum ponto? A Garcia Digital monta o que falta para você: site, loja, agendamento e o
                Garcia CRM para organizar os contatos.
              </p>
            </div>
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
