"use client";

import { useActionState } from "react";
import Link from "next/link";
import { saveClient } from "./actions";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/card";
import type { Client } from "@/types/database";

export function ClientForm({ client }: { client?: Client }) {
  const [state, action, pending] = useActionState(saveClient.bind(null, client?.id ?? null), undefined);

  return (
    <form action={action} className="space-y-6">
      <Card className="grid gap-4 p-6 md:grid-cols-2">
        <Field label="Tipo">
          <Select name="type" defaultValue={client?.type ?? "pj"}>
            <option value="pj">Pessoa jurídica</option>
            <option value="pf">Pessoa física</option>
          </Select>
        </Field>
        <Field label="Situação">
          <Select name="status" defaultValue={client?.status ?? "active"}>
            <option value="active">Ativo</option>
            <option value="inactive">Inativo</option>
          </Select>
        </Field>
        <Field label="Nome ou razão social" className="md:col-span-2">
          <Input name="name" required defaultValue={client?.name} />
        </Field>
        <Field label="CPF ou CNPJ">
          <Input name="document" defaultValue={client?.document ?? ""} inputMode="numeric" />
        </Field>
        <Field label="Telefone">
          <Input name="phone" defaultValue={client?.phone ?? ""} />
        </Field>
        <Field label="E-mail" className="md:col-span-2">
          <Input name="email" type="email" defaultValue={client?.email ?? ""} />
        </Field>
        <Field label="Data de nascimento (opcional)" hint="Para a mensagem de aniversário, com autorização.">
          <Input name="birth_date" type="date" defaultValue={client?.birth_date ?? ""} />
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" name="birthday_opt_in" defaultChecked={!!client?.birthday_opt_in} className="size-4 accent-accent" />
          Cliente autorizou mensagem de aniversário
        </label>
      </Card>

      <Card className="grid gap-4 p-6 md:grid-cols-6">
        <Field label="CEP" className="md:col-span-2"><Input name="zip" defaultValue={client?.zip ?? ""} /></Field>
        <Field label="Rua" className="md:col-span-3"><Input name="street" defaultValue={client?.street ?? ""} /></Field>
        <Field label="Número"><Input name="number" defaultValue={client?.number ?? ""} /></Field>
        <Field label="Complemento" className="md:col-span-2"><Input name="complement" defaultValue={client?.complement ?? ""} /></Field>
        <Field label="Bairro" className="md:col-span-2"><Input name="district" defaultValue={client?.district ?? ""} /></Field>
        <Field label="Cidade" className="md:col-span-1"><Input name="city" defaultValue={client?.city ?? ""} /></Field>
        <Field label="UF"><Input name="state" maxLength={2} defaultValue={client?.state ?? ""} /></Field>
      </Card>

      <Card className="p-6">
        <Field label="Observações">
          <Textarea name="notes" defaultValue={client?.notes ?? ""} />
        </Field>
      </Card>

      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar cliente"}</Button>
        <Link href={client ? `/clients/${client.id}` : "/clients"} className={linkButtonClass("outline")}>Cancelar</Link>
      </div>
    </form>
  );
}
