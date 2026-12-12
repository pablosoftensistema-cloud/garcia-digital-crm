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
          <Link href={`/leads/${id}/edit`} className={linkButtonClass("outline")}><Pencil size={15} /> Editar</Link>
          {profile.role === "admin" && <DeleteLeadButton leadId={id} />}
        </div>
      </div>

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
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="mb-3 font-semibold">Estágio da negociação</h2>
            <div className="mb-4"><Badge tone={lead.stage === "won" ? "accent" : lead.stage === "lost" ? "danger" : "neutral"}>{stageLabel(lead.stage)}</Badge></div>
            <form action={changeStage.bind(null, id)} className="flex gap-2">
              <Select name="stage" defaultValue={lead.stage} aria-label="Novo estágio">
                {STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
              <Button type="submit" variant="outline">Alterar</Button>
            </form>
          </Card>

          <Card className="p-6">
            <h2 className="mb-2 font-semibold">Apresentação dos serviços</h2>
            <p className="mb-3 text-sm text-ink-soft">Envia pelo WhatsApp uma página com o que a Garcia Digital faz, sem valores.</p>
            <SendPresentation leadId={id} phone={lead.phone} message={presentationMessage} local={isLocalOrigin(origin)} />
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
