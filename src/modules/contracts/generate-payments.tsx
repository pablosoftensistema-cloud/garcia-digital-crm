"use client";

import { useActionState } from "react";
import { generatePayments } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export function GeneratePayments({ contractId, hasSetup }: { contractId: string; hasSetup: boolean }) {
  const [state, action, pending] = useActionState(generatePayments.bind(null, contractId), undefined);
  return (
    <form action={action} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Meses"><Input name="months" type="number" min={1} max={36} defaultValue={12} required /></Field>
        <Field label="1º vencimento"><Input name="first_due" type="date" required /></Field>
      </div>
      {hasSetup && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="include_setup" className="size-4 accent-accent" /> Incluir taxa de implantação
        </label>
      )}
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "Gerando..." : "Gerar cobranças"}</Button>
    </form>
  );
}
