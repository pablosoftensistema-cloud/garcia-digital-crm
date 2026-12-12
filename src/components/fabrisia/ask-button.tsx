"use client";

import { MessageCircle } from "lucide-react";

/** Botão que abre a Fabrisia já com a pergunta certa enviada. */
export function AskFabrisiaButton({
  question,
  label,
  className = "",
}: {
  question: string;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent("fabrisia:ask", { detail: question }))}
      className={className}
    >
      <MessageCircle size={16} aria-hidden /> {label}
    </button>
  );
}
