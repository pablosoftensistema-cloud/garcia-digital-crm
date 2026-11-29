"use client";

import { useActionState } from "react";
import Link from "next/link";
import { saveContract } from "./actions";
import { CONTRACT_STATUS } from "./constants";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

type Contract = {
  id: string; client_id: string; title: string; description: string | null;
  monthly_value: number; setup_value: number; recurring: boolean;
  start_date: string | null; end_date: string | null; status: string;
};

const money = (n?: number) => (n ? String(n).replace(".", ",") : "");

export function ContractForm({
  contract, clients, defaultClient,
}: { contract?: Contract; clients: { id: string; name: string }[]; defaultClient?: string }) {
  const [state, action, pending] = useActionState(saveContract.bind(null, contract?.id ?? null), undefined);

  return (
    <form action={action} className="space-y-6">
      <Card className="grid gap-4 p-6 md:grid-cols-2">
        <Field label="Cliente" className="md:col-span-2">
          <Select name="client_id" required defaultValue={contract?.client_id ?? defaultClient ?? ""}>
            <option value="" disabled>Escolha o cliente</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Serviço contratado" className="md:col-span-2">
          <Input name="title" required defaultValue={contract?.title} placeholder="Ex.: Gestão de tráfego pago" />
        </Field>
        <Field label="Valor mensal (R$)" hint="Exemplo: 1500,00">
          <Input name="monthly_value" inputMode="decimal" defaultValue={money(contract?.monthly_value)} />
        </Field>
        <Field label="Taxa de implantação (R$)">
          <Input name="setup_value" inputMode="decimal" defaultValue={money(contract?.setup_value)} />
        </Field>
        <Field label="Início da vigência">
          <Input name="start_date" type="date" defaultValue={contract?.start_date ?? ""} />
        </Field>
        <Field label="Fim da vigência" hint="Deixe em branco se não houver data de término.">
          <Input name="end_date" type="date" defaultValue={contract?.end_date ?? ""} />
        </Field>
        <Field label="Situação">
          <Select name="status" defaultValue={contract?.status ?? "draft"}>
            {CONTRACT_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" name="recurring" defaultChecked={contract?.recurring ?? true} className="size-4 accent-accent" />
          Cobrança recorrente (entra na receita mensal)
        </label>
        <Field label="Condições comerciais" className="md:col-span-2">
          <Textarea name="description" defaultValue={contract?.description ?? ""} />
        </Field>
      </Card>

      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar contrato"}</Button>
        <Link href={contract ? `/contracts/${contract.id}` : "/contracts"} className={linkButtonClass("outline")}>Cancelar</Link>
      </div>
    </form>
  );
}
