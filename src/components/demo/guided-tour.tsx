"use client";

// Item 5: tour guiado de 3 toques. Não bloqueia o uso (é um cartão acima
// das abas), dá para pular/fechar e não repete para quem já viu.

import { useEffect, useState } from "react";
import { ArrowRight, MousePointerClick, Sparkles, X } from "lucide-react";

const STORAGE_KEY = "garcia-demo-tour-v1";

const STEPS = [
  {
    title: "1. Escolha uma aba",
    text: "Vitrine, agendamento, loja… toque na que combina com o seu negócio.",
    action: "Entendi",
  },
  {
    title: "2. Teste como cliente",
    text: "Monte um pedido, agende um horário — do jeitinho que o seu cliente faria no celular dele.",
    action: "Vou testar",
  },
  {
    title: "3. Peça a sua prévia",
    text: "Gostou? Peça a prévia com o nome do seu negócio ou fale com a Garcia Digital.",
    action: "Quero minha prévia",
  },
] as const;

export function GuidedTour({ onStepChange }: { onStepChange?: (step: number | null) => void }) {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(STORAGE_KEY)) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  useEffect(() => {
    onStepChange?.(visible ? step : null);
  }, [visible, step, onStepChange]);

  function finish() {
    try {
      window.localStorage.setItem(STORAGE_KEY, "visto");
    } catch {
      // sem localStorage, só fecha nesta visita
    }
    setVisible(false);
  }

  function next() {
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    finish();
    document.getElementById("quero-previa")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (!visible) return null;
  const current = STEPS[step];

  return (
    <div className="mb-3 rounded-2xl border border-accent/40 bg-accent-tint p-4" role="region" aria-label="Tour guiado da demonstração">
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-bold text-accent-dark">
          <MousePointerClick size={16} aria-hidden /> {current.title}
        </p>
        <button
          type="button"
          onClick={finish}
          aria-label="Fechar tour"
          className="grid size-7 shrink-0 place-items-center rounded-lg text-ink-soft hover:bg-white"
        >
          <X size={16} />
        </button>
      </div>
      <p className="mt-1 text-sm text-ink-soft">{current.text}</p>
      <div className="mt-3 flex items-center gap-2">
        <span className="flex gap-1" aria-hidden>
          {STEPS.map((s, i) => (
            <span key={s.title} className={`size-2 rounded-full ${i === step ? "bg-accent" : "bg-accent/30"}`} />
          ))}
        </span>
        <span className="sr-only">
          Passo {step + 1} de {STEPS.length}
        </span>
        <button
          type="button"
          onClick={finish}
          className="ml-auto rounded-lg px-3 py-2 text-sm font-semibold text-ink-soft"
        >
          Pular
        </button>
        <button
          type="button"
          onClick={next}
          className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-dark"
        >
          {step === STEPS.length - 1 ? <Sparkles size={15} aria-hidden /> : null}
          {current.action}
          {step < STEPS.length - 1 ? <ArrowRight size={15} aria-hidden /> : null}
        </button>
      </div>
    </div>
  );
}
