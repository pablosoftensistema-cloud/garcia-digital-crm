import { Bot, CalendarCheck, MessageCircle, Sparkles } from "lucide-react";
import { AskFabrisiaButton } from "@/components/fabrisia/ask-button";
import { AGENT_PLANS, ENTRY_FEE, entryInstallment } from "@/lib/instagram-agent";
import { formatBRL } from "@/lib/utils";

/** Seção pública do Agente Virtual do Instagram (apresentação, cartão e demonstração). */
export function InstagramAgentSection({ compact = false }: { compact?: boolean }) {
  return (
    <section className={compact ? "" : "mx-auto max-w-5xl px-6 pb-14"}>
      <div className="rounded-2xl bg-black px-6 py-10 text-white">
        <p className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/60">
          <Bot size={16} /> Novo · Agente Virtual do Instagram
        </p>
        <h2 className="mx-auto mt-2 max-w-xl text-center text-2xl font-semibold">
          Seu Instagram trabalhando sozinho, todos os dias
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-white/70">
          A Fabrisia atende no seu site. O agente cuida do seu Instagram: cria post, carrossel e story,
          publica nos horários combinados, responde comentários e mensagens de quem chamou a sua loja,
          conversa com você e manda o relatório do dia. Você escolhe o nome e a voz dele — mulher ou homem.
          Não precisa ter Garcia CRM nem site: é um produto avulso. Negociação ele não fecha sozinho: chama você.
        </p>
        <div className="mt-6 grid gap-3 text-left sm:grid-cols-3">
          {Object.values(AGENT_PLANS).map((p) => (
            <div key={p.label} className="rounded-xl border border-white/15 bg-white/5 p-4">
              <p className="text-sm font-semibold">Plano {p.label}</p>
              <p className="mt-1 text-xl font-semibold">{formatBRL(p.fee)}<span className="text-sm font-normal text-white/60">/mês</span></p>
              <p className="mt-1 text-xs text-white/70">{p.detail}</p>
            </div>
          ))}
        </div>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xs text-white/60">
          Entrada de {formatBRL(ENTRY_FEE)} na assinatura ou sem entrada: os {formatBRL(ENTRY_FEE)} divididos nas
          6 primeiras mensalidades (+{formatBRL(entryInstallment)}/mês). Contrato mínimo de 6 meses.
          Veja funcionando no nosso Instagram: @garciadigital.jb, com 3 posts por dia.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <AskFabrisiaButton
            question="Quero saber mais do Agente Virtual do Instagram. Como ele funciona para o meu negócio e qual plano combina comigo?"
            label="Quero o agente no meu Instagram"
            className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark"
          />
          <a href="/agendar/garcia-digital" className="inline-flex h-11 items-center gap-2 rounded-md border border-white/30 px-6 text-sm font-semibold hover:bg-white/10">
            <CalendarCheck size={17} /> Agendar uma conversa
          </a>
        </div>
        {!compact && (
          <p className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-white/60">
            <span className="inline-flex items-center gap-1"><Sparkles size={13} /> Cria as artes no estilo da sua loja</span>
            <span className="inline-flex items-center gap-1"><MessageCircle size={13} /> Responde quem chamou a loja</span>
            <span className="inline-flex items-center gap-1"><Bot size={13} /> Relatório todo dia para o dono</span>
          </p>
        )}
      </div>
    </section>
  );
}
