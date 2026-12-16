// Painéis do Lote 3 renderizados no servidor: etiquetas (45), tarefas (49),
// linha do tempo do cliente (50) e meta mensal (44).

import Link from "next/link";
import { Card } from "@/components/ui/card";
import { formatBRL, formatDate, formatDateTime, todayISO } from "@/lib/utils";
import type { CrmTask, LeadTag, MonthlyGoal } from "@/types/database";
import { deleteLeadTag, deleteTask, toggleLeadTag, toggleTask } from "./actions";
import { CreateTagForm, MonthlyGoalForm, TagChip, TaskForm } from "./components";
export { TagChip };

// ───────── 45 · Etiquetas coloridas ─────────

export function LeadTagsPanel({
  leadId, tags, linkedIds, isAdmin,
}: {
  leadId: string;
  tags: LeadTag[];
  linkedIds: string[];
  isAdmin: boolean;
}) {
  const linked = new Set(linkedIds);
  return (
    <Card className="p-6">
      <h2 className="mb-1 font-semibold">Etiquetas</h2>
      <p className="mb-3 text-sm text-ink-soft">Toque numa etiqueta para aplicar ou tirar deste lead.</p>
      {tags.length === 0 ? (
        <p className="mb-3 text-sm text-ink-soft">
          Nenhuma etiqueta ainda. Crie a primeira abaixo (a migration 0013 já traz Quente, Morno, Frio, VIP...).
        </p>
      ) : (
        <div className="mb-4 flex flex-wrap gap-2">
          {tags.map((tag) => {
            const isLinked = linked.has(tag.id);
            return (
              <span key={tag.id} className="inline-flex items-center gap-1">
                <form action={toggleLeadTag.bind(null, leadId, tag.id, isLinked)}>
                  <button
                    type="submit"
                    aria-pressed={isLinked}
                    title={isLinked ? `Tirar a etiqueta ${tag.name}` : `Aplicar a etiqueta ${tag.name}`}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-opacity ${
                      isLinked ? "text-white" : "bg-paper text-ink-soft opacity-70 hover:opacity-100"
                    }`}
                    style={isLinked ? { backgroundColor: tag.color } : { boxShadow: `inset 0 0 0 1.5px ${tag.color}` }}
                  >
                    <span className="size-2 rounded-full" style={{ backgroundColor: isLinked ? "#fff" : tag.color }} />
                    {tag.name}
                  </button>
                </form>
                {isAdmin && (
                  <form action={deleteLeadTag.bind(null, tag.id, leadId)}>
                    <button type="submit" aria-label={`Excluir a etiqueta ${tag.name} de todos os leads`}
                      title="Excluir etiqueta (administrador)" className="text-xs text-ink-mute hover:text-danger">
                      ×
                    </button>
                  </form>
                )}
              </span>
            );
          })}
        </div>
      )}
      <CreateTagForm leadId={leadId} />
    </Card>
  );
}

// ───────── 49 · Tarefas com prazo e responsável ─────────

export function taskDueLabel(task: CrmTask): { label: string; tone: "danger" | "warn" | "neutral" } | null {
  if (!task.due_date) return null;
  const today = todayISO();
  if (task.status === "done") return { label: `Prazo ${formatDate(task.due_date)}`, tone: "neutral" };
  if (task.due_date < today) return { label: `Vencida em ${formatDate(task.due_date)}`, tone: "danger" };
  if (task.due_date === today) return { label: "Vence hoje", tone: "warn" };
  return { label: `Prazo ${formatDate(task.due_date)}`, tone: "neutral" };
}

export function TaskRow({
  task, assigneeName, context, backTo, canDelete,
}: {
  task: CrmTask;
  assigneeName?: string | null;
  context?: { label: string; href: string } | null;
  backTo: string;
  canDelete: boolean;
}) {
  const due = taskDueLabel(task);
  const done = task.status === "done";
  return (
    <li className="flex flex-wrap items-start gap-3 py-3">
      <form action={toggleTask.bind(null, task.id, !done)}>
        <input type="hidden" name="voltar" value={backTo} />
        <button
          type="submit"
          aria-label={done ? `Reabrir a tarefa ${task.title}` : `Concluir a tarefa ${task.title}`}
          className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-xs ${
            done ? "border-accent bg-accent text-white" : "border-line bg-white hover:border-accent"
          }`}
        >
          {done ? "✓" : ""}
        </button>
      </form>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${done ? "text-ink-mute line-through" : ""}`}>{task.title}</p>
        <p className="text-xs text-ink-soft">
          {assigneeName ? `${assigneeName} · ` : "Sem responsável · "}
          {task.priority === "alta" ? "Prioridade alta · " : task.priority === "baixa" ? "Prioridade baixa · " : ""}
          {context && <Link href={context.href} className="underline">{context.label}</Link>}
          {done && task.completed_at ? ` · concluída em ${formatDate(task.completed_at)}` : ""}
        </p>
        {task.description && <p className="mt-0.5 whitespace-pre-wrap text-xs text-ink-soft">{task.description}</p>}
      </div>
      {due && (
        <span className={`rounded px-2 py-0.5 text-xs font-medium ${
          due.tone === "danger" ? "bg-danger-tint text-danger"
            : due.tone === "warn" ? "bg-warn-tint text-warn" : "bg-paper text-ink-soft"
        }`}>
          {due.label}
        </span>
      )}
      {canDelete && (
        <form action={deleteTask.bind(null, task.id)}>
          <input type="hidden" name="voltar" value={backTo} />
          <button type="submit" aria-label={`Excluir a tarefa ${task.title}`}
            className="text-xs text-ink-mute hover:text-danger">
            Excluir
          </button>
        </form>
      )}
    </li>
  );
}

export function TasksPanel({
  tasks, staff, names, leadId, clientId, backTo, currentUserId, isAdmin,
}: {
  tasks: CrmTask[];
  staff: { id: string; full_name: string }[];
  names: Map<string, string>;
  leadId?: string;
  clientId?: string;
  backTo: string;
  currentUserId: string;
  isAdmin: boolean;
}) {
  const open = tasks.filter((t) => t.status === "open");
  const done = tasks.filter((t) => t.status === "done").slice(0, 5);
  return (
    <Card className="p-6">
      <h2 className="mb-1 font-semibold">Tarefas</h2>
      <p className="mb-3 text-sm text-ink-soft">
        {open.length === 0 ? "Nenhuma tarefa aberta aqui." : `${open.length} tarefa${open.length === 1 ? "" : "s"} aberta${open.length === 1 ? "" : "s"}.`}
      </p>
      {(open.length > 0 || done.length > 0) && (
        <ul className="mb-4 divide-y divide-line">
          {[...open, ...done].map((task) => (
            <TaskRow
              key={task.id} task={task} backTo={backTo}
              assigneeName={task.assignee_id ? names.get(task.assignee_id) : null}
              canDelete={isAdmin || task.created_by === currentUserId}
            />
          ))}
        </ul>
      )}
      <TaskForm staff={staff} leadId={leadId} clientId={clientId} defaultAssignee={currentUserId} />
    </Card>
  );
}

// ───────── 50 · Linha do tempo completa do cliente ─────────

export type TimelineEvent = {
  at: string;
  kind: string;
  title: string;
  detail?: string | null;
  href?: string | null;
};

const KIND_LABEL: Record<string, string> = {
  cadastro: "Cadastro", lead: "Lead", etapa: "Funil", conversa: "Conversa",
  orcamento: "Orçamento", contrato: "Contrato", assinatura: "Assinatura",
  chamado: "Chamado", documento: "Documento", compromisso: "Compromisso",
  tarefa: "Tarefa", pagamento: "Cobrança",
};

export function ClientTimeline({ events }: { events: TimelineEvent[] }) {
  const sorted = [...events].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 120);
  return (
    <Card className="p-6">
      <h2 className="mb-1 font-semibold">Histórico completo</h2>
      <p className="mb-4 text-sm text-ink-soft">
        Tudo que aconteceu com este cliente, do lead ao pós-venda, em ordem de data.
      </p>
      {sorted.length === 0 ? (
        <p className="text-sm text-ink-soft">Nenhum registro ainda.</p>
      ) : (
        <ol className="relative space-y-4 border-l-2 border-line pl-5">
          {sorted.map((e, i) => (
            <li key={i} className="relative">
              <span className="absolute -left-[1.65rem] top-1 size-3 rounded-full border-2 border-white bg-accent" aria-hidden />
              <p className="text-xs text-ink-mute">
                {KIND_LABEL[e.kind] ?? e.kind} · {formatDateTime(e.at)}
              </p>
              <p className="text-sm font-medium">
                {e.href ? <Link href={e.href} className="hover:underline">{e.title}</Link> : e.title}
              </p>
              {e.detail && <p className="whitespace-pre-wrap text-sm text-ink-soft">{e.detail}</p>}
            </li>
          ))}
        </ol>
      )}
      {events.length > 120 && (
        <p className="mt-3 text-xs text-ink-mute">Mostrando os 120 registros mais recentes de {events.length}.</p>
      )}
    </Card>
  );
}

// ───────── 44 · Meta mensal de leads e vendas ─────────

function GoalBar({ label, current, goal, money = false }: {
  label: string; current: number; goal: number; money?: boolean;
}) {
  const pct = goal > 0 ? Math.min(100, Math.round((current / goal) * 100)) : 0;
  const fmt = (n: number) => (money ? formatBRL(n) : String(n));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <p className="font-medium">{label}</p>
        <p className="text-ink-soft">
          <strong className="text-ink">{fmt(current)}</strong>
          {goal > 0 ? <> de {fmt(goal)} · {pct}%</> : " · sem meta definida"}
        </p>
      </div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-paper" role="progressbar"
        aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`h-full rounded-full ${pct >= 100 ? "bg-accent" : "bg-accent/70"}`} style={{ width: `${pct}%` }} />
      </div>
      {goal > 0 && current < goal && (
        <p className="mt-1 text-xs text-ink-mute">Faltam {fmt(goal - current)} para bater a meta do mês.</p>
      )}
      {goal > 0 && current >= goal && <p className="mt-1 text-xs font-medium text-accent-dark">Meta batida! 🎉</p>}
    </div>
  );
}

export function MonthlyGoalCard({
  monthLabel, monthValue, goal, leadsThisMonth, salesThisMonth, salesValueThisMonth, isAdmin,
}: {
  monthLabel: string;
  monthValue: string; // AAAA-MM
  goal: MonthlyGoal | null;
  leadsThisMonth: number;
  salesThisMonth: number;
  salesValueThisMonth: number;
  isAdmin: boolean;
}) {
  return (
    <Card className="p-5">
      <h2 className="mb-1 text-lg font-semibold">Meta do mês · {monthLabel}</h2>
      <p className="mb-4 text-sm text-ink-soft">
        Leads que chegaram no mês e vendas fechadas (orçamentos aprovados no mês).
      </p>
      <div className="space-y-4">
        <GoalBar label="Leads novos" current={leadsThisMonth} goal={goal?.leads_goal ?? 0} />
        <GoalBar label="Vendas fechadas" current={salesThisMonth} goal={goal?.sales_goal ?? 0} />
        {(goal?.sales_value_goal ?? 0) > 0 && (
          <GoalBar label="Valor vendido" current={salesValueThisMonth} goal={Number(goal!.sales_value_goal)} money />
        )}
      </div>
      {isAdmin && <MonthlyGoalForm monthValue={monthValue} goal={goal} />}
    </Card>
  );
}
