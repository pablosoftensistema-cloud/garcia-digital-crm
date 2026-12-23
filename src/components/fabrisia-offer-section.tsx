import { CalendarCheck, Check, MessageCircle, X } from "lucide-react";
import { AskFabrisiaButton } from "@/components/fabrisia/ask-button";
import { formatBRL } from "@/lib/utils";

/** Oferta piloto mensal da Fabrisia aprovada em 22/12/2026 (preço e limites oficiais). */
export const FABRISIA_PILOT_FEE = 149;

const INCLUDED = [
  "Responde visitantes sobre até 20 serviços e valores cadastrados do seu negócio",
  "Responde as dúvidas frequentes combinadas com você",
  "Pede nome e telefone somente com consentimento da pessoa",
  "Deixa uma mensagem pronta para sua equipe continuar a conversa",
  "Negociação e fechamento são direcionados para você e para a Garcia Digital",
];

const NOT_INCLUDED = [
  "Fechar preço, desconto ou prazo sozinha",
  "Integração com WhatsApp",
  "Agendamento online pela Fabrisia",
  "Instalação em site que não seja da Garcia Digital",
  "Serviços e valores fora do cadastro combinado",
];

/** Seção pública da oferta piloto mensal da Fabrisia (apresentação). */
export function FabrisiaOfferSection() {
  return (
    <section className="mx-auto max-w-5xl px-6 pb-14">
      <div className="rounded-2xl border border-line bg-white px-6 py-10">
        <p className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-widest text-accent-dark">
          <MessageCircle size={16} /> Oferta piloto · Fabrisia no seu site
        </p>
        <h2 className="mx-auto mt-2 max-w-xl text-center text-2xl font-semibold">
          Uma atendente virtual para a sua página, por {formatBRL(FABRISIA_PILOT_FEE)}/mês
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-ink-soft">
          Para pequeno comércio ou prestador de serviço local que já tem site ou landing page
          com a Garcia Digital, ou vai contratar um. A Fabrisia responde quem visita sua página,
          com os serviços e valores que você aprovar — e chama você na hora de negociar.
        </p>
        <div className="mt-6 grid gap-3 text-left sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-accent-tint/40 p-4">
            <p className="text-sm font-semibold">O que ela faz</p>
            <ul className="mt-2 space-y-2 text-sm text-ink-soft">
              {INCLUDED.map((item) => (
                <li key={item} className="flex gap-2">
                  <Check size={16} className="mt-0.5 shrink-0 text-accent-dark" /> {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-line p-4">
            <p className="text-sm font-semibold">O que fica de fora do piloto</p>
            <ul className="mt-2 space-y-2 text-sm text-ink-soft">
              {NOT_INCLUDED.map((item) => (
                <li key={item} className="flex gap-2">
                  <X size={16} className="mt-0.5 shrink-0 text-ink-mute" /> {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xs text-ink-mute">
          Você aprova serviços, valores e dúvidas frequentes antes; a Garcia Digital configura
          a Fabrisia na sua página e você testa como visitante antes de divulgar.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <AskFabrisiaButton
            question="Quero saber mais da oferta piloto da Fabrisia no meu site por R$ 149 por mês. Como ela funcionaria para o meu negócio?"
            label="Quero a Fabrisia no meu site"
            className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark"
          />
          <a href="/agendar/garcia-digital" className="inline-flex h-11 items-center gap-2 rounded-md border border-line px-6 text-sm font-semibold hover:bg-accent-tint">
            <CalendarCheck size={17} /> Agendar uma conversa
          </a>
        </div>
      </div>
    </section>
  );
}
