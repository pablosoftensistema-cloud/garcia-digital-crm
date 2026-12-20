import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { AppointmentForm } from "@/modules/agenda/appointment-form";
import { apptKind } from "@/modules/agenda/constants";
import { toggleDone, deleteAppointment, setBookingStatus } from "@/modules/agenda/actions";
import { waNumber } from "@/lib/contacts";
import { formatBRL, formatDate, monthRange } from "@/lib/utils";

const hour = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const dayKey = (iso: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const profile = await requireModule("agenda");
  const isAdmin = profile.role === "admin";
  const { mes } = await searchParams;
  const { ym, startDate, endDate, startTs, endTs } = monthRange(mes);
  const supabase = await createClient();
  const head = { count: "exact" as const, head: true };

  const [
    { data: appts }, { data: clients }, { data: people },
    newClients, newLeads, wonLeads, ticketsOpened, ticketsClosed, received,
  ] = await Promise.all([
    supabase.from("appointments").select("id, title, kind, starts_at, notes, done, owner_id, professional, booking_status, manage_token, clients(name), leads(name, phone, birth_date)")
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

  const [{ data: waitlist }, { data: surveys }, { data: club }, { data: birthdayLeads }] = await Promise.all([
    supabase.from("booking_waitlist").select("id, business_name, name, phone, service, preferred_at, created_at").order("created_at", { ascending: false }).limit(20),
    supabase.from("satisfaction_surveys").select("id, business_name, name, rating, comment, created_at").order("created_at", { ascending: false }).limit(20),
    supabase.from("booking_club_members").select("id, business_name, name, phone, plan, created_at").order("created_at", { ascending: false }).limit(20),
    supabase.from("leads").select("id, name, phone, birth_date").not("birth_date", "is", null).limit(500),
  ]);
  const monthNow = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", month: "numeric" }).format(new Date()));
  const birthdays = (birthdayLeads ?? []).filter((l) => l.birth_date && Number(l.birth_date.slice(5, 7)) === monthNow);
  const list = appts ?? [];
  const noShows = list.filter((a) => a.booking_status === "no_show").length;
  const cancelled = list.filter((a) => a.booking_status === "cancelled").length;
  const hourCounts = new Map<string, number>();
  for (const a of list) hourCounts.set(hour(a.starts_at).slice(0, 2) + "h", (hourCounts.get(hour(a.starts_at).slice(0, 2) + "h") ?? 0) + 1);
  const topHours = [...hourCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const team = people ?? [];
  const names = new Map(team.map((p) => [p.id, p.full_name]));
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
                        {(() => {
                          const lead = a.leads as unknown as { name: string; phone: string | null } | null;
                          const wa = waNumber(lead?.phone ?? a.notes?.match(/[\d()\s-]{10,}/)?.[0]);
                          const whenTxt = `${formatDate(dayKey(a.starts_at))} às ${hour(a.starts_at)}`;
                          const first = (lead?.name ?? "").split(" ")[0];
                          if (!wa || a.done) return null;
                          return (
                            <p className="mt-2 flex flex-wrap gap-3 text-xs font-medium">
                              <a className="text-accent-dark hover:underline" target="_blank" rel="noreferrer"
                                href={`https://wa.me/${wa}?text=${encodeURIComponent(`Olá, ${first}! Confirmando seu horário: ${whenTxt}. Pode confirmar presença? Se precisar remarcar, é só responder aqui.`)}`}>
                                Confirmar presença no WhatsApp</a>
                              <a className="text-accent-dark hover:underline" target="_blank" rel="noreferrer"
                                href={`https://wa.me/${wa}?text=${encodeURIComponent(`Olá, ${first}! Lembrete do seu horário hoje às ${hour(a.starts_at)}. Te esperamos!`)}`}>
                                Lembrete 2h antes</a>
                              {a.manage_token && <a className="text-accent-dark hover:underline" target="_blank" rel="noreferrer"
                                href={`/avaliar/${a.manage_token}`}>Link de satisfação</a>}
                            </p>);
                        })()}
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        {a.done && <Badge tone="accent">Concluído</Badge>}
                        <form action={toggleDone.bind(null, a.id, a.done)}>
                          <button className="font-medium text-accent-dark hover:underline">{a.done ? "Reabrir" : "Concluir"}</button>
                        </form>
                        {a.booking_status === "no_show" && <Badge>Faltou</Badge>}
                        {a.booking_status === "cancelled" && <Badge>Cancelado</Badge>}
                        {!a.done && <form action={setBookingStatus.bind(null, a.id, "no_show")}>
                          <button className="font-medium hover:underline">Marcar falta</button></form>}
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

        <div className="space-y-5">
          <AppointmentForm clients={clients ?? []} team={team} me={profile.id} />
          <Card className="p-5">
            <h2 className="mb-2 font-semibold">Faltas e horários mais procurados</h2>
            <p className="text-sm text-ink-soft">Faltas no mês: {noShows} · Cancelamentos: {cancelled}</p>
            <p className="mt-1 text-sm text-ink-soft">{topHours.length ? topHours.map(([h, n]) => `${h}: ${n}`).join(" · ") : "Sem agendamentos no mês."}</p>
          </Card>
          <Card className="p-5">
            <h2 className="mb-2 font-semibold">Aniversariantes do mês 🎂</h2>
            {birthdays.length === 0 && <p className="text-sm text-ink-soft">Nenhum aniversariante registrado neste mês.</p>}
            {birthdays.map((l) => { const wa = waNumber(l.phone); return (
              <p key={l.id} className="flex flex-wrap justify-between gap-2 py-1 text-sm">
                <span>{l.name} · {l.birth_date?.slice(8, 10)}/{l.birth_date?.slice(5, 7)}</span>
                {wa && <a className="font-medium text-accent-dark hover:underline" target="_blank" rel="noreferrer"
                  href={`https://wa.me/${wa}?text=${encodeURIComponent(`Feliz aniversário, ${l.name.split(" ")[0]}! 🎂 Você ganhou um cupom especial neste mês. Chama a gente para usar no seu próximo agendamento.`)}`}>
                  Enviar cupom no WhatsApp</a>}
              </p>); })}
          </Card>
          <Card className="p-5">
            <h2 className="mb-2 font-semibold">Lista de espera</h2>
            {(waitlist ?? []).length === 0 && <p className="text-sm text-ink-soft">Ninguém na lista de espera.</p>}
            {(waitlist ?? []).map((w) => { const wa = waNumber(w.phone); return (
              <p key={w.id} className="flex flex-wrap justify-between gap-2 py-1 text-sm">
                <span>{w.name} · {w.business_name}{w.service ? ` · ${w.service}` : ""}</span>
                {wa && <a className="font-medium text-accent-dark hover:underline" target="_blank" rel="noreferrer"
                  href={`https://wa.me/${wa}?text=${encodeURIComponent(`Olá, ${w.name.split(" ")[0]}! Abriu um horário na lista de espera. Quer agendar?`)}`}>Chamar no WhatsApp</a>}
              </p>); })}
          </Card>
          <Card className="p-5">
            <h2 className="mb-2 font-semibold">Satisfação pós-atendimento</h2>
            {(surveys ?? []).length === 0 && <p className="text-sm text-ink-soft">Nenhuma avaliação ainda. Envie o link de satisfação depois do atendimento.</p>}
            {(surveys ?? []).map((sv) => (
              <p key={sv.id} className="py-1 text-sm">{"★".repeat(sv.rating)}{"☆".repeat(5 - sv.rating)} {sv.name || "Cliente"}{sv.comment ? ` — ${sv.comment}` : ""}</p>))}
          </Card>
          <Card className="p-5">
            <h2 className="mb-2 font-semibold">Clube de assinatura — interessados</h2>
            {(club ?? []).length === 0 && <p className="text-sm text-ink-soft">Nenhum interessado ainda.</p>}
            {(club ?? []).map((m) => { const wa = waNumber(m.phone); return (
              <p key={m.id} className="flex flex-wrap justify-between gap-2 py-1 text-sm">
                <span>{m.name} · {m.plan}</span>
                {wa && <a className="font-medium text-accent-dark hover:underline" target="_blank" rel="noreferrer"
                  href={`https://wa.me/${wa}?text=${encodeURIComponent(`Olá, ${m.name.split(" ")[0]}! Vi seu interesse no clube de assinatura (${m.plan}). Quer que eu te explique como funciona?`)}`}>Chamar no WhatsApp</a>}
              </p>); })}
          </Card>
        </div>
      </div>
    </div>
  );
}
