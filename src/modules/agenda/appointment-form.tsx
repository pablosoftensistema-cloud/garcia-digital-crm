"use client";

import { useActionState, useEffect, useRef } from "react";
import { createAppointment } from "./actions";
import { APPT_KINDS } from "./constants";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

export function AppointmentForm({
  clients, team, me,
}: { clients: { id: string; name: string }[]; team: { id: string; full_name: string }[]; me: string }) {
  const [state, action, pending] = useActionState(createAppointment, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);

  return (
    <Card className="h-fit p-6">
      <h2 className="mb-4 font-semibold">Novo compromisso</h2>
      <form ref={ref} action={action} className="space-y-3">
        <Field label="Título"><Input name="title" required placeholder="Ex.: Reunião de proposta" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tipo">
            <Select name="kind" defaultValue="meeting">
              {APPT_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </Select>
          </Field>
          <Field label="Data e hora"><Input name="starts_at" type="datetime-local" required /></Field>
        </div>
        <Field label="Cliente (opcional)">
          <Select name="client_id" defaultValue="">
            <option value="">Nenhum</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Responsável">
          <Select name="owner_id" defaultValue={me}>
            {team.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </Select>
        </Field>
        <Field label="Observações"><Textarea name="notes" className="min-h-16" /></Field>
        {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar compromisso"}</Button>
      </form>
    </Card>
  );
}
