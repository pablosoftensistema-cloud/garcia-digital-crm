"use client";

// Formulários do Lote 5 (portal do cliente). A equipe usa na tela
// /portal-clientes; o cliente usa nas páginas do /portal.

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import type { FormState } from "@/lib/form";
import {
  decideApproval, saveAnnouncement, saveApproval, saveBirthday, saveMaintenance,
  saveProject, saveStage, saveTrainingVideo, sendPortalMessage, submitReferral,
  submitSatisfaction,
} from "./actions";
import { PROJECT_STATUS, STAGE_STATUS } from "./constants";

type ClientOption = { id: string; name: string };
type ProjectOption = { id: string; title: string; client_id: string };

function Feedback({ state }: { state: FormState }) {
  return (
    <>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
    </>
  );
}

function useResetOnOk(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return ref;
}

function ClientSelect({ clients, defaultClient }: { clients: ClientOption[]; defaultClient?: string }) {
  return (
    <Field label="Cliente">
      <Select name="client_id" required defaultValue={defaultClient ?? ""}>
        <option value="" disabled>Escolha o cliente</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
    </Field>
  );
}

// ───────── Equipe: projeto e etapas (66) ─────────

export function ProjectForm({ clients, defaultClient }: { clients: ClientOption[]; defaultClient?: string }) {
  const [state, action, pending] = useActionState(saveProject, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 md:grid-cols-2">
      <ClientSelect clients={clients} defaultClient={defaultClient} />
      <Field label="Situação">
        <Select name="status" defaultValue="active">
          {PROJECT_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </Field>
      <Field label="Título do projeto" className="md:col-span-2">
        <Input name="title" required placeholder="Ex.: Site institucional" />
      </Field>
      <Field label="Descrição para o cliente" className="md:col-span-2">
        <Textarea name="description" placeholder="O que está sendo feito, em linguagem simples." />
      </Field>
      <label className="flex items-center gap-2 text-sm md:col-span-2">
        <input type="checkbox" name="visible_to_client" defaultChecked className="size-4 accent-accent" />
        Mostrar este projeto no portal do cliente
      </label>
      <div className="space-y-2 md:col-span-2">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Criando..." : "Criar projeto"}</Button>
      </div>
    </form>
  );
}

export function StageForm({ projectId }: { projectId: string }) {
  const [state, action, pending] = useActionState(saveStage.bind(null, projectId), undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-3 sm:grid-cols-2">
      <Field label="Nova etapa"><Input name="title" required placeholder="Ex.: Layout da página inicial" /></Field>
      <Field label="Situação">
        <Select name="status" defaultValue="pending">
          {STAGE_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </Field>
      <Field label="Previsão (opcional)"><Input name="due_date" type="date" /></Field>
      <Field label="Detalhe para o cliente (opcional)"><Input name="description" /></Field>
      <div className="space-y-2 sm:col-span-2">
        <Feedback state={state} />
        <Button type="submit" variant="outline" disabled={pending}>{pending ? "Adicionando..." : "Adicionar etapa"}</Button>
      </div>
    </form>
  );
}

// ───────── Equipe: aprovação de telas (67) ─────────

export function ApprovalForm({ clients, projects, documents = [], defaultClient }: {
  clients: ClientOption[]; projects: ProjectOption[];
  documents?: { id: string; name: string; client_id: string }[];
  defaultClient?: string;
}) {
  const [state, action, pending] = useActionState(saveApproval, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 md:grid-cols-2">
      <ClientSelect clients={clients} defaultClient={defaultClient} />
      <Field label="Projeto (opcional)">
        <Select name="project_id" defaultValue="">
          <option value="">Sem projeto</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </Select>
      </Field>
      <Field label="O que o cliente vai aprovar" className="md:col-span-2">
        <Input name="title" required placeholder="Ex.: Tela inicial do site" />
      </Field>
      <Field label="Link da tela (https, opcional)" className="md:col-span-2">
        <Input name="preview_url" type="url" placeholder="https://..." />
      </Field>
      <Field label="Ou arquivo já liberado no portal (opcional)" className="md:col-span-2">
        <Select name="document_id" defaultValue="">
          <option value="">Sem arquivo</option>
          {documents.map((d) => (
            <option key={d.id} value={d.id}>{d.name} — {clients.find((c) => c.id === d.client_id)?.name ?? "cliente"}</option>
          ))}
        </Select>
      </Field>
      <Field label="Explicação para o cliente" className="md:col-span-2">
        <Textarea name="description" placeholder="O que olhar e o que a aprovação libera." />
      </Field>
      <div className="space-y-2 md:col-span-2">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Enviando..." : "Enviar para aprovação"}</Button>
      </div>
    </form>
  );
}

/** Cliente aprova ou pede ajustes (67). */
export function ApprovalDecisionForm({ approvalId }: { approvalId: string }) {
  const [state, action, pending] = useActionState(decideApproval.bind(null, approvalId), undefined);
  return (
    <form action={action} className="space-y-3">
      <Field label="Comentário (obrigatório se pedir ajustes)">
        <Textarea name="comment" placeholder="Ex.: trocar a foto principal, ajustar o telefone..." />
      </Field>
      <Feedback state={state} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="approved" disabled={pending}>Aprovar</Button>
        <Button type="submit" name="decision" value="changes_requested" variant="outline" disabled={pending}>
          Pedir ajustes
        </Button>
      </div>
    </form>
  );
}

// ───────── Chat (69) — cliente (clientId null) ou equipe ─────────

export function PortalChatForm({ clientId }: { clientId: string | null }) {
  const [state, action, pending] = useActionState(sendPortalMessage.bind(null, clientId), undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <Textarea name="body" required maxLength={2000} placeholder="Escreva sua mensagem..." aria-label="Mensagem" />
      <Feedback state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Enviando..." : "Enviar mensagem"}</Button>
    </form>
  );
}

// ───────── Cliente: indicação (70) e satisfação (71) ─────────

export function ReferralForm() {
  const [state, action, pending] = useActionState(submitReferral, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Nome de quem você indica"><Input name="referred_name" required /></Field>
      <Field label="WhatsApp da pessoa indicada"><Input name="referred_phone" required inputMode="tel" /></Field>
      <Field label="E-mail (opcional)"><Input name="referred_email" type="email" /></Field>
      <Field label="O que ela precisa? (opcional)"><Input name="notes" placeholder="Ex.: site para a loja dela" /></Field>
      <label className="flex items-start gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="consent" required className="mt-0.5 size-4 accent-accent" />
        A pessoa indicada sabe e concorda que a Garcia Digital entre em contato com ela.
      </label>
      <div className="space-y-2 sm:col-span-2">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Registrando..." : "Registrar indicação"}</Button>
      </div>
    </form>
  );
}

export function SatisfactionForm() {
  const [state, action, pending] = useActionState(submitSatisfaction, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Como você avalia a Garcia Digital?</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="flex cursor-pointer items-center gap-1 rounded-md border border-line bg-white px-3 py-2 text-sm hover:bg-paper">
              <input type="radio" name="rating" value={n} required className="accent-accent" />
              {n} {n === 1 ? "estrela" : "estrelas"}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Comentário (opcional)">
        <Textarea name="comment" placeholder="O que está bom e o que podemos melhorar?" />
      </Field>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="allow_contact" className="mt-0.5 size-4 accent-accent" />
        Podem me chamar para conversar sobre esta avaliação.
      </label>
      <Feedback state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Enviando..." : "Enviar avaliação"}</Button>
    </form>
  );
}

// ───────── Cliente: aniversário na conta (72) ─────────

export function BirthdayForm({ birthDate, optIn }: { birthDate: string | null; optIn: boolean }) {
  const [state, action, pending] = useActionState(saveBirthday, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Data de nascimento" hint="Usada só para a mensagem de aniversário, se você autorizar abaixo.">
        <Input name="birth_date" type="date" defaultValue={birthDate ?? ""} />
      </Field>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="birthday_opt_in" defaultChecked={optIn} className="mt-0.5 size-4 accent-accent" />
        Quero receber uma mensagem de aniversário da Garcia Digital.
      </label>
      <Feedback state={state} />
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "Salvando..." : "Salvar aniversário"}</Button>
    </form>
  );
}

// ───────── Equipe: manutenção (73), mural (74) e vídeos (75) ─────────

export function MaintenanceForm({ clients, defaultClient }: { clients: ClientOption[]; defaultClient?: string }) {
  const [state, action, pending] = useActionState(saveMaintenance, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 md:grid-cols-2">
      <ClientSelect clients={clients} defaultClient={defaultClient} />
      <Field label="Data programada"><Input name="scheduled_date" type="date" required /></Field>
      <Field label="Retorno" className="md:col-span-2">
        <Input name="title" required placeholder="Ex.: Revisão e atualização do site" />
      </Field>
      <Field label="Repetir a cada (meses, opcional)" hint="Ex.: 3 = retorno trimestral. Vazio = uma vez só.">
        <Input name="recurrence_months" type="number" min={1} max={24} />
      </Field>
      <Field label="Detalhe para o cliente (opcional)"><Input name="description" /></Field>
      <div className="space-y-2 md:col-span-2">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Programando..." : "Programar retorno"}</Button>
      </div>
    </form>
  );
}

export function AnnouncementForm() {
  const [state, action, pending] = useActionState(saveAnnouncement, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 md:grid-cols-2">
      <Field label="Título da novidade" className="md:col-span-2"><Input name="title" required /></Field>
      <Field label="Texto" className="md:col-span-2"><Textarea name="body" required /></Field>
      <Field label="Link (https, opcional)"><Input name="link_url" type="url" placeholder="https://..." /></Field>
      <Field label="Texto do link (opcional)"><Input name="link_label" placeholder="Ex.: Ver detalhes" /></Field>
      <Field label="Mostrar até (opcional)"><Input name="expires_at" type="date" /></Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="published" defaultChecked className="size-4 accent-accent" />
        Publicar no mural dos clientes
      </label>
      <div className="space-y-2 md:col-span-2">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar novidade"}</Button>
      </div>
    </form>
  );
}

export function TrainingVideoForm() {
  const [state, action, pending] = useActionState(saveTrainingVideo, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 md:grid-cols-2">
      <Field label="Título do treinamento"><Input name="title" required placeholder="Ex.: Como usar seu painel" /></Field>
      <Field label="Ordem de exibição"><Input name="position" type="number" min={0} max={999} defaultValue={0} /></Field>
      <Field label="Link do vídeo (https)" className="md:col-span-2">
        <Input name="video_url" type="url" required placeholder="https://www.youtube.com/watch?v=..." />
      </Field>
      <Field label="Descrição (opcional)" className="md:col-span-2"><Textarea name="description" /></Field>
      <label className="flex items-center gap-2 text-sm md:col-span-2">
        <input type="checkbox" name="published" defaultChecked className="size-4 accent-accent" />
        Mostrar para os clientes no portal
      </label>
      <div className="space-y-2 md:col-span-2">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar vídeo"}</Button>
      </div>
    </form>
  );
}
