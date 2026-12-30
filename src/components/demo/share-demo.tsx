"use client";

// Item 10: compartilhar a demonstração no WhatsApp — usa o compartilhamento
// do aparelho quando houver; senão, abre o wa.me com texto pronto. O link
// preserva ?o= (canal) e segmento/empresa quando presentes.

import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import type { DemoSegmento } from "./demo-segments";

export function ShareDemo({
  empresa,
  channel,
  segmento,
}: {
  empresa?: string;
  channel?: string | null;
  segmento?: DemoSegmento | null;
}) {
  const [copied, setCopied] = useState(false);

  function demoUrl(): string {
    const params = new URLSearchParams();
    if (empresa) params.set("empresa", empresa);
    if (segmento) params.set("segmento", segmento);
    if (channel) params.set("o", channel);
    const qs = params.toString();
    return `${window.location.origin}/demonstracao${qs ? `?${qs}` : ""}`;
  }

  function shareText(url: string): string {
    return `Olha essa demonstração da Garcia Digital: dá para testar vitrine com pedido no WhatsApp, agendamento e mais, direto no celular: ${url}`;
  }

  async function share() {
    const url = demoUrl();
    const text = shareText(url);
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title: "Demonstração Garcia Digital", text, url });
        return;
      } catch (err) {
        // Cancelou no aparelho: não abre o WhatsApp por cima.
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noreferrer");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(demoUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // sem permissão de área de transferência: o botão de compartilhar resolve
    }
  }

  return (
    <section aria-labelledby="compartilhar-titulo" className="mt-8 rounded-2xl border border-line bg-white p-4 text-center shadow-sm">
      <h2 id="compartilhar-titulo" className="text-base font-semibold">
        Conhece alguém que vende pelo WhatsApp?
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        Mande esta demonstração para a pessoa testar no celular dela.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={share}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-green-600 text-sm font-semibold text-white"
        >
          <Share2 size={17} aria-hidden /> Compartilhar no WhatsApp
        </button>
        <button
          type="button"
          onClick={copy}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold"
        >
          {copied ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}
          {copied ? "Copiado!" : "Copiar link"}
        </button>
      </div>
    </section>
  );
}
