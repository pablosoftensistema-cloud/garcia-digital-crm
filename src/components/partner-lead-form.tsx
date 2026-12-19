"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, MessageCircle } from "lucide-react";

/**
 * Formulário da página do parceiro (item 99): registra a visita anônima
 * uma vez por sessão e, com consentimento, transforma o contato em
 * lead da Garcia Digital vinculado ao parceiro.
 */
export function PartnerLeadForm({ code, partnerName }: { code: string; partnerName: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [wa, setWa] = useState<string | null>(null);

  useEffect(() => {
    try {
      const key = `parceiro-visita:${code}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
      fetch("/api/parceiro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "visita", code }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // contador nunca pode quebrar a página
    }
  }, [code]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/parceiro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "lead",
          code,
          name: fd.get("name"),
          phone: fd.get("phone"),
          message: fd.get("message"),
          consent: fd.get("consent") === "on",
          contact_ref: fd.get("contact_ref"),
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
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] text-sm font-semibold text-white">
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
        <label htmlFor="parceiro-name" className="mb-1 block text-sm font-medium">Seu nome</label>
        <input id="parceiro-name" name="name" required autoComplete="name" className={input} />
      </div>
      <div>
        <label htmlFor="parceiro-phone" className="mb-1 block text-sm font-medium">WhatsApp (com DDD)</label>
        <input id="parceiro-phone" name="phone" required inputMode="tel" autoComplete="tel" placeholder="(17) 99999-9999" className={input} />
      </div>
      <div>
        <label htmlFor="parceiro-message" className="mb-1 block text-sm font-medium">O que você precisa? (opcional)</label>
        <textarea id="parceiro-message" name="message" rows={3} className={`${input} h-auto py-2`}
          placeholder="Ex.: site para a minha loja, agendamento online…" />
      </div>
      <label className="flex items-start gap-2 text-xs text-ink-soft">
        <input type="checkbox" name="consent" required className="mt-0.5 size-4 accent-emerald-600" />
        Autorizo a Garcia Digital a entrar em contato comigo pelo WhatsApp informado.
        Sei que cheguei por indicação de {partnerName}.
      </label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" disabled={state === "sending"}
        className="h-12 w-full rounded-xl bg-accent text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-50">
        {state === "sending" ? "Enviando…" : "Quero conhecer a Garcia Digital"}
      </button>
      <p className="text-center text-xs text-ink-mute">Usamos seus dados apenas para retornar o seu contato.</p>
    </form>
  );
}
