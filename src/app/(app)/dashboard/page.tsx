import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { formatBRL, todayISO } from "@/lib/utils";
import { waNumber } from "@/lib/contacts";
import { cargoLabel } from "@/lib/profile-label";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";
import { monthRange } from "@/lib/utils";
import { quoteExpiry, weightedValue } from "@/lib/crm-forte";
import { MonthlyGoalCard } from "@/modules/crm-forte/panels";
import type { MonthlyGoal } from "@/types/database";
import { channelFromSource, channelLabel } from "@/lib/channel";
import { changeStage } from "@/modules/leads/actions";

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
      .select("id, name, company, phone, stage, owner_id, estimated_value, created_at, updated_at, source, notes")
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

  const { ym, startTs, endTs } = monthRange();
  const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" })
    .format(new Date(`${ym}-15T12:00:00-03:00`));
  const [
    { data: goalRow }, leadsMonth, { data: approvedQuotes }, { data: openQuotes }, { data: openTasks },
  ] = await Promise.all([
    supabase.from("monthly_goals").select("*").eq("month", `${ym}-01`).maybeSingle(),
    supabase.from("leads").select("*", count).gte("created_at", startTs).lt("created_at", endTs),
    supabase.from("quotes").select("id, discount, lead_id").eq("status", "approved")
      .gte("approved_at", startTs).lt("approved_at", endTs),
    supabase.from("quotes").select("id, valid_until, status").in("status", ["draft", "sent"]).not("valid_until", "is", null),
    supabase.from("crm_tasks").select("id, due_date, assignee_id").eq("status", "open").limit(500),
  ]);
  const approvedIds = (approvedQuotes ?? []).map((q) => q.id);
  const { data: approvedLines } = approvedIds.length
    ? await supabase.from("quote_items").select("quote_id, quantity, unit_price, recurring").in("quote_id", approvedIds)
    : { data: [] };
  const salesValue = (approvedQuotes ?? []).reduce((sum, q) => {
    const lines = (approvedLines ?? []).filter((l) => l.quote_id === q.id && !l.recurring);
    const gross = lines.reduce((acc, l) => acc + Number(l.quantity) * Number(l.unit_price), 0);
    return sum + Math.max(0, gross - Number(q.discount ?? 0));
  }, 0);
  const expiringQuotes = (openQuotes ?? []).filter((q) =>
    ["soon", "expired"].includes(quoteExpiry(q.valid_until, q.status, today).state));
  const overdueTasks = (openTasks ?? []).filter((t) => t.due_date && t.due_date < today);
  const todayTasks = (openTasks ?? []).filter((t) => t.due_date === today);

  const openLeads = leads.data ?? [];
  const pipelineValue = openLeads.reduce((sum, l) => sum + Number(l.estimated_value ?? 0), 0);
  const pipelineWeighted = openLeads.reduce((sum, l) => sum + weightedValue(l.estimated_value, l.stage), 0);
  const newLeads = openLeads.filter((l) => l.stage === "new");
  const unassigned = openLeads.filter((l) => !l.owner_id);
  const stale = openLeads.filter((l) => l.updated_at < weekAgo);
  const todayAppointments = appointments.data ?? [];
  // Só quem chegou e ainda NÃO foi contactado (etapa Novo). Importação
  // "Contatos do celular" não entra aqui; ao virar Contato feito, some.
  const arrivals = openLeads
    .filter((l) => l.stage === "new" && /^(Fabrisia|Agendamento|Checklist|Feira|Parceiro)/.test(l.source ?? ""))
    .slice(0, 10);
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
  let demoTabs: Record<string, number> | null = null;
  let visits: {
    byPage: Record<string, number>;
    byChannel: Record<string, number>;
    total: number;
    last: { page: string; channel: string | null; at: string }[];
  } | null = null;
  if (isAdmin) {
    const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: events } = await supabase
      .from("fabrisia_events")
      .select("event, detail, channel, created_at")
      .gte("created_at", monthAgo)
      .order("created_at", { ascending: false })
      .limit(5000);
    if (events) {
      fabrisia = { conversa: 0, prompt_montado: 0, lead_criado: 0 };
      demoTabs = { agendamento: 0, loja: 0, landing: 0, crm: 0 };
      visits = {
        byPage: { apresentacao: 0, cartao: 0, demonstracao: 0, checklist: 0, feira: 0, agendamento: 0, contato: 0, parceiro: 0 },
        byChannel: {},
        total: 0,
        last: [],
      };
      for (const e of events) {
        if (e.event in fabrisia) fabrisia[e.event as keyof typeof fabrisia]++;
        if (e.event === "demo_aba" && e.detail && e.detail in demoTabs) demoTabs[e.detail]++;
        if (e.event === "visita" && e.detail && e.detail in visits.byPage) {
          visits.byPage[e.detail]++;
          visits.total++;
          const ch = e.channel ?? "direto";
          visits.byChannel[ch] = (visits.byChannel[ch] ?? 0) + 1;
          if (visits.last.length < 10) {
            visits.last.push({ page: e.detail, channel: e.channel, at: e.created_at });
          }
        }
      }
    }
  }

  // Item 100 — ranking mensal de canal: leads que chegaram no mês e
  // vendas (orçamentos aprovados no mês) por canal de origem do lead.
  // Canal vem de leads.channel (migration 0017); antes dela, é deduzido
  // do texto de origem, sem inventar canal onde não dá para saber.
  let channelRanking: { channel: string; leads: number; sales: number; salesValue: number }[] | null = null;
  if (isAdmin) {
    const [{ data: monthLeads }, { data: saleLeads }] = await Promise.all([
      supabase.from("leads").select("channel, source")
        .gte("created_at", startTs).lt("created_at", endTs).limit(5000),
      (approvedQuotes ?? []).some((q) => q.lead_id)
        ? supabase.from("leads").select("id, channel, source")
            .in("id", (approvedQuotes ?? []).map((q) => q.lead_id).filter(Boolean) as string[])
        : Promise.resolve({ data: [] as { id: string; channel: string | null; source: string | null }[] }),
    ]);
    const byChannel = new Map<string, { channel: string; leads: number; sales: number; salesValue: number }>();
    const row = (ch: string | null) => {
      const key = ch ?? "sem_canal";
      if (!byChannel.has(key)) byChannel.set(key, { channel: key, leads: 0, sales: 0, salesValue: 0 });
      return byChannel.get(key)!;
    };
    for (const l of monthLeads ?? []) {
      row(l.channel ?? channelFromSource(l.source)).leads++;
    }
    const leadChannel = new Map(
      (saleLeads ?? []).map((l) => [l.id, l.channel ?? channelFromSource(l.source)]),
    );
    for (const q of approvedQuotes ?? []) {
      const lines = (approvedLines ?? []).filter((l) => l.quote_id === q.id && !l.recurring);
      const gross = lines.reduce((acc, l) => acc + Number(l.quantity) * Number(l.unit_price), 0);
      const r = row(q.lead_id ? (leadChannel.get(q.lead_id) ?? null) : null);
      r.sales++;
      r.salesValue += Math.max(0, gross - Number(q.discount ?? 0));
    }
    channelRanking = [...byChannel.values()]
      .filter((r) => r.leads > 0 || r.sales > 0)
      .sort((a, b) => b.sales - a.sales || b.salesValue - a.salesValue || b.leads - a.leads);
  }

  const cards = [
    { label: "Clientes ativos", value: clients.count ?? 0, href: "/clients" },
    { label: "Leads em negociação", value: openLeads.length, href: "/leads" },
    { label: "Valor em negociação", value: formatBRL(pipelineValue), href: "/leads" },
    { label: "Valor esperado (ponderado)", value: formatBRL(pipelineWeighted), href: "/leads" },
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
      label: "Orçamentos vencidos ou vencendo",
      value: expiringQuotes.length,
      href: "/quotes?vencendo=1",
      hint: "Validade acabando: prorrogue ou cobre uma resposta gentil.",
    },
    {
      label: "Tarefas vencidas ou para hoje",
      value: overdueTasks.length + todayTasks.length,
      href: overdueTasks.length > 0 ? "/tarefas?filtro=vencidas" : "/tarefas?filtro=hoje",
      hint: overdueTasks.length > 0
        ? `${overdueTasks.length} vencida${overdueTasks.length === 1 ? "" : "s"} · ${todayTasks.length} para hoje.`
        : "Nenhuma tarefa vencida. Veja as de hoje.",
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
      <p className="mb-6 text-ink-soft">{cargoLabel(profile)}</p>
      <SectionTabs tabs={SECTION_TABS.painel} activeHref="/dashboard" profile={profile} />

      <section aria-label="Clientes que chegaram" className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">🔔 Clientes que chegaram pela Fabrisia e pelo agendamento</h2>
        {arrivals.length === 0 ? (
          <Card className="p-4 text-sm text-ink-soft">
            Ninguém esperando primeiro contato. Quando um cliente deixar nome e telefone com a Fabrisia ou agendar
            um horário, ele aparece nesta lista; depois que você marcar como contactado, ele sai daqui.
          </Card>
        ) : (
          <div className="space-y-3">
            {arrivals.map((l) => {
              const wa = waNumber(l.phone);
              const first = (l.name ?? "").split(" ")[0];
              const waLink = wa
                ? `https://wa.me/${wa}?text=${encodeURIComponent(`Olá, ${first}! Sou o Pablo, da Garcia Digital. Vi que você falou com a Fabrisia e quero te ajudar com seu projeto.`)}`
                : null;
              const when = new Date(l.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
              const hasPrompt = (l.notes ?? "").includes("PROMPT DO PROJETO ACEITO");
              return (
                <Card key={l.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{l.company ?? l.name}</p>
                    <p className="text-xs text-ink-soft">
                      {l.source} · chegou em {when}
                      {l.phone ? ` · ${l.phone}` : ""}
                      {hasPrompt ? " · prompt do projeto aceito" : ""}
                    </p>
                  </div>
                  {waLink && (
                    <a href={waLink} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark">
                      Conversar no WhatsApp
                    </a>
                  )}
                  <Link href={`/leads/${l.id}`} className="inline-flex h-10 items-center rounded-md border border-line bg-white px-4 text-sm font-semibold hover:bg-paper">
                    Abrir cadastro
                  </Link>
                  <form action={changeStage.bind(null, l.id)}>
                    <input type="hidden" name="stage" value="contacted" />
                    <button type="submit" className="inline-flex h-10 items-center rounded-md border border-line bg-white px-4 text-sm font-semibold hover:bg-paper">
                      Marcar como contactado
                    </button>
                  </form>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section aria-label="Meta do mês" className="mb-8">
        <MonthlyGoalCard
          monthLabel={monthLabel}
          monthValue={ym}
          goal={(goalRow as MonthlyGoal | null) ?? null}
          leadsThisMonth={leadsMonth.count ?? 0}
          salesThisMonth={(approvedQuotes ?? []).length}
          salesValueThisMonth={salesValue}
          isAdmin={isAdmin}
        />
      </section>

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
              { label: "Conversas na apresentação — clique para ver o que perguntaram", value: fabrisia.conversa, href: "/fabrisia-conversas" },
              { label: "Prompts de projeto montados — clique para ver", value: fabrisia.prompt_montado, href: "/fabrisia-conversas" },
              { label: "Leads criados pela Fabrisia — clique para ver quem são", value: fabrisia.lead_criado, href: "/leads?q=Fabrisia" },
            ].map((m) => (
              <Link key={m.label} href={m.href} className="block">
                <Card className="h-full p-4 transition-colors hover:border-accent">
                  <p className="text-sm text-ink-soft">{m.label}</p>
                  <p className="mt-1 text-3xl font-semibold">{m.value}</p>
                </Card>
              </Link>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-mute">
            {fabrisia.conversa + fabrisia.prompt_montado > 0
              ? `Conversão conversa → lead: ${Math.round((fabrisia.lead_criado / Math.max(1, fabrisia.conversa + fabrisia.prompt_montado)) * 100)}%.`
              : "As métricas começam a contar a partir de agora."}
          </p>
        </section>
      )}

      {visits && (
        <section aria-label="Visitas às páginas" className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Visitas às páginas · últimos 30 dias</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Apresentação", value: visits.byPage.apresentacao },
              { label: "Cartão digital", value: visits.byPage.cartao },
              { label: "Demonstração", value: visits.byPage.demonstracao },
              { label: "Checklist", value: visits.byPage.checklist },
              { label: "Feira/evento", value: visits.byPage.feira },
              { label: "Agendamento", value: visits.byPage.agendamento },
              { label: "Contato", value: visits.byPage.contato },
              { label: "Parceiro", value: visits.byPage.parceiro },
            ].map((m) => (
              <Card key={m.label} className="p-4">
                <p className="text-sm text-ink-soft">{m.label}</p>
                <p className="mt-1 text-3xl font-semibold">{m.value}</p>
              </Card>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-mute">
            {visits.total > 0
              ? `Total: ${visits.total} visita${visits.total === 1 ? "" : "s"} · por canal: ${Object.entries(visits.byChannel)
                  .sort((a, b) => b[1] - a[1])
                  .map(([ch, n]) => `${channelLabel(ch === "direto" ? "direto" : ch)} ${n}`)
                  .join(" · ")}.`
              : "Nenhuma visita registrada ainda. Só de abrir a página já conta, mesmo sem clicar em nada."}
          </p>
          {visits.last.length > 0 && (
            <Card className="mt-3 p-4">
              <p className="mb-2 text-sm font-medium">Últimas visitas</p>
              <ul className="space-y-1 text-sm text-ink-soft">
                {visits.last.map((v, i) => (
                  <li key={i}>
                    {new Date(v.at).toLocaleString("pt-BR", {
                      timeZone: "America/Sao_Paulo",
                      day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
                    })}{" "}
                    · {v.page}
                    {v.channel ? ` · veio de: ${channelLabel(v.channel)}` : " · acesso direto"}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <p className="mt-2 text-xs text-ink-mute">
            Visita é anônima: mostra quantas pessoas abriram cada página e de onde vieram, mas não quem são.
            Quem deixa nome e telefone aparece na lista de clientes que chegaram, no topo do painel.
          </p>
        </section>
      )}

      {channelRanking && (
        <section aria-label="Ranking de canal do mês" className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Ranking de canal · {monthLabel}</h2>
          {channelRanking.length === 0 ? (
            <Card className="p-4 text-sm text-ink-soft">
              Nenhum lead ou venda neste mês ainda. Quando chegarem, aqui aparece qual canal
              (Google, QR impresso, status, parceiro…) trouxe mais lead e mais venda.
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-mute">
                    <th className="px-4 py-3 font-medium">Canal</th>
                    <th className="px-4 py-3 text-right font-medium">Leads no mês</th>
                    <th className="px-4 py-3 text-right font-medium">Vendas no mês</th>
                    <th className="px-4 py-3 text-right font-medium">Valor vendido</th>
                  </tr>
                </thead>
                <tbody>
                  {channelRanking.map((r, i) => (
                    <tr key={r.channel} className="border-b border-line last:border-b-0">
                      <td className="px-4 py-3 font-medium">
                        {i === 0 && (r.sales > 0 || r.leads > 0) ? "🏆 " : ""}
                        {channelLabel(r.channel)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{r.leads}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{r.sales}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatBRL(r.salesValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
          <p className="mt-2 text-xs text-ink-mute">
            Lead conta no mês em que chegou; venda é orçamento aprovado no mês, pelo canal de
            origem do lead. Links por canal prontos em{" "}
            <Link href="/crescimento" className="text-accent-dark underline">Crescimento</Link>.
          </p>
        </section>
      )}

      {demoTabs && (
        <section aria-label="Cliques da demonstração" className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Cliques da demonstração · últimos 30 dias</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: "Agendamento", value: demoTabs.agendamento },
              { label: "Loja virtual", value: demoTabs.loja },
              { label: "Landing page", value: demoTabs.landing },
              { label: "Garcia CRM", value: demoTabs.crm },
            ].map((m) => (
              <Card key={m.label} className="p-4">
                <p className="text-sm text-ink-soft">{m.label}</p>
                <p className="mt-1 text-3xl font-semibold">{m.value}</p>
              </Card>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-mute">Cada toque numa aba da demonstração pública conta um clique aqui.</p>
        </section>
      )}

      <footer className="mt-12 flex flex-col items-center gap-2 rounded-lg bg-black px-6 py-6">
        <img src="/logo-dark.png" alt="Garcia Digital" className="h-24 w-auto" />
        <p className="text-xs text-white/60">Gestão, relacionamento e tecnologia em um só lugar.</p>
      </footer>
    </div>
  );
}
