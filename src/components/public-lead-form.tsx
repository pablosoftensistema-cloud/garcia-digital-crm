"use client";

import { useState, type ReactNode } from "react";
import { CheckCircle2, MessageCircle } from "lucide-react";

/**
 * Formulário público de captação (checklist item 7 e modo feira item 94):
 * nome + WhatsApp com consentimento, honeypot contra robôs. Ao enviar,
 * mostra o conteúdo liberado (children) e o botão de WhatsApp quando houver.
 */
export function PublicLeadForm({
  origin,
  interest,
  submitLabel,
  children,
}: {
  origin: "checklist" | "feira";
  interest: string;
  submitLabel: string;
  children?: ReactNode;
}) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [wa, setWa] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/captacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"),
          phone: fd.get("phone"),
          consent: fd.get("consent") === "on",
          contact_ref: fd.get("contact_ref"),
          origin,
          interest,
          // Item 92: canal ?o= da URL acompanha o lead
          channel: new URLSearchParams(window.location.search).get("o"),
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: string; wa?: string | null; error?: string } | null;
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "Não foi possível enviar agora. Tente de novo.");
      setWa(data.wa ?? null);
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível enviar agora. Tente de novo.");
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <div className="space-y-4">
        <p className="flex items-center gap-2 rounded-md bg-accent-tint p-4 text-sm font-medium text-accent-dark">
          <CheckCircle2 size={18} /> Recebido! A Garcia Digital vai entrar em contato com você.
        </p>
        {children}
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] text-sm font-semibold text-white">
            <MessageCircle size={18} /> Falar agora no WhatsApp
          </a>
        )}
      </div>
    );
  }

  const input = "h-11 w-full rounded-md border border-line bg-white px-3 text-sm outline-none focus:border-accent";
  return (
    <form onSubmit={onSubmit} className="space-y-3 text-left">
      <input name="contact_ref" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div>
        <label htmlFor="plf-name" className="mb-1 block text-sm font-medium">Seu nome</label>
        <input id="plf-name" name="name" required autoComplete="name" className={input} />
      </div>
      <div>
        <label htmlFor="plf-phone" className="mb-1 block text-sm font-medium">WhatsApp (com DDD)</label>
        <input id="plf-phone" name="phone" required inputMode="tel" autoComplete="tel" placeholder="(17) 99999-9999" className={input} />
      </div>
      <label className="flex items-start gap-2 text-xs text-ink-soft">
        <input type="checkbox" name="consent" required className="mt-0.5 size-4 accent-emerald-600" />
        Autorizo a Garcia Digital a entrar em contato comigo pelo WhatsApp informado.
      </label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" disabled={state === "sending"} className="h-12 w-full rounded-xl bg-accent text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-50">
        {state === "sending" ? "Enviando…" : submitLabel}
      </button>
      <p className="text-center text-xs text-ink-mute">Usamos seus dados apenas para retornar o seu contato.</p>
    </form>
  );
}
