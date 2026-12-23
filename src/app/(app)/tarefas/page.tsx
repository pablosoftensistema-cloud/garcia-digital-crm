import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { todayISO } from "@/lib/utils";
import type { CrmTask } from "@/types/database";
import { TaskRow } from "@/modules/crm-forte/panels";
import { TaskForm } from "@/modules/crm-forte/components";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";

// 49 · Tarefas com prazo e responsável.

const FILTERS = [
  { value: "", label: "Abertas" },
  { value: "minhas", label: "Minhas" },
  { value: "vencidas", label: "Vencidas" },
  { value: "hoje", label: "Para hoje" },
  { value: "concluidas", label: "Concluídas" },
  { value: "todas", label: "Todas" },
] as const;

export default async function TarefasPage({
  searchParams,
}: {
  searchParams: Promise<{ filtro?: string }>;
}) {
  const profile = await requireModule("tarefas");
  const { filtro = "" } = await searchParams;
  const supabase = await createClient();
  const today = todayISO();

  const [{ data }, { data: staff }, { data: leads }, { data: clients }] = await Promise.all([
    supabase.from("crm_tasks").select("*").order("due_date", { nullsFirst: false }).order("created_at", { ascending: false }).limit(500),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "employee"]).eq("active", true).order("full_name"),
    supabase.from("leads").select("id, name, company").limit(1000),
    supabase.from("clients").select("id, name").limit(1000),
  ]);

  const all = (data ?? []) as CrmTask[];
  const names = new Map((staff ?? []).map((p) => [p.id, p.full_name]));
  const leadNames = new Map((leads ?? []).map((l) => [l.id, l.company ?? l.name]));
  const clientNames = new Map((clients ?? []).map((c) => [c.id, c.name]));

  const tasks = all.filter((t) => {
    switch (filtro) {
      case "minhas": return t.status === "open" && t.assignee_id === profile.id;
      case "vencidas": return t.status === "open" && t.due_date !== null && t.due_date < today;
      case "hoje": return t.status === "open" && t.due_date === today;
      case "concluidas": return t.status === "done";
      case "todas": return true;
      default: return t.status === "open";
    }
  });

  const openCount = all.filter((t) => t.status === "open").length;
  const overdueCount = all.filter((t) => t.status === "open" && t.due_date && t.due_date < today).length;
  const backTo = filtro ? `/tarefas?filtro=${filtro}` : "/tarefas";

  return (
    <div className="max-w-4xl">
      <SectionTabs tabs={SECTION_TABS.painel} activeHref="/tarefas" profile={profile} />
      <h1 className="text-2xl font-semibold">Tarefas</h1>
      <p className="mb-6 text-sm text-ink-soft">
        {openCount} aberta{openCount === 1 ? "" : "s"}
        {overdueCount > 0 ? ` · ${overdueCount} vencida${overdueCount === 1 ? "" : "s"}` : ""}.
        Tarefas também podem ser criadas dentro da ficha do lead ou do cliente.
      </p>

      <div className="mb-6 flex flex-wrap gap-2" role="navigation" aria-label="Filtrar tarefas">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={f.value ? `/tarefas?filtro=${f.value}` : "/tarefas"}
            aria-current={filtro === f.value ? "page" : undefined}
            className={`inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium ${
              filtro === f.value ? "border-accent bg-accent text-white" : "border-line bg-white hover:bg-paper"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="h-fit p-6">
          {tasks.length === 0 ? (
            <p className="text-sm text-ink-soft">
              Nenhuma tarefa neste filtro. Crie a primeira ao lado ou na ficha de um lead/cliente.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {tasks.map((task) => (
                <TaskRow
                  key={task.id} task={task} backTo={backTo}
                  assigneeName={task.assignee_id ? names.get(task.assignee_id) : null}
                  context={
                    task.lead_id && leadNames.get(task.lead_id)
                      ? { label: `Lead: ${leadNames.get(task.lead_id)}`, href: `/leads/${task.lead_id}` }
                      : task.client_id && clientNames.get(task.client_id)
                        ? { label: `Cliente: ${clientNames.get(task.client_id)}`, href: `/clients/${task.client_id}` }
                        : null
                  }
                  canDelete={profile.role === "admin" || task.created_by === profile.id}
                />
              ))}
            </ul>
          )}
        </Card>
        <Card className="h-fit p-6">
          <h2 className="mb-3 font-semibold">Nova tarefa avulsa</h2>
          <TaskForm staff={staff ?? []} defaultAssignee={profile.id} />
        </Card>
      </div>
    </div>
  );
}
