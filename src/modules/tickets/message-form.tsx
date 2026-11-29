"use client";

import { useActionState, useEffect, useRef } from "react";
import { addMessage } from "./actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";

export function MessageForm({ ticketId, allowInternal }: { ticketId: string; allowInternal: boolean }) {
  const [state, action, pending] = useActionState(addMessage.bind(null, ticketId), undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);

  return (
    <form ref={ref} action={action} className="space-y-3">
      <Textarea name="body" required placeholder="Escreva uma resposta..." />
      {allowInternal && (
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" name="internal" className="size-4 accent-accent" />
          Nota interna (o cliente não vê)
        </label>
      )}
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Enviando..." : "Enviar"}</Button>
    </form>
  );
}
