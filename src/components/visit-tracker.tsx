"use client";

import { useEffect } from "react";
import { CHANNELS } from "@/lib/channel";

export type VisitPage =
  | "apresentacao"
  | "cartao"
  | "demonstracao"
  | "site-na-hora"
  | "carro-de-som"
  | "comercial-na-hora"
  | "fachada-nova"
  | "checklist"
  | "feira"
  | "agendamento"
  | "contato"
  | "parceiro";

const CHANNEL_SET = new Set<string>(CHANNELS);

/**
 * Contador de visitas: só abrir a página já registra a visita, mesmo sem
 * clicar em nada. Uma vez por sessão do navegador e por página
 * (sessionStorage), para não duplicar em re-render ou voltar à página na
 * mesma sessão; nova sessão conta visita nova. Não coleta dado pessoal,
 * IP nem fingerprint — só a página e o canal ?o= quando houver.
 */
export function VisitTracker({ page }: { page: VisitPage }) {
  useEffect(() => {
    try {
      const key = `visita:${page}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
      const o = new URLSearchParams(window.location.search).get("o");
      const channel = o && CHANNEL_SET.has(o) ? o : null;
      fetch("/api/fabrisia/publico/evento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "visita", detail: page, channel }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Contador nunca pode quebrar a página do cliente.
    }
  }, [page]);

  return null;
}
