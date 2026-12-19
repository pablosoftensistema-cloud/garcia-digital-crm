"use client";

import { useEffect, useState } from "react";

/**
 * Remarketing (item 98) — desligado por padrão em três camadas:
 * 1. o servidor só entrega o ID se o admin ligou o remarketing e
 *    cadastrou o ID (migration 0017, public_growth);
 * 2. sem ID, este componente não renderiza nada, nem o aviso;
 * 3. com ID, nenhum script de pixel carrega antes do visitante
 *    aceitar no aviso de consentimento. Recusar não carrega nada e
 *    a escolha fica guardada no navegador.
 * Só dispara PageView: nenhum dado pessoal é enviado.
 */
const CONSENT_KEY = "gd-consentimento-remarketing";

function loadMetaPixel(id: string) {
  const w = window as unknown as { fbq?: (...args: unknown[]) => void };
  if (w.fbq) return;
  const queue: unknown[][] = [];
  const fbq = Object.assign((...args: unknown[]) => queue.push(args), { queue });
  w.fbq = fbq;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  fbq("init", id);
  fbq("track", "PageView");
}

function loadGoogleAds(id: string) {
  const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
  if (w.gtag) return;
  w.dataLayer = w.dataLayer ?? [];
  w.gtag = (...args: unknown[]) => w.dataLayer!.push(args);
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
  w.gtag("js", new Date());
  w.gtag("config", id);
}

export function Remarketing({
  metaPixelId,
  googleAdsId,
}: {
  metaPixelId?: string | null;
  googleAdsId?: string | null;
}) {
  const [choice, setChoice] = useState<"pending" | "accepted" | "refused" | "unknown">("unknown");
  const hasId = Boolean(metaPixelId || googleAdsId);

  useEffect(() => {
    if (!hasId) return;
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      setChoice(saved === "accepted" || saved === "refused" ? saved : "pending");
    } catch {
      setChoice("pending");
    }
  }, [hasId]);

  useEffect(() => {
    if (choice !== "accepted") return;
    if (metaPixelId) loadMetaPixel(metaPixelId);
    if (googleAdsId) loadGoogleAds(googleAdsId);
  }, [choice, metaPixelId, googleAdsId]);

  if (!hasId || choice !== "pending") return null;

  const decide = (value: "accepted" | "refused") => {
    try {
      localStorage.setItem(CONSENT_KEY, value);
    } catch {
      // sem armazenamento, vale só para esta visita
    }
    setChoice(value);
  };

  return (
    <div
      role="region"
      aria-label="Aviso de cookies de publicidade"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-xl border border-line bg-white p-4 shadow-lg"
    >
      <p className="text-sm text-ink-soft">
        Usamos cookies de publicidade para mostrar nossos serviços a quem visitou esta página.
        Só ativamos com a sua autorização.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => decide("accepted")}
          className="inline-flex h-10 flex-1 items-center justify-center rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark"
        >
          Aceitar
        </button>
        <button
          type="button"
          onClick={() => decide("refused")}
          className="inline-flex h-10 flex-1 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-semibold hover:bg-paper"
        >
          Recusar
        </button>
      </div>
    </div>
  );
}
