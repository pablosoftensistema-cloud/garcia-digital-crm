"use client";

import { useActionState } from "react";
import Link from "next/link";
import { createTicket } from "./actions";
import { CATEGORIES, TICKET_PRIORITY } from "./constants";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

export function TicketForm({
  clients, portal = false, defaultClient,
}: { clients?: { id: string; name: string }[]; portal?: boolean; defaultClient?: string }) {
  const [state, action, pending] = useActionState(createTicket, undefined);
  return (
    <form action={action} className="space-y-6">
      <Card className="grid gap-4 p-6 md:grid-cols-2">
        {!portal && (
          <Field label="Cliente" className="md:col-span-2">
            <Select name="client_id" required defaultValue={defaultClient ?? ""}>
              <option value="" disabled>Escolha o cliente</option>
              {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Assunto" className="md:col-span-2"><Input name="title" required /></Field>
        <Field label="Categoria">
          <Select name="category" defaultValue="">
            <option value="">Não informada</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Field>
        {!portal && (
          <Field label="Prioridade">
            <Select name="priority" defaultValue="medium">
              {TICKET_PRIORITY.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Descrição" className="md:col-span-2">
          <Textarea name="description" placeholder="Descreva o que aconteceu ou o que você precisa." />
        </Field>
      </Card>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Abrindo..." : "Abrir chamado"}</Button>
        <Link href={portal ? "/portal" : "/tickets"} className={linkButtonClass("outline")}>Cancelar</Link>
      </div>
    </form>
  );
}
