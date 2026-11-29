"use client";

import { useActionState, useState } from "react";
import { approveQuote } from "./actions";
import { PAYMENT_METHODS } from "@/lib/form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";

export function ApproveForm({ quoteId, hasOneTime }: { quoteId: string; hasOneTime: boolean }) {
  const [state, action, pending] = useActionState(approveQuote.bind(null, quoteId), undefined);
  const [method, setMethod] = useState("pix");
  return (
    <form action={action} className="space-y-3">
      <Field label="Forma de pagamento">
        <Select name="method" value={method} onChange={(e) => setMethod(e.target.value)}>
          {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </Select>
      </Field>
      {method === "card" && (
        <Field label="Parcelas"><Input name="installments" type="number" min={1} max={12} defaultValue={1} /></Field>
      )}
      {hasOneTime && method !== "card" && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="received" className="size-4 accent-accent" /> Pagamento já recebido
        </label>
      )}
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Aprovando..." : "Aprovar orçamento"}</Button>
    </form>
  );
}
