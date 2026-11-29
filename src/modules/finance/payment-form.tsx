"use client";

import { useActionState } from "react";
import Link from "next/link";
import { savePayment } from "./actions";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

export function PaymentForm({ clients }: { clients: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(savePayment, undefined);
  return (
    <form action={action} className="space-y-6">
      <Card className="grid gap-4 p-6 md:grid-cols-2">
        <Field label="Cliente" className="md:col-span-2">
          <Select name="client_id" required defaultValue="">
            <option value="" disabled>Escolha o cliente</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Descrição" className="md:col-span-2">
          <Input name="description" placeholder="Ex.: Serviço avulso de criação de logotipo" />
        </Field>
        <Field label="Valor (R$)" hint="Exemplo: 800,00"><Input name="amount" inputMode="decimal" required /></Field>
        <Field label="Vencimento"><Input name="due_date" type="date" required /></Field>
      </Card>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar cobrança"}</Button>
        <Link href="/finance" className={linkButtonClass("outline")}>Cancelar</Link>
      </div>
    </form>
  );
}
