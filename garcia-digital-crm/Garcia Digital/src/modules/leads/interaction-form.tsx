"use client";

import { useActionState, useEffect, useRef } from "react";
import { addInteraction } from "./actions";
import { KINDS } from "./constants";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";

export function InteractionForm({ leadId }: { leadId: string }) {
  const [state, action, pending] = useActionState(addInteraction.bind(null, leadId), undefined);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={action} className="space-y-3">
      <Select name="kind" defaultValue="note" aria-label="Tipo de contato" className="max-w-48">
        {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
      </Select>
      <Textarea name="summary" placeholder="O que foi conversado ou combinado?" required />
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Registrando..." : "Registrar contato"}</Button>
    </form>
  );
}
