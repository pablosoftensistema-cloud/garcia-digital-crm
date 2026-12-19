import { CheckCircle2, Circle, Download, ExternalLink, LoaderCircle } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { ApprovalDecisionForm } from "@/modules/portal/components";
import {
  approvalStatusLabel, approvalTone, maintenanceStatusLabel, projectProgress,
  projectStatusLabel, stageStatusLabel, stageTone,
} from "@/modules/portal/constants";
import { formatBytes, formatDate } from "@/lib/utils";

// 66 etapas · 67 aprovação de telas · 68 arquivos do projeto · 73 manutenção.
// O RLS garante que o cliente só recebe os próprios registros.
export default async function PortalProjectPage() {
  await requireProfile();
  const supabase = await createClient();
  const [
    { data: projects }, { data: approvals }, { data: maintenance },
  ] = await Promise.all([
    supabase.from("portal_projects")
      .select("id, title, description, status, created_at")
      .order("created_at", { ascending: false }),
    supabase.from("portal_approvals")
      .select("id, project_id, document_id, title, description, preview_url, status, client_comment, decided_at, created_at")
      .order("created_at", { ascending: false }).limit(50),
    supabase.from("portal_maintenance")
      .select("id, title, description, scheduled_date, recurrence_months, status")
      .order("scheduled_date").limit(50),
  ]);

  const projectIds = (projects ?? []).map((p) => p.id);
  const [{ data: stages }, { data: files }] = await Promise.all([
    projectIds.length
      ? supabase.from("portal_project_stages")
          .select("id, project_id, title, description, status, position, due_date, completed_at")
          .in("project_id", projectIds).order("position")
      : Promise.resolve({ data: [] }),
    projectIds.length
      ? supabase.from("documents")
          .select("id, project_id, name, category, size_bytes, created_at")
          .in("project_id", projectIds).eq("visible_to_client", true)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const stagesOf = (id: string) => (stages ?? []).filter((s) => s.project_id === id);
  const filesOf = (id: string) => (files ?? []).filter((f) => f.project_id === id);
  const pendingApprovals = (approvals ?? []).filter((a) => a.status === "pending");
  const decidedApprovals = (approvals ?? []).filter((a) => a.status !== "pending");
  const upcomingMaintenance = (maintenance ?? []).filter((m) => m.status === "scheduled");
  const pastMaintenance = (maintenance ?? []).filter((m) => m.status !== "scheduled");

  const stageIcon = (status: string) =>
    status === "done"
      ? <CheckCircle2 size={18} className="shrink-0 text-accent-dark" aria-hidden />
      : status === "in_progress"
        ? <LoaderCircle size={18} className="shrink-0 text-warn" aria-hidden />
        : <Circle size={18} className="shrink-0 text-ink-mute" aria-hidden />;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Meu projeto</h1>
        <p className="text-sm text-ink-soft">Etapas, telas para aprovar, arquivos e retornos programados.</p>
      </div>

      {pendingApprovals.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Aguardando sua aprovação</h2>
          {pendingApprovals.map((a) => (
            <Card key={a.id} className="space-y-4 p-6">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-semibold">{a.title}</h3>
                <Badge tone={approvalTone(a.status)}>{approvalStatusLabel(a.status)}</Badge>
              </div>
              {a.description && <p className="whitespace-pre-wrap text-sm text-ink-soft">{a.description}</p>}
              <div className="flex flex-wrap gap-4 text-sm">
                {a.preview_url && (
                  <a href={a.preview_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-medium text-accent-dark hover:underline">
                    <ExternalLink size={14} /> Ver a tela
                  </a>
                )}
                {a.document_id && (
                  <a href={`/api/documents/${a.document_id}`} className="flex items-center gap-1 font-medium text-accent-dark hover:underline">
                    <Download size={14} /> Baixar arquivo
                  </a>
                )}
              </div>
              <ApprovalDecisionForm approvalId={a.id} />
            </Card>
          ))}
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Acompanhamento por etapas</h2>
        {(projects ?? []).length === 0 && (
          <Card className="p-6"><p className="text-sm text-ink-soft">Nenhum projeto em acompanhamento no momento. Quando a Garcia Digital iniciar um projeto seu, as etapas aparecem aqui.</p></Card>
        )}
        {(projects ?? []).map((p) => {
          const own = stagesOf(p.id);
          const progress = projectProgress(own);
          const ownFiles = filesOf(p.id);
          return (
            <Card key={p.id} className="space-y-4 p-6">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-semibold">{p.title}</h3>
                <Badge tone={p.status === "done" ? "accent" : "neutral"}>{projectStatusLabel(p.status)}</Badge>
                <span className="text-sm text-ink-soft">{progress}% concluído</span>
              </div>
              {p.description && <p className="whitespace-pre-wrap text-sm text-ink-soft">{p.description}</p>}
              <div className="h-2 overflow-hidden rounded-full bg-paper" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso de ${p.title}`}>
                <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
              </div>
              {own.length === 0
                ? <p className="text-sm text-ink-soft">As etapas ainda serão detalhadas pela equipe.</p>
                : (
                  <ol className="space-y-3">
                    {own.map((s) => (
                      <li key={s.id} className="flex items-start gap-3">
                        {stageIcon(s.status)}
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                            {s.title}
                            <Badge tone={stageTone(s.status)}>{stageStatusLabel(s.status)}</Badge>
                          </p>
                          {s.description && <p className="text-sm text-ink-soft">{s.description}</p>}
                          <p className="text-xs text-ink-mute">
                            {s.status === "done" && s.completed_at
                              ? `Concluída em ${formatDate(s.completed_at)}`
                              : s.due_date ? `Previsão: ${formatDate(s.due_date)}` : ""}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              <div className="border-t border-line pt-4">
                <h4 className="mb-2 text-sm font-semibold">Arquivos do projeto</h4>
                {ownFiles.length === 0
                  ? <p className="text-sm text-ink-soft">Nenhum arquivo liberado ainda.</p>
                  : (
                    <ul className="divide-y divide-line">
                      {ownFiles.map((f) => (
                        <li key={f.id} className="flex items-center justify-between gap-3 py-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{f.name}</p>
                            <p className="text-xs text-ink-mute">{f.category ?? "Arquivo"} · {formatBytes(f.size_bytes)} · {formatDate(f.created_at)}</p>
                          </div>
                          <a href={`/api/documents/${f.id}`} className="flex shrink-0 items-center gap-1 text-sm font-medium text-accent-dark hover:underline">
                            <Download size={14} /> Baixar
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
            </Card>
          );
        })}
      </section>

      {decidedApprovals.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Aprovações anteriores</h2>
          <Card className="divide-y divide-line">
            {decidedApprovals.map((a) => (
              <div key={a.id} className="space-y-1 p-4">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {a.title} <Badge tone={approvalTone(a.status)}>{approvalStatusLabel(a.status)}</Badge>
                </p>
                <p className="text-xs text-ink-mute">{a.decided_at ? formatDate(a.decided_at) : formatDate(a.created_at)}</p>
                {a.client_comment && <p className="text-sm text-ink-soft">Seu comentário: {a.client_comment}</p>}
              </div>
            ))}
          </Card>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Retornos de manutenção</h2>
        <Card className="divide-y divide-line">
          {upcomingMaintenance.length === 0 && pastMaintenance.length === 0 && (
            <p className="p-4 text-sm text-ink-soft">Nenhum retorno programado no momento.</p>
          )}
          {[...upcomingMaintenance, ...pastMaintenance].map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">{m.title}</p>
                <p className="text-xs text-ink-mute">
                  {formatDate(m.scheduled_date)}
                  {m.recurrence_months ? ` · repete a cada ${m.recurrence_months} ${m.recurrence_months === 1 ? "mês" : "meses"}` : ""}
                  {m.description ? ` · ${m.description}` : ""}
                </p>
              </div>
              <Badge tone={m.status === "done" ? "accent" : m.status === "scheduled" ? "warn" : "neutral"}>
                {maintenanceStatusLabel(m.status)}
              </Badge>
            </div>
          ))}
        </Card>
      </section>
    </div>
  );
}
