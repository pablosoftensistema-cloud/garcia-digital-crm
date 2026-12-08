import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { AppointmentForm } from "@/modules/agenda/appointment-form";
import { apptKind } from "@/modules/agenda/constants";
import { toggleDone, deleteAppointment } from "@/modules/agenda/actions";
import { formatBRL, formatDate, monthRange } from "@/lib/utils";

const hour = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const dayKey = (iso: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const profile = await requireStaff();
  const isAdmin = profile.role === "admin";
  const { mes } = await searchParams;
  const { ym, startDate, endDate, startTs, endTs } = monthRange(mes);
  const supabase = await createClient();
  const head = { count: "exact" as const, head: true };

  const [
    { data: appts }, { data: clients }, { data: people },
    newClients, newLeads, wonLeads, ticketsOpened, ticketsClosed, received,
  ] = await Promise.all([
    supabase.from("appointments").select("id, title, kind, starts_at, notes, done, owner_id, clients(name)")
      .gte("starts_at", startTs).lt("starts_at", endTs).order("starts_at"),
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name, role").in("role", ["admin", "employee"]).eq("active", true),
    supabase.from("clients").select("*", head).gte("created_at", startTs).lt("created_at", endTs),
    supabase.from("leads").select("*", head).gte("created_at", startTs).lt("created_at", endTs),
    supabase.from("leads").select("*", head).eq("stage", "won").gte("updated_at", startTs).lt("updated_at", endTs),
    supabase.from("tickets").select("*", head).gte("created_at", startTs).lt("created_at", endTs),
    supabase.from("tickets").select("*", head).gte("closed_at", startTs).lt("closed_at", endTs),
    isAdmin
      ? supabase.from("payments").select("amount").eq("status", "paid").gte("paid_at", startDate).lt("paid_at", endDate)
      : Promise.resolve({ data: null }),
  ]);

  const team = people ?? [];
  const names = new Map(team.map((p) => [p.id, p.full_name]));
  const list = appts ?? [];
  const done = list.filter((a) => a.done).length;

  const indicators = [
    { label: "Novos clientes", value: newClients.count ?? 0 },
    { label: "Novos leads", value: newLeads.count ?? 0 },
    { label: "Leads ganhos", value: wonLeads.count ?? 0 },
    { label: "Chamados abertos", value: ticketsOpened.count ?? 0 },
    { label: "Chamados resolvidos", value: ticketsClosed.count ?? 0 },
    { label: "Compromissos concluídos", value: `${done}/${list.length}` },
    ...(isAdmin
      ? [{ label: "Receita recebida", value: formatBRL((received.data ?? []).reduce((s, p) => s + Number(p.amount), 0)) }]
      : []),
  ];

  const byDay = new Map<string, typeof list>();
  for (const a of list) byDay.set(dayKey(a.starts_at), [...(byDay.get(dayKey(a.starts_at)) ?? []), a]);

  return (
    <div className="max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Agenda e relatórios</h1>
          <p className="text-sm text-ink-soft">Compromissos e indicadores do período escolhido.</p>
        </div>
        <form className="flex items-end gap-2">
          <label className="flex flex-col gap-1 text-xs text-ink-soft">Mês<Input type="month" name="mes" defaultValue={ym} /></label>
          <Button type="submit" variant="outline">Ver</Button>
        </form>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {indicators.map((i) => (
          <Card key={i.label} className="p-4">
            <p className="text-xs text-ink-soft">{i.label}</p>
            <p className="mt-1 text-2xl font-semibold">{i.value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {list.length === 0 && <Card className="p-6 text-sm text-ink-soft">Nenhum compromisso neste mês.</Card>}
          {[...byDay.entries()].map(([day, items]) => (
            <section key={day}>
              <h2 className="mb-2 text-sm font-semibold">{formatDate(day)}</h2>
              <Card className="divide-y divide-line">
                {items.map((a) => {
                  const client = a.clients as unknown as { name: string } | null;
                  return (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <p className={`text-sm font-medium ${a.done ? "text-ink-mute line-through" : ""}`}>
                          {hour(a.starts_at)} · {a.title}
                        </p>
                        <p className="text-xs text-ink-mute">
                          {apptKind(a.kind)}{client ? ` · ${client.name}` : ""}{a.owner_id && names.get(a.owner_id) ? ` · ${names.get(a.owner_id)}` : ""}
                        </p>
                        {a.notes && <p className="mt-1 text-xs text-ink-soft">{a.notes}</p>}
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        {a.done && <Badge tone="accent">Concluído</Badge>}
                        <form action={toggleDone.bind(null, a.id, a.done)}>
                          <button className="font-medium text-accent-dark hover:underline">{a.done ? "Reabrir" : "Concluir"}</button>
                        </form>
                        <form action={deleteAppointment.bind(null, a.id)}>
                          <button className="text-danger hover:underline">Excluir</button>
                        </form>
                      </div>
                    </div>
                  );
                })}
              </Card>
            </section>
          ))}
        </div>

        <AppointmentForm clients={clients ?? []} team={team} me={profile.id} />
      </div>
    </div>
  );
}
