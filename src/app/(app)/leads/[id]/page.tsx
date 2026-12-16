import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, UserCheck } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { InteractionForm } from "@/modules/leads/interaction-form";
import { DeleteLeadButton } from "@/modules/leads/delete-lead-button";
import { changeStage, convertToClient } from "@/modules/leads/actions";
import { STAGES, stageLabel, kindLabel } from "@/modules/leads/constants";
import { SendPresentation } from "@/modules/leads/send-presentation";
import { getOrigin, isLocalOrigin } from "@/lib/origin";
import { formatBRL, formatDate } from "@/lib/utils";
import type { Interaction, Lead } from "@/types/database";
import { CopyTextButton } from "@/components/copy-text-button";
import { LOSS_REASONS, stageProbabilityLabel, weightedValue } from "@/lib/crm-forte";
import { getLeadTags, getTasksFor, getWhatsappTemplates } from "@/modules/crm-forte/data";
import { LeadTagsPanel, TasksPanel } from "@/modules/crm-forte/panels";
import { LeadAttachmentForm, WhatsappTemplatePicker } from "@/modules/crm-forte/components";
import { deleteLeadAttachment } from "@/modules/crm-forte/actions";
import { Input } from "@/components/ui/field";
import { formatBytes } from "@/lib/utils";

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-ink-mute">{label}</dt>
      <dd className="whitespace-pre-wrap text-sm">{value || "—"}</dd>
    </div>
  );
}

