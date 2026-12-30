"use client";

// Item 8: "Quero minha prévia" — formulário curto que cai como lead no CRM
// pelo fluxo público de captação (POST /api/captacao, origin "previa").
// Nome e WhatsApp só vão com consentimento explícito marcado.

import { useState, type FormEvent } from "react";
import { Check, Send, Sparkles } from "lucide-react";
import { DEMO_SEGMENTO_LABELS, type DemoSegmento } from "./demo-segments";

const SEGMENT_OPTIONS: { value: string; label: string }[] = [
  { value: "bolos", label: DEMO_SEGMENTO_LABELS.bolos },
  { value: "beleza", label: DEMO_SEGMENTO_LABELS.beleza },
  { value: "oficina", label: DEMO_SEGMENTO_LABELS.oficina },
  { value: "loja", label: DEMO_SEGMENTO_LABELS.loja },
  { value: "servicos", label: "Serviços / agendamento" },
  { value: "outro", label: "Outro" },
];

const inputClass =
  "h-11 w-full rounded-xl border border-line px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

type Status = "idle" | "sending" | "done" | "error";

export function PreviewForm({
  empresa,
  channel,
  segmento,
}: {
  empresa?: string;
  channel?: string | null;
  segmento?: DemoSegmento | null;
}) {
  const [company, setCompany] = useState(empresa ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [segment, setSegment] = useState<string>(segmento ?? "loja");
  const [consent, setConsent] = useState(false);
  const [contactRef, setContactRef] = useState(""); // honeypot
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  const phoneDigits = phone.replace(/\D/g, "");
  const ready =
    company.trim().length >= 2 && phoneDigits.length >= 10 && phoneDigits.length <= 13 && consent;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || status === "sending") return;
    setStatus("sending");
    setError("");
    const segmentLabel = SEGMENT_OPTIONS.find((o) => o.value === segment)?.label ?? segment;
    try {
      const res = await fetch("/api/captacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || company.trim(),
          phone: phone.trim(),
          company: company.trim(),
          segment,
          consent: true,
          contact_ref: contactRef,
          origin: "previa",
          interest: `Quero minha prévia (${segmentLabel}) — pediu pela demonstração`,
          channel: channel ?? "demonstracao",
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || "Não deu para enviar agora. Tente de novo em instantes.");
      }
      setStatus("done");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Não deu para enviar agora. Tente de novo em instantes.");
    }
  }

  return (
    <section
      id="quero-previa"
      aria-labelledby="quero-previa-titulo"
      className="relative mt-8 scroll-mt-24 rounded-2xl bg-black p-5 text-white shadow-sm"
    >
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/60">
        <Sparkles size={15} aria-hidden /> Prévia com o seu nome
      </p>
      <h2 id="quero-previa-titulo" className="mt-1 text-lg font-semibold">
        Quero minha prévia
      </h2>
      <p className="mt-1 text-sm text-white/70">
        A gente monta uma prévia com o nome do seu negócio (e a sua logo, se tiver) para você ver como fica antes
        de decidir qualquer coisa.
      </p>

      {status === "done" ? (
        <div className="mt-4 rounded-xl bg-white/10 p-4 text-sm" role="status">
          <p className="flex items-center gap-2 font-semibold">
            <Check size={18} aria-hidden /> Pedido recebido!
          </p>
          <p className="mt-1 text-white/80">
            A Garcia Digital vai montar a prévia de <strong>{company.trim()}</strong> e chamar você no WhatsApp que
            você informou. Obrigado!
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div>
            <label className="block text-sm font-semibold" htmlFor="previa-negocio">
              Nome do negócio
            </label>
            <input
              id="previa-negocio"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Ex.: Doceria da Ana"
              autoComplete="organization"
              className={`${inputClass} mt-1 border-white/20 bg-white text-ink`}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold" htmlFor="previa-nome">
              Seu nome <span className="font-normal text-white/60">(opcional)</span>
            </label>
            <input
              id="previa-nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Como podemos te chamar?"
              autoComplete="name"
              className={`${inputClass} mt-1 border-white/20 bg-white text-ink`}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold" htmlFor="previa-whatsapp">
                Seu WhatsApp
              </label>
              <input
                id="previa-whatsapp"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(17) 99999-9999"
                inputMode="tel"
                autoComplete="tel"
                className={`${inputClass} mt-1 border-white/20 bg-white text-ink`}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold" htmlFor="previa-segmento">
                Segmento
              </label>
              <select
                id="previa-segmento"
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                className={`${inputClass} mt-1 border-white/20 bg-white text-ink`}
              >
                {SEGMENT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Honeypot: campo invisível que só robô preenche. */}
          <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
            <label>
              Não preencha
              <input
                value={contactRef}
                onChange={(e) => setContactRef(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
              />
            </label>
          </div>

          <label className="flex items-start gap-2 text-xs leading-relaxed text-white/80">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-[#1F6F5C]"
            />
            <span>
              Autorizo a Garcia Digital a usar meu nome e meu WhatsApp para montar minha prévia e me chamar sobre
              ela. Sem spam e sem compromisso.
            </span>
          </label>

          {status === "error" && (
            <p className="rounded-xl bg-red-500/20 px-3 py-2 text-sm text-red-100" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!ready || status === "sending"}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-40"
          >
            <Send size={16} aria-hidden />
            {status === "sending" ? "Enviando…" : "Pedir minha prévia"}
          </button>
          {!consent && (
            <p className="text-center text-xs text-white/50">
              Marque a autorização acima para a gente poder te chamar no WhatsApp.
            </p>
          )}
        </form>
      )}
    </section>
  );
}
