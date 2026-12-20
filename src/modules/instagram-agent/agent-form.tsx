"use client";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { formatBRL } from "@/lib/utils";
import { AGENT_PLANS, ENTRY_FEE, entryInstallment, type AgentPlan } from "@/lib/instagram-agent";
import { createAgent, addReport, type AgentState } from "./actions";

export function CreateAgentForm() {
  const [state, action, pending] = useActionState<AgentState, FormData>(createAgent, undefined);
  const [plan, setPlan] = useState<AgentPlan>("pequena");
  const [fee, setFee] = useState(String(AGENT_PLANS.pequena.fee));
  const [entry, setEntry] = useState("com_entrada");
  const feeNum = Number(fee.replace(",", ".")) || 0;
  return (
    <form action={action} className="grid gap-4 md:grid-cols-2">
      <Field label="Empresa"><Input name="business_name" required placeholder="Ex.: Barbearia do Zé" /></Field>
      <Field label="Instagram do cliente"><Input name="instagram_handle" required placeholder="sem @ — ex.: barbeariadoze" /></Field>
      <Field label="Dono"><Input name="owner_name" placeholder="Nome do dono" /></Field>
      <Field label="WhatsApp do dono"><Input name="owner_whatsapp" placeholder="(17) 99999-9999" /></Field>
      <Field label="Plano">
        <Select name="plan" value={plan} onChange={(e) => { const p = e.target.value as AgentPlan; setPlan(p); setFee(String(AGENT_PLANS[p].fee)); }}>
          {Object.entries(AGENT_PLANS).map(([k, v]) => <option key={k} value={k}>{v.label} — {formatBRL(v.fee)}/mês · {v.detail}</option>)}
        </Select>
      </Field>
      <Field label="Mensalidade (R$)"><Input name="monthly_fee" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} /></Field>
      <fieldset className="md:col-span-2">
        <legend className="mb-2 text-sm font-medium">Entrada de {formatBRL(ENTRY_FEE)} — marque uma opção</legend>
        <label className="mb-2 flex items-start gap-2 text-sm">
          <input type="checkbox" checked={entry === "com_entrada"} onChange={() => setEntry("com_entrada")} className="mt-1" />
          <span><strong>Com entrada:</strong> cliente paga {formatBRL(ENTRY_FEE)} na assinatura + mensalidade normal de {formatBRL(feeNum)}/mês.</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={entry === "sem_entrada"} onChange={() => setEntry("sem_entrada")} className="mt-1" />
          <span><strong>Sem entrada:</strong> {formatBRL(ENTRY_FEE)} divididos em 6x de {formatBRL(entryInstallment)} — 6 primeiras mensalidades de {formatBRL(feeNum + entryInstallment)}, depois {formatBRL(feeNum)}/mês.</span>
        </label>
        <input type="hidden" name="entry_mode" value={entry} />
      </fieldset>
      <Field label="Nome do agente (cliente escolhe)"><Input name="agent_name" placeholder="Ex.: Bia, Rafa…" /></Field>
      <Field label="Voz do agente">
        <Select name="voice"><option value="mulher">Mulher</option><option value="homem">Homem</option></Select>
      </Field>
      <Field label="Jeito de falar"><Input name="tone" placeholder="Simpático, direto, brincalhão…" /></Field>
      <Field label="Horários de publicação"><Input name="post_times" placeholder="Ex.: 10h, 14h e 17h" /></Field>
      <Field label="Início do contrato (mínimo 6 meses)"><Input name="contract_start" type="date" /></Field>
      <Field label="Observações"><Textarea name="notes" placeholder="Produtos, serviços, regras da loja…" /></Field>
      <div className="md:col-span-2 flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Cadastrar cliente do agente"}</Button>
        {state?.error && <span className="text-sm text-danger">{state.error}</span>}
        {state?.ok && <span className="text-sm text-accent-dark">{state.ok}</span>}
      </div>
    </form>
  );
}

export function ReportForm({ agents }: { agents: { id: string; business_name: string }[] }) {
  const [state, action, pending] = useActionState<AgentState, FormData>(addReport, undefined);
  if (agents.length === 0) return <p className="text-sm text-ink-soft">Cadastre um cliente para registrar o relatório diário.</p>;
  return (
    <form action={action} className="grid gap-4 md:grid-cols-2">
      <Field label="Cliente"><Select name="agent_id">{agents.map((a) => <option key={a.id} value={a.id}>{a.business_name}</option>)}</Select></Field>
      <Field label="Posts publicados hoje"><Input name="posts_published" type="number" min="0" defaultValue="0" /></Field>
      <Field label="Respostas dadas hoje"><Input name="replies_done" type="number" min="0" defaultValue="0" /></Field>
      <Field label="Negociações aguardando o dono"><Input name="pending_negotiations" placeholder="Quem chamou e o que quer" /></Field>
      <Field label="Resumo do dia" className="md:col-span-2"><Textarea name="summary" placeholder="Seguidores novos, comentários, o que ficou pendente…" /></Field>
      <div className="md:col-span-2 flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Registrar relatório do dia"}</Button>
        {state?.error && <span className="text-sm text-danger">{state.error}</span>}
        {state?.ok && <span className="text-sm text-accent-dark">{state.ok}</span>}
      </div>
    </form>
  );
}