export default async function LeadPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const profile = await requireProfile();
  const { id } = await params;
  const { erro } = await searchParams;
  const supabase = await createClient();

  const [{ data }, { data: history }, { data: staff }] = await Promise.all([
    supabase.from("leads").select("*").eq("id", id).single(),
    supabase.from("interactions").select("id, kind, summary, occurred_at, created_by").eq("lead_id", id).order("occurred_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "employee"]),
  ]);
  if (!data) notFound();
  const lead = data as Lead;
  const names = new Map((staff ?? []).map((p) => [p.id, p.full_name]));
  const origin = await getOrigin();
  const greet = (lead.proprietor_name || lead.name).split(" ")[0];
  const sender = profile.full_name.split(" ")[0];
  const presentationMessage =
    `Olá, ${greet}! Aqui é ${sender}, da Garcia Digital. ` +
    `${lead.business_segment ? `Vi que ${lead.company ? `a ${lead.company}` : "você"} atua com ${lead.business_segment}. ` : ""}` +
    `Preparei uma apresentação do que fazemos para negócios como o seu: ${origin}/apresentacao?n=${encodeURIComponent(greet)}`;
  const interactions = (history ?? []) as Interaction[];
  const [templates, tagData, tasks, { data: attachments }] = await Promise.all([
    getWhatsappTemplates(supabase),
    getLeadTags(supabase),
    getTasksFor(supabase, { leadId: id }),
    supabase.from("documents")
      .select("id, name, category, mime_type, size_bytes, transcript, created_at")
      .eq("lead_id", id).order("created_at", { ascending: false }),
  ]);
  const leadTags = tagData.linksByLead.get(id) ?? [];
  const promptMarker = "PROMPT DO PROJETO ACEITO PELO CLIENTE — iniciar o projeto exatamente com este prompt:";
  const projectPrompt = lead.notes?.includes(promptMarker)
    ? lead.notes.split(promptMarker)[1]?.trim()
    : null;

  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{lead.company ?? lead.name}</h1>
          <p className="text-sm text-ink-soft">
            {lead.company ? `${lead.name} · ` : ""}cadastrado em {formatDate(lead.created_at)}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/quotes/new?lead=${id}`} className={linkButtonClass("outline")}>Fazer orçamento</Link>
          <Link href={`/leads/${id}/proposta`} className={linkButtonClass("outline")}>Proposta 1 página</Link>
          <Link href={`/leads/${id}/edit`} className={linkButtonClass("outline")}><Pencil size={15} /> Editar</Link>
          {profile.role === "admin" && <DeleteLeadButton leadId={id} />}
        </div>
      </div>

      {erro === "motivo-perda" && (
        <p role="alert" className="mb-4 rounded-md bg-danger-tint p-3 text-sm text-danger">
          Para marcar como perdido, escolha o motivo da perda no cartão de estágio.
        </p>
      )}
      {erro === "conversao" && (
        <p role="alert" className="mb-4 rounded-md bg-danger-tint p-3 text-sm text-danger">
          Não foi possível converter em cliente. Confira se já existe um cadastro com os mesmos dados.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-6">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Row label="E-mail" value={lead.email} />
              <Row label="Telefone" value={lead.phone} />
              <Row label="Ramo da empresa" value={lead.business_segment} />
              <Row label="Proprietário" value={lead.proprietor_name} />
              <Row label="Origem do contato" value={lead.source} />
              <Row label="Responsável" value={lead.owner_id ? names.get(lead.owner_id) : null} />
              <Row label="Valor estimado" value={lead.estimated_value != null ? formatBRL(Number(lead.estimated_value)) : null} />
              <Row
                label={`Valor esperado (${stageProbabilityLabel(lead.stage)} de chance nesta etapa)`}
                value={lead.estimated_value != null ? formatBRL(weightedValue(lead.estimated_value, lead.stage)) : null}
              />
              {lead.stage === "lost" && (
                <Row label="Motivo da perda" value={[lead.loss_reason, lead.loss_detail].filter(Boolean).join(" — ") || "Não registrado"} />
              )}
              <div className="sm:col-span-2"><Row label="Observações" value={lead.notes} /></div>
            </dl>
          </Card>

          {projectPrompt && (
            <Card className="border-accent/50 p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">Prompt do projeto aceito pelo cliente</h2>
                  <p className="text-sm text-ink-soft">Iniciar o projeto exatamente a partir deste prompt.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/quotes/new?lead=${id}&prompt=1`} className={linkButtonClass()}>
                    Gerar orçamento a partir do prompt
                  </Link>
                  <Link href={`/leads/${id}/proposta`} className={linkButtonClass("outline")}>
                    Proposta 1 página (PDF)
                  </Link>
                  <CopyTextButton text={projectPrompt} label="Copiar prompt" />
                </div>
              </div>
              <p className="whitespace-pre-wrap rounded-md bg-paper p-4 text-sm">{projectPrompt}</p>
            </Card>
          )}

          <Card className="p-6">
            <h2 className="mb-4 font-semibold">Histórico de conversas</h2>
            <div className="mb-6"><InteractionForm leadId={id} /></div>
            {interactions.length === 0 && <p className="text-sm text-ink-soft">Nenhum contato registrado ainda.</p>}
            <ul className="space-y-4">
              {interactions.map((i) => (
                <li key={i.id} className="border-l-2 border-line pl-4">
                  <p className="text-xs text-ink-mute">
                    {kindLabel(i.kind)} · {formatDate(i.occurred_at)}
                    {i.created_by && names.get(i.created_by) ? ` · ${names.get(i.created_by)}` : ""}
                  </p>
                  <p className="whitespace-pre-wrap text-sm">{i.summary}</p>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-6">
            <h2 className="mb-1 font-semibold">Anexos</h2>
            <p className="mb-4 text-sm text-ink-soft">Foto, PDF ou áudio do lead, com transcrição do áudio quando tiver.</p>
            {(attachments ?? []).length > 0 && (
              <ul className="mb-5 divide-y divide-line">
                {(attachments ?? []).map((a) => (
                  <li key={a.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">
                        {a.name}
                        <span className="ml-2 text-xs font-normal text-ink-mute">
                          {a.category ?? "Anexo"} · {formatBytes(a.size_bytes)} · {formatDate(a.created_at)}
                        </span>
                      </p>
                      <span className="flex items-center gap-3">
                        <a href={`/api/documents/${a.id}`} className="text-sm font-medium text-accent-dark hover:underline">Baixar</a>
                        {profile.role === "admin" && (
                          <form action={deleteLeadAttachment.bind(null, a.id, id)}>
                            <button type="submit" className="text-xs text-danger hover:underline">Excluir</button>
                          </form>
                        )}
                      </span>
                    </div>
                    {a.transcript && (
                      <p className="mt-1 whitespace-pre-wrap rounded-md bg-paper p-3 text-sm text-ink-soft">
                        <span className="font-medium text-ink">Transcrição: </span>{a.transcript}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <LeadAttachmentForm leadId={id} />
          </Card>

          <TasksPanel
            tasks={tasks} staff={staff ?? []} names={names} leadId={id}
            backTo={`/leads/${id}`} currentUserId={profile.id} isAdmin={profile.role === "admin"}
          />
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="mb-3 font-semibold">Estágio da negociação</h2>
            <div className="mb-4"><Badge tone={lead.stage === "won" ? "accent" : lead.stage === "lost" ? "danger" : "neutral"}>{stageLabel(lead.stage)}</Badge></div>
            <form action={changeStage.bind(null, id)} className="space-y-2">
              <Select name="stage" defaultValue={lead.stage} aria-label="Novo estágio">
                {STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
              <Select name="loss_reason" defaultValue={lead.loss_reason ?? ""} aria-label="Motivo da perda (se for Perdido)">
                <option value="">Motivo da perda (se for Perdido)</option>
                {LOSS_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </Select>
              <Input name="loss_detail" defaultValue={lead.loss_detail ?? ""} placeholder="Detalhe da perda (opcional)" aria-label="Detalhe da perda" />
              <Button type="submit" variant="outline">Alterar estágio</Button>
            </form>
          </Card>

          <Card className="p-6">
            <h2 className="mb-2 font-semibold">Apresentação dos serviços</h2>
            <p className="mb-3 text-sm text-ink-soft">Envia pelo WhatsApp uma página com o que a Garcia Digital faz, sem valores.</p>
            <SendPresentation leadId={id} phone={lead.phone} message={presentationMessage} local={isLocalOrigin(origin)} />
          </Card>

          <LeadTagsPanel
            leadId={id} tags={tagData.tags}
            linkedIds={leadTags.map((t) => t.id)} isAdmin={profile.role === "admin"}
          />

          <Card className="p-6">
            <h2 className="mb-1 font-semibold">Mensagem de WhatsApp</h2>
            <p className="mb-3 text-sm text-ink-soft">Modelo por situação, já com o nome da pessoa.</p>
            <WhatsappTemplatePicker
              templates={templates} phone={lead.phone}
              nome={lead.proprietor_name || lead.name} empresa={lead.company}
              apresentacao={`${origin}/apresentacao?n=${encodeURIComponent(greet)}`}
            />
          </Card>

          <Card className="p-6">
            <h2 className="mb-2 font-semibold">Conversão</h2>
            {lead.client_id ? (
              <>
                <p className="mb-3 text-sm text-ink-soft">Este lead já virou cliente.</p>
                <Link href={`/clients/${lead.client_id}`} className={linkButtonClass("outline")}>Abrir cadastro do cliente</Link>
              </>
            ) : (
              <>
                <p className="mb-3 text-sm text-ink-soft">
                  Cria o cadastro do cliente com estes dados, marca o lead como ganho e leva o histórico junto.
                </p>
                <form action={convertToClient.bind(null, id)}>
                  <Button type="submit"><UserCheck size={15} /> Converter em cliente</Button>
                </form>
              </>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
