"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyButton({ text, label = "Copiar", variant = "outline" }: { text: string; label?: string; variant?: "outline" | "primary" | "ghost" }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant={variant}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          window.prompt("Copie o texto abaixo:", text);
        }
      }}
    >
      {done ? <><Check size={15} /> Copiado</> : <><Copy size={15} /> {label}</>}
    </Button>
  );
}
