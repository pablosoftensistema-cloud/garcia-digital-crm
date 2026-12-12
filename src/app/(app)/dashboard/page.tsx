import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { formatBRL, todayISO } from "@/lib/utils";
import { cargoLabel } from "@/lib/profile-label";

export default async function DashboardPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const count = { count: "exact" as const, head: true };
  const isAdmin = profile.role === "admin";
  const today = todayISO();
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [clients, leads, contracts, tickets, appointments, sentQuotes, overdue] = await Promise.all([
    supabase.from("clients").select("*", count).eq("status", "active"),
    supabase
      .from("leads")
      .select("id, name, company, stage, owner_id, estimated_value, created_at, updated_at, source")
      .not("stage", "in", "(won,lost)")
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("contracts").select("*", count).eq("status", "active"),
    supabase.from("tickets").select("*", count).in("status", ["open", "in_progress", "waiting_client"]),
    supabase
      .from("appointments")
      .select("id, title, starts_at")
      .eq("done", false)
      .gte("starts_at", `${today}T00:00:00-03:00`)
      .lt("starts_at", `${today}T23:59:59-03:00`)
      .order("starts_at"),
    supabase.from("quotes").select("*", count).eq("status", "sent"),
    isAdmin
      ? supabase.from("payments").select("amount").eq("status", "overdue")
      : Promise.resolve({ data: null }),
  ]);

  const openLeads = leads.data ?? [];
  const pipelineValue = openLeads.reduce((sum, l) => sum + Number(l.estimated_value ?? 0), 0);
  const newLeads = openLeads.filter((l) => l.stage === "new");
  const unassigned = openLeads.filter((l) => !l.owner_id);
  const stale = openLeads.filter((l) => l.updated_at < weekAgo);
  const todayAppointments = appointments.data ?? [];
  const overdueRows = overdue.data ?? [];
  const overdueTotal = overdueRows.reduce((sum, p) => sum + Number(p.amount ?? 0), 0);

  // Informação financeira: apenas administradores
  let recurring: number | null = null;
  if (isAdmin) {
    const { data } = await supabase
      .from("contracts").select("monthly_value").eq("status", "active").eq("recurring", true);
    recurring = (data ?? []).reduce((sum, c) => sum + Number(c.monthly_value), 0);
  }

  let fabrisia: { conversa: number; prompt_montado: number; lead_criado: number } | null = null;
  if (isAdmin) {
    const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: events } = await supabase
      .from("fabrisia_events")
      .select("event")
      .gte("created_at", monthAgo)
      .limit(5000);
    if (events) {
      fabrisia = { conversa: 0, prompt_montado: 0, lead_criado: 0 };
      for (const e of events) {
        if (e.event in fabrisia) fabrisia[e.event as keyof typeof fabrisia]++;
      }
    }
  }

  const cards = [
    { label: "Clientes ativos", value: clients.count ?? 0, href: "/clients" },
    { label: "Leads em negociação", value: openLeads.length, href: "/leads" },
    { label: "Valor em negociação", value: formatBRL(pipelineValue), href: "/leads" },
    { label: "Contratos ativos", value: contracts.count ?? 0, href: "/contracts" },
    { label: "Chamados pendentes", value: tickets.count ?? 0, href: "/tickets" },
    ...(recurring !== null
      ? [{ label: "Receita recorrente mensal", value: formatBRL(recurring), href: "/finance" }]
      : []),
  ];

  const focus = [
    {
      label: "Leads novos esperando primeiro contato",
      value: newLeads.length,
      href: "/leads",
      hint: newLeads[0] ? `Mais recente: ${newLeads[0].company ?? newLeads[0].name}` : "Nenhum lead novo no momento.",
    },
    {
      label: "Leads sem responsável",
      value: unassigned.length,
      href: "/leads",
      hint: "Atribua um responsável para ninguém ficar sem retorno.",
    },
    {
      label: "Leads parados há 7 dias ou mais",
      value: stale.length,
      href: "/leads",
      hint: "Um toque hoje pode reativar essas negociações.",
    },
    {
      label: "Compromissos de hoje",
      value: todayAppointments.length,
      href: "/agenda",
      hint: todayAppointments[0] ? `Próximo: ${todayAppointments[0].title}` : "Nada agendado para hoje.",
    },
    {
      label: "Orçamentos enviados aguardando resposta",
      value: sentQuotes.count ?? 0,
      href: "/quotes?status=sent",
      hint: "Vale um retorno gentil para quem ainda não respondeu.",
    },
    {
      label: "Chamados pendentes",
      value: tickets.count ?? 0,
      href: "/tickets",
      hint: "Clientes aguardando suporte ou resposta.",
    },
    ...(isAdmin
      ? [
          {
            label: "Cobranças vencidas",
            value: overdueRows.length,
            href: "/finance",
            hint: overdueRows.length ? `Total vencido: ${formatBRL(overdueTotal)}` : "Nenhuma cobrança vencida.",
          },
        ]
      : []),
  ];

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold">Olá, {profile.full_name}</h1>
      <p className="mb-8 text-ink-soft">{cargoLabel(profile)}</p>

      <section aria-label="Foco de hoje" className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Foco de hoje</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {focus.map((f) => (
            <Link key={f.label} href={f.href} className="block">
              <Card className="h-full p-4 transition-colors hover:border-accent">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-medium">{f.label}</p>
                  <p className={`text-2xl font-semibold ${f.value > 0 ? "text-accent-dark" : "text-ink-mute"}`}>
                    {f.value}
                  </p>
                </div>
                <p className="mt-1 text-xs text-ink-soft">{f.hint}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="block">
            <Card className="h-full p-5 transition-colors hover:border-accent">
              <p className="text-sm text-ink-soft">{c.label}</p>
              <p className="mt-2 text-3xl font-semibold">{c.value}</p>
            </Card>
          </Link>
        ))}
      </div>

      {fabrisia && (
        <section aria-label="Funil da Fabrisia" className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Funil da Fabrisia · últimos 30 dias</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Conversas na apresentação", value: fabrisia.conversa },
              { label: "Prompts de projeto montados", value: fabrisia.prompt_montado },
              { label: "Leads criados pela Fabrisia", value: fabrisia.lead_criado },
            ].map((m) => (
              <Card key={m.label} className="p-4">
                <p className="text-sm text-ink-soft">{m.label}</p>
                <p className="mt-1 text-3xl font-semibold">{m.value}</p>
              </Card>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-mute">
            {fabrisia.conversa + fabrisia.prompt_montado > 0
              ? `Conversão conversa → lead: ${Math.round((fabrisia.lead_criado / Math.max(1, fabrisia.conversa + fabrisia.prompt_montado)) * 100)}%.`
              : "As métricas começam a contar a partir de agora."}
          </p>
        </section>
      )}

      <footer className="mt-12 flex flex-col items-center gap-2 rounded-lg bg-black px-6 py-6">
        <img src="/logo-dark.png" alt="Garcia Digital" className="h-24 w-auto" />
        <p className="text-xs text-white/60">Gestão, relacionamento e tecnologia em um só lugar.</p>
      </footer>
    </div>
  );
}
