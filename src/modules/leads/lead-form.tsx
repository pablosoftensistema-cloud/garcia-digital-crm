"use client";

import { useActionState } from "react";
import Link from "next/link";
import { saveLead } from "./actions";
import { STAGES, SOURCES } from "./constants";
import { CHANNELS, channelLabel } from "@/lib/channel";
import { LOSS_REASONS } from "@/lib/crm-forte";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/card";
import type { Lead } from "@/types/database";

export function LeadForm({ lead, staff }: { lead?: Lead; staff: { id: string; full_name: string }[] }) {
  const [state, action, pending] = useActionState(saveLead.bind(null, lead?.id ?? null), undefined);

  return (
    <form action={action} className="space-y-6">
      <Card className="grid gap-4 p-6 md:grid-cols-2">
        <Field label="Nome do contato">
          <Input name="name" required defaultValue={lead?.name} />
        </Field>
        <Field label="Empresa">
          <Input name="company" defaultValue={lead?.company ?? ""} />
        </Field>
        <Field label="Ramo da empresa">
          <Input name="business_segment" defaultValue={lead?.business_segment ?? ""} placeholder="Ex.: clínica, restaurante, loja" />
        </Field>
        <Field label="Nome do proprietário">
          <Input name="proprietor_name" defaultValue={lead?.proprietor_name ?? ""} />
        </Field>
        <Field label="E-mail">
          <Input name="email" type="email" defaultValue={lead?.email ?? ""} />
        </Field>
        <Field label="Telefone">
          <Input name="phone" defaultValue={lead?.phone ?? ""} />
        </Field>
        <Field label="Origem do contato">
          <Select name="source" defaultValue={lead?.source ?? ""}>
            <option value="">Não informada</option>
            {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
            {lead?.source && !SOURCES.includes(lead.source) && (
              <option value={lead.source}>{lead.source}</option>
            )}
          </Select>
        </Field>
        <Field label="Canal (ranking do painel)" hint="Automático pela origem; ajuste só se souber o canal certo.">
          <Select name="channel" defaultValue={lead?.channel ?? ""}>
            <option value="">Automático pela origem</option>
            {CHANNELS.map((c) => <option key={c} value={c}>{channelLabel(c)}</option>)}
          </Select>
        </Field>
        <Field label="Responsável">
          <Select name="owner_id" defaultValue={lead?.owner_id ?? ""}>
            <option value="">Sem responsável</option>
            {staff.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </Select>
        </Field>
        <Field label="Estágio">
          <Select name="stage" defaultValue={lead?.stage ?? "new"}>
            {STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </Field>
        <Field label="Valor estimado (R$)" hint="Exemplo: 2500,00">
          <Input name="estimated_value" inputMode="decimal"
            defaultValue={lead?.estimated_value != null ? String(lead.estimated_value).replace(".", ",") : ""} />
        </Field>
        <Field label="Motivo da perda" hint="Obrigatório se o estágio for Perdido.">
          <Select name="loss_reason" defaultValue={lead?.loss_reason ?? ""}>
            <option value="">Não se aplica</option>
            {LOSS_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </Select>
        </Field>
        <Field label="Detalhe da perda">
          <Input name="loss_detail" defaultValue={lead?.loss_detail ?? ""} placeholder="Ex.: fechou com a agência X por metade do preço" />
        </Field>
        <Field label="Observações" className="md:col-span-2">
          <Textarea name="notes" defaultValue={lead?.notes ?? ""} />
        </Field>
      </Card>

      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar lead"}</Button>
        <Link href={lead ? `/leads/${lead.id}` : "/leads"} className={linkButtonClass("outline")}>Cancelar</Link>
      </div>
    </form>
  );
}
