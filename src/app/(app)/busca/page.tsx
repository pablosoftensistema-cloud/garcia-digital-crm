import Link from "next/link";
import { Search } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { formatBRL, formatDate } from "@/lib/utils";
import { stageLabel } from "@/modules/leads/constants";
import { quoteStatus } from "@/lib/quotes";
import { contractStatus } from "@/modules/contracts/constants";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";

// 37 · Busca global no CRM: clientes, leads, orçamentos, contratos,
// chamados, produtos, documentos, compromissos e tarefas (financeiro só admin).

const norm = (s: unknown) =>
  String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const digits = (s: unknown) => String(s ?? "").replace(/\D/g, "");

type Hit = { href: string; title: string; detail: string };
type Group = { label: string; hits: Hit[] };

export default async function BuscaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const profile = await requireModule("busca");
  const isAdmin = profile.role === "admin";
  const { q = "" } = await searchParams;
  const term = q.trim();
  const supabase = await createClient();

  let groups: Group[] = [];
  if (term.length >= 2) {
    const t = norm(term);
    const d = digits(term);
    const match = (...fields: unknown[]) =>
      fields.some((f) => norm(f).includes(t)) ||
      (d.length >= 4 && fields.some((f) => digits(f).includes(d)));

    const [clients, leads, quotes, contracts, tickets, products, documentsRes, appointments, tasks, payments] =
      await Promise.all([
        supabase.from("clients").select("id, name, email, phone, document, city, status").order("name").limit(1000),
        supabase.from("leads").select("id, name, company, email, phone, source, stage, business_segment").order("updated_at", { ascending: false }).limit(1000),
        supabase.from("quotes").select("id, number, title, status, valid_until, clients(name), leads(name, company)").order("created_at", { ascending: false }).limit(1000),
        supabase.from("contracts").select("id, title, status, monthly_value, clients(name)").order("created_at", { ascending: false }).limit(1000),
        supabase.from("tickets").select("id, protocol, title, status, clients(name)").order("created_at", { ascending: false }).limit(1000),
        supabase.from("products").select("id, name, description, price, recurring, active").order("name").limit(1000),
        supabase.from("documents").select("id, name, category, client_id, lead_id, clients(name)").order("created_at", { ascending: false }).limit(1000),
        supabase.from("appointments").select("id, title, starts_at, notes, clients(name), leads(name, company)").order("starts_at", { ascending: false }).limit(1000),
        supabase.from("crm_tasks").select("id, title, description, status, due_date, lead_id, client_id").order("created_at", { ascending: false }).limit(1000),
        isAdmin
          ? supabase.from("payments").select("id, description, amount, due_date, status, clients(name)").order("due_date", { ascending: false }).limit(1000)
          : Promise.resolve({ data: [] }),
      ]);

    const party = (row: { clients?: unknown; leads?: unknown }) => {
      const c = row.clients as { name: string } | null;
      const l = row.leads as { name: string; company: string | null } | null;
      return c?.name ?? l?.company ?? l?.name ?? "";
    };

    // Antes da migration 0013, documents não tem lead_id: repete sem a coluna.
    const documents = documentsRes.error
      ? await supabase.from("documents").select("id, name, category, client_id, clients(name)")
          .order("created_at", { ascending: false }).limit(1000)
      : documentsRes;

    groups = [
      {
        label: "Clientes",
        hits: (clients.data ?? []).filter((c) => match(c.name, c.email, c.phone, c.document, c.city))
          .slice(0, 10).map((c) => ({
            href: `/clients/${c.id}`, title: c.name,
            detail: [c.phone, c.email, c.city, c.status === "active" ? "Ativo" : "Inativo"].filter(Boolean).join(" · "),
          })),
      },
      {
        label: "Leads",
        hits: (leads.data ?? []).filter((l) => match(l.name, l.company, l.email, l.phone, l.source, l.business_segment))
          .slice(0, 10).map((l) => ({
            href: `/leads/${l.id}`, title: l.company ?? l.name,
            detail: [l.company ? l.name : null, stageLabel(l.stage), l.phone, l.source].filter(Boolean).join(" · "),
          })),
      },
      {
        label: "Orçamentos",
        hits: (quotes.data ?? []).filter((x) => match(x.number, x.title, party(x)))
          .slice(0, 10).map((x) => ({
            href: `/quotes/${x.id}`, title: `${x.number} · ${x.title}`,
            detail: [party(x), quoteStatus(x.status).label, x.valid_until ? `válido até ${formatDate(x.valid_until)}` : null].filter(Boolean).join(" · "),
          })),
      },
      {
        label: "Contratos",
        hits: (contracts.data ?? []).filter((x) => match(x.title, party(x)))
          .slice(0, 10).map((x) => ({
            href: `/contracts/${x.id}`, title: x.title,
            detail: [party(x), contractStatus(x.status).label, `${formatBRL(Number(x.monthly_value))}/mês`].filter(Boolean).join(" · "),
          })),
      },
      {
        label: "Chamados",
        hits: (tickets.data ?? []).filter((x) => match(x.protocol, x.title, party(x)))
          .slice(0, 10).map((x) => ({
            href: `/tickets/${x.id}`, title: `${x.protocol} · ${x.title}`,
            detail: [party(x), x.status].filter(Boolean).join(" · "),
          })),
      },
      {
        label: "Tarefas",
        hits: (tasks.data ?? []).filter((x) => match(x.title, x.description))
          .slice(0, 10).map((x) => ({
            href: x.lead_id ? `/leads/${x.lead_id}` : x.client_id ? `/clients/${x.client_id}` : "/tarefas",
            title: x.title,
            detail: [x.status === "done" ? "Concluída" : "Aberta", x.due_date ? `prazo ${formatDate(x.due_date)}` : null].filter(Boolean).join(" · "),
          })),
      },
      {
        label: "Compromissos",
        hits: (appointments.data ?? []).filter((x) => match(x.title, x.notes, party(x)))
          .slice(0, 10).map((x) => ({
            href: "/agenda", title: x.title,
            detail: [formatDate(x.starts_at), party(x)].filter(Boolean).join(" · "),
          })),
      },
      {
        label: "Produtos e serviços",
        hits: (products.data ?? []).filter((x) => match(x.name, x.description))
          .slice(0, 10).map((x) => ({
            href: `/products/${x.id}/edit`, title: x.name,
            detail: `${formatBRL(Number(x.price))}${x.recurring ? "/mês" : ""}${x.active ? "" : " · inativo"}`,
          })),
      },
      {
        label: "Documentos",
        hits: (documents.data ?? []).filter((x) => match(x.name, x.category, party(x)))
          .slice(0, 10).map((x) => ({
            href: "lead_id" in x && x.lead_id ? `/leads/${x.lead_id}` : x.client_id ? `/documents?cliente=${x.client_id}` : "/documents",
            title: x.name,
            detail: [x.category, party(x)].filter(Boolean).join(" · "),
          })),
      },
      ...(isAdmin ? [{
        label: "Cobranças (financeiro)",
        hits: (payments.data ?? []).filter((x) => match(x.description, party(x)))
          .slice(0, 10).map((x) => ({
            href: "/finance", title: x.description ?? "Cobrança",
            detail: [party(x), formatBRL(Number(x.amount)), `vence ${formatDate(x.due_date)}`, x.status].filter(Boolean).join(" · "),
          })),
      }] : []),
    ].filter((g) => g.hits.length > 0);
  }

  const total = groups.reduce((s, g) => s + g.hits.length, 0);

  return (
    <div className="max-w-4xl">
      <SectionTabs tabs={SECTION_TABS.painel} activeHref="/busca" profile={profile} />
      <h1 className="text-2xl font-semibold">Busca no CRM</h1>
      <p className="mb-6 text-sm text-ink-soft">
        Procura em clientes, leads, orçamentos, contratos, chamados, tarefas, agenda, produtos e documentos
        {isAdmin ? " e cobranças" : ""}. Aceita nome, empresa, telefone, e-mail, número do orçamento ou protocolo.
      </p>
      <form method="get" role="search" className="mb-6 flex gap-2">
        <label className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" aria-hidden />
          <input
            name="q" defaultValue={q} autoFocus
            placeholder="Ex.: Maria, 11999998888, ORC-2026, GD-2026"
            aria-label="Buscar em todo o CRM"
            className="h-11 w-full rounded-md border border-line bg-white pl-9 pr-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          />
        </label>
        <button type="submit" className="h-11 rounded-md bg-accent px-5 text-sm font-medium text-white hover:bg-accent-dark">
          Buscar
        </button>
      </form>

      {term.length > 0 && term.length < 2 && (
        <p className="text-sm text-ink-soft">Digite pelo menos 2 caracteres para buscar.</p>
      )}
      {term.length >= 2 && total === 0 && (
        <Card className="p-6 text-sm text-ink-soft">
          Nada encontrado para “{term}”. Confira a grafia ou tente só parte do nome/telefone.
        </Card>
      )}
      {total > 0 && (
        <p className="mb-4 text-sm text-ink-soft">{total} resultado{total === 1 ? "" : "s"} para “{term}”.</p>
      )}
      <div className="space-y-6">
        {groups.map((group) => (
          <section key={group.label} aria-label={group.label}>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-mute">{group.label}</h2>
            <Card className="divide-y divide-line">
              {group.hits.map((hit) => (
                <Link key={`${hit.href}-${hit.title}`} href={hit.href} className="block p-4 hover:bg-paper">
                  <p className="font-medium">{hit.title}</p>
                  {hit.detail && <p className="truncate text-sm text-ink-soft">{hit.detail}</p>}
                </Link>
              ))}
            </Card>
          </section>
        ))}
      </div>
    </div>
  );
}
