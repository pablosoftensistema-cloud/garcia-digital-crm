"use client";

import { useMemo, useState } from "react";
import { ArrowRight, CalendarCheck, CheckCircle2, ShoppingBag } from "lucide-react";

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

type Answer = "sim" | "nao";

/**
 * Item 6 das 12 ideias: checklist interativo. As 8 perguntas viram
 * respostas clicáveis (sim/não) + 2 perguntas de perfil que decidem a
 * recomendação: Vitrine Garcia (vende produto / pedido pelo WhatsApp)
 * ou Sistema/Agendamento (atende com horário / precisa de gestão).
 * Fica atrás do gate de lead atual (PublicLeadForm com consentimento).
 */
export function ChecklistInteractive({ demoHref }: { demoHref: string }) {
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [sellsProduct, setSellsProduct] = useState<Answer | null>(null);
  const [hasSchedule, setHasSchedule] = useState<Answer | null>(null);

  const answered = Object.keys(answers).length;
  const missing = ITEMS.filter((_, i) => answers[i] === "nao");
  const profileDone = sellsProduct !== null && hasSchedule !== null;

  const recommendation = useMemo(() => {
    if (!profileDone) return null;
    if (hasSchedule === "sim" && sellsProduct === "sim") {
      return {
        kind: "sistema" as const,
        title: "Para você: Sistema com agendamento (e a Vitrine pode entrar junto)",
        text: "Você vende produto e também atende com horário: o degrau que organiza tudo é o sistema com agendamento e gestão. A Vitrine pode acompanhar para os pedidos caírem prontos no seu WhatsApp.",
        cta: "Ver a prévia do sistema e agendamento",
      };
    }
    if (hasSchedule === "sim") {
      return {
        kind: "sistema" as const,
        title: "Para você: Página de Agendamento / Sistema",
        text: "Seu negócio vive de horário marcado: o degrau certo é a página de agendamento — e, quando a agenda apertar, o sistema completo com painel e financeiro na manutenção mensal.",
        cta: "Ver a prévia do agendamento",
      };
    }
    return {
      kind: "vitrine" as const,
      title: "Para você: Vitrine Garcia",
      text: "Seu negócio vende por pedido: a Vitrine Garcia coloca seus produtos organizados no celular do cliente, com carrinho, total e o pedido pronto no seu WhatsApp — pagamento único, sem mensalidade.",
      cta: "Ver a prévia da Vitrine",
    };
  }, [profileDone, sellsProduct, hasSchedule]);

  const choiceBtn = (active: boolean) =>
    `h-9 min-w-16 rounded-md border px-3 text-sm font-semibold transition-colors ${
      active ? "border-accent bg-accent text-white" : "border-line bg-white text-ink-soft hover:border-accent hover:text-accent-dark"
    }`;

  const profileQuestion = (
    label: string,
    value: Answer | null,
    set: (v: Answer) => void,
  ) => (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex gap-2" role="group" aria-label={label}>
        <button type="button" aria-pressed={value === "sim"} onClick={() => set("sim")} className={choiceBtn(value === "sim")}>
          Sim
        </button>
        <button type="button" aria-pressed={value === "nao"} onClick={() => set("nao")} className={choiceBtn(value === "nao")}>
          Não
        </button>
      </div>
    </div>
  );

  return (
    <div className="rounded-xl bg-paper p-4">
      <h2 className="mb-1 font-semibold">Checklist: pronto para vender online</h2>
      <p className="mb-3 text-sm text-ink-soft">
        Toque em Sim ou Não em cada ponto ({answered} de {ITEMS.length} respondidos) e responda as 2
        perguntas do seu perfil para ver qual degrau combina com o seu negócio.
      </p>

      <div className="mb-4 space-y-2">
        {profileQuestion("Você vende produtos ou recebe pedidos pelo WhatsApp?", sellsProduct, setSellsProduct)}
        {profileQuestion("Você atende clientes com horário marcado?", hasSchedule, setHasSchedule)}
      </div>

      <ul className="space-y-3">
        {ITEMS.map((item, i) => (
          <li key={item.title} className="rounded-xl bg-white p-3">
            <p className="flex items-start gap-2 text-sm">
              <CheckCircle2
                size={18}
                className={`mt-0.5 shrink-0 ${answers[i] === "sim" ? "text-accent-dark" : "text-ink-mute"}`}
              />
              <span>
                <strong>{item.title}.</strong> <span className="text-ink-soft">{item.text}</span>
              </span>
            </p>
            <div className="mt-2 flex gap-2 pl-6" role="group" aria-label={item.title}>
              <button
                type="button"
                aria-pressed={answers[i] === "sim"}
                onClick={() => setAnswers((a) => ({ ...a, [i]: "sim" }))}
                className={choiceBtn(answers[i] === "sim")}
              >
                Sim
              </button>
              <button
                type="button"
                aria-pressed={answers[i] === "nao"}
                onClick={() => setAnswers((a) => ({ ...a, [i]: "nao" }))}
                className={choiceBtn(answers[i] === "nao")}
              >
                Não
              </button>
            </div>
          </li>
        ))}
      </ul>

      {recommendation ? (
        <div className="mt-4 rounded-2xl bg-black p-5 text-white" aria-live="polite">
          <p className="flex items-center gap-2 font-semibold">
            {recommendation.kind === "vitrine" ? <ShoppingBag size={18} /> : <CalendarCheck size={18} />}
            {recommendation.title}
          </p>
          <p className="mt-2 text-sm text-white/75">{recommendation.text}</p>
          {missing.length > 0 && (
            <p className="mt-2 text-sm text-white/75">
              No checklist, faltou: {missing.map((m) => m.title.toLowerCase()).join("; ")}. A Garcia Digital
              monta o que falta para você.
            </p>
          )}
          <a
            href={demoHref}
            className="mt-4 inline-flex h-11 items-center gap-2 rounded-md bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-dark"
          >
            {recommendation.cta} <ArrowRight size={16} />
          </a>
        </div>
      ) : (
        <p className="mt-4 text-sm text-ink-soft">
          Responda as 2 perguntas do perfil acima para ver a recomendação do degrau certo para o seu negócio.
        </p>
      )}
    </div>
  );
}
