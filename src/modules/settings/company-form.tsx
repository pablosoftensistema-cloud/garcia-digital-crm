"use client";

import { useActionState } from "react";
import { saveCompany } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

type Company = Record<string, string | null>;

export function CompanyForm({ company }: { company: Company }) {
  const [state, action, pending] = useActionState(saveCompany, undefined);
  const v = (k: string) => company[k] ?? "";
  return (
    <form action={action} className="space-y-6">
      <Card className="grid gap-4 p-6 md:grid-cols-2">
        <Field label="Nome fantasia"><Input name="trade_name" defaultValue={v("trade_name")} /></Field>
        <Field label="Razão social"><Input name="legal_name" defaultValue={v("legal_name")} /></Field>
        <Field label="CNPJ"><Input name="cnpj" defaultValue={v("cnpj")} placeholder="00.000.000/0000-00" /></Field>
        <Field label="Chave Pix" hint="Aparece nos orçamentos e gera o Pix copia e cola e o QR no Financeiro (nome e cidade do recebedor ficam lá)."><Input name="pix_key" defaultValue={v("pix_key")} /></Field>
        <Field label="Endereço" className="md:col-span-2"><Input name="address" defaultValue={v("address")} /></Field>
        <Field label="Cidade"><Input name="city" defaultValue={v("city")} /></Field>
        <Field label="UF"><Input name="state" maxLength={2} defaultValue={v("state")} /></Field>
        <Field label="E-mail"><Input name="email" type="email" defaultValue={v("email")} /></Field>
        <Field label="Telefone / WhatsApp"><Input name="phone" defaultValue={v("phone")} /></Field>
      </Card>

      <Card className="grid gap-4 p-6 md:grid-cols-2">
        <h2 className="font-semibold md:col-span-2">Quem assina os contratos</h2>
        <Field label="Nome do representante"><Input name="representative_name" defaultValue={v("representative_name")} /></Field>
        <Field label="CPF do representante"><Input name="representative_document" defaultValue={v("representative_document")} /></Field>
        <Field label="Cargo do representante"><Input name="representative_role" defaultValue={v("representative_role")} /></Field>
        <Field label="Nome do segundo representante (CEO)"><Input name="representative2_name" defaultValue={v("representative2_name")} placeholder="Ex.: Leticia Sicutti" /></Field>
        <Field label="CPF do segundo representante"><Input name="representative2_document" defaultValue={v("representative2_document")} /></Field>
        <Field label="Cargo do segundo representante"><Input name="representative2_role" defaultValue={v("representative2_role")} placeholder="Ex.: CEO" /></Field>
        <Field label="Cidade do foro" hint="Cidade que resolve eventuais disputas do contrato."><Input name="court_city" defaultValue={v("court_city")} /></Field>
      </Card>

      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar dados da empresa"}</Button>
    </form>
  );
}
