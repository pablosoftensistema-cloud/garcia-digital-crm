"use client";

import { useEffect, useState } from "react";
import { Download, Share } from "lucide-react";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Mostra "Instalar app" no Android/Chrome e a instrução no iPhone. Some quando já está instalado. */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [installed, setInstalled] = useState(true); // começa true para não piscar

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    setIsIos(/iphone|ipad|ipod/i.test(navigator.userAgent));

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (installed) return null;

  if (deferred) {
    return (
      <button
        type="button"
        onClick={async () => {
          await deferred.prompt();
          await deferred.userChoice;
          setDeferred(null);
        }}
        className="flex w-full items-center gap-3 rounded-xl bg-accent px-4 py-3 text-left text-sm font-medium text-white active:opacity-90"
      >
        <Download size={18} /> Instalar o app no celular
      </button>
    );
  }

  if (isIos) {
    return (
      <p className="flex items-start gap-3 rounded-xl bg-accent-tint px-4 py-3 text-sm text-accent-dark">
        <Share size={18} className="mt-0.5 shrink-0" />
        <span>Para instalar: toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.</span>
      </p>
    );
  }

  return null;
}
