"use client";

import { useRef, useState } from "react";
import { Volume2, Square } from "lucide-react";

const WELCOME =
  "Olá! Eu sou a Fabrisia, assistente virtual da Garcia Digital. " +
  "Aqui você conhece nossos sites, lojas virtuais, agendamento online e o Garcia CRM. " +
  "Toque em falar comigo, conte o que o seu negócio precisa e eu monto o prompt do seu projeto. " +
  "Se preferir, reserve quinze minutos com o Pablo ou chame no WhatsApp. Vai ser um prazer ajudar você!";

/**
 * Item 13: Fabrisia apresenta a página em áudio, com a mesma voz pública.
 * Sem autoplay (regra dos navegadores): só toca quando o visitante clica.
 * Sem voz de robô de reserva: se a voz oficial falhar, avisa para tentar de novo.
 */
export function ListenPresentation({ className = "" }: { className?: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "error">("idle");

  async function toggle() {
    if (state === "playing") {
      audioRef.current?.pause();
      setState("idle");
      return;
    }
    setState("loading");
    try {
      const res = await fetch("/api/fabrisia/publico/voz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: WELCOME }),
      });
      if (!res.ok || !(res.headers.get("content-type") ?? "").includes("audio")) throw new Error("voz");
      const url = URL.createObjectURL(await res.blob());
      const audio = audioRef.current ?? (audioRef.current = new Audio());
      audio.src = url;
      audio.onended = () => setState("idle");
      await audio.play();
      setState("playing");
    } catch {
      setState("error");
    }
  }

  return (
    <span className="inline-flex flex-col items-center gap-1">
      <button type="button" onClick={toggle} disabled={state === "loading"} className={className}>
        {state === "playing" ? <Square size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}
        {state === "loading" ? "Preparando a voz…" : state === "playing" ? "Parar" : "Ouvir apresentação"}
      </button>
      {state === "error" && (
        <span className="text-xs text-amber-300">A voz não respondeu agora. Toque de novo para tentar.</span>
      )}
    </span>
  );
}
