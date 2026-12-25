import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { RatingCard } from "@/modules/clients/rating-card";
import { PortalAccessCard } from "@/modules/clients/portal-access-card";
import { DeleteClientCard } from "@/modules/clients/delete-client-card";
import { BookingCard } from "@/modules/clients/booking-card";
import { getOrigin } from "@/lib/origin";
import { formatBRL, formatDate, formatDocument } from "@/lib/utils";
import type { Client, ClientRating } from "@/types/database";
import { ClientTimeline, TasksPanel, type TimelineEvent } from "@/modules/crm-forte/panels";
import { WhatsappTemplatePicker } from "@/modules/crm-forte/components";
import { getTasksFor, getWhatsappTemplates } from "@/modules/crm-forte/data";
import { stageLabel, kindLabel } from "@/modules/leads/constants";
import { quoteStatus } from "@/lib/quotes";
import { contractStatus } from "@/modules/contracts/constants";

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-ink-mute">{label}</dt>
      <dd className="text-sm">{value || "—"}</dd>
    </div>
  );
}

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile();
  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase.from("clients").select("*").eq("id", id).single();
  if (!data) notFound();
  const client = data as Client;

  // A avaliação só é consultada para administradores (o banco também bloqueia os demais).
  const isAdmin = profile.role === "admin";
  const origin = await getOrigin();
  const [{ data: contracts }, { data: tickets }, ratingRes, portalRes] = await Promise.all([
    supabase.from("contracts").select("id, title, status, monthly_value").eq("client_id", id).order("created_at", { ascending: false }).limit(5),
    supabase.from("tickets").select("id, protocol, title, status, created_at").eq("client_id", id).order("created_at", { ascending: false }).limit(5),
    isAdmin ? supabase.from("client_ratings").select("*").eq("client_id", id).maybeSingle() : Promise.resolve({ data: null }),
    isAdmin ? supabase.from("profiles").select("id, active").eq("client_id", id).eq("role", "client").maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const address = [client.street, client.number, client.complement, client.district, client.city, client.state]
    .filter(Boolean).join(", ");

  // 50 · Linha do tempo completa + tarefas + modelos de WhatsApp
  const [
    templates, tasks,
    { data: staff }, { data: interactions }, { data: clientQuotes },
    { data: allContracts }, { data: allTickets }, { data: docs },
    { data: appts }, { data: originLeads }, paymentsRes,
  ] = await Promise.all([
    getWhatsappTemplates(supabase),
    getTasksFor(supabase, { clientId: id }),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "employee"]).eq("active", true),
    supabase.from("interactions").select("id, kind, summary, occurred_at").eq("client_id", id)
      .order("occurred_at", { ascending: false }).limit(200),
    supabase.from("quotes").select("id, number, title, status, created_at, approved_at").eq("client_id", id)
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("contracts").select("id, title, status, monthly_value, created_at").eq("client_id", id)
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("tickets").select("id, protocol, title, status, created_at, closed_at").eq("client_id", id)
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("documents").select("id, name, category, created_at").eq("client_id", id)
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("appointments").select("id, title, starts_at, done").eq("client_id", id)
      .order("starts_at", { ascending: false }).limit(100),
    supabase.from("leads").select("id, name, company, source, stage, created_at").eq("client_id", id).limit(20),
    // Financeiro na linha do tempo: somente administrador.
    isAdmin
      ? supabase.from("payments").select("id, description, amount, due_date, paid_at, status, created_at")
          .eq("client_id", id).order("due_date", { ascending: false }).limit(100)
      : Promise.resolve({ data: [] }),
  ]);
  const staffNames = new Map((staff ?? []).map((x) => [x.id, x.full_name]));

  const leadIds = (originLeads ?? []).map((l) => l.id);
  const contractIds = (allContracts ?? []).map((c) => c.id);
  const [{ data: stageHistory }, { data: signatures }] = await Promise.all([
    leadIds.length
      ? supabase.from("lead_stage_history").select("lead_id, stage, entered_at").in("lead_id", leadIds).limit(200)
      : Promise.resolve({ data: [] }),
    contractIds.length
      ? supabase.from("contract_signatures").select("id, contract_id, signer_name, signed_at")
          .in("contract_id", contractIds).limit(100)
      : Promise.resolve({ data: [] }),
  ]);

  const timeline: TimelineEvent[] = [
    { at: client.created_at, kind: "cadastro", title: "Cliente cadastrado", detail: client.notes },
    ...(originLeads ?? []).map((l) => ({
      at: l.created_at, kind: "lead", href: `/leads/${l.id}`,
      title: `Chegou como lead: ${l.company ?? l.name}`,
      detail: [l.source ? `Origem: ${l.source}` : null, `Etapa: ${stageLabel(l.stage)}`].filter(Boolean).join(" · "),
    })),
    ...(stageHistory ?? []).map((h) => ({
      at: h.entered_at, kind: "etapa", href: `/leads/${h.lead_id}`,
      title: `Lead entrou em "${stageLabel(h.stage)}"`,
    })),
    ...(interactions ?? []).map((i) => ({
      at: i.occurred_at, kind: "conversa",
      title: kindLabel(i.kind), detail: i.summary,
    })),
    ...(clientQuotes ?? []).flatMap((q) => [
      {
        at: q.created_at, kind: "orcamento", href: `/quotes/${q.id}`,
        title: `Orçamento ${q.number} criado: ${q.title}`,
        detail: quoteStatus(q.status).label,
      },
      ...(q.approved_at ? [{
        at: q.approved_at, kind: "orcamento", href: `/quotes/${q.id}`,
        title: `Orçamento ${q.number} aprovado`,
      }] : []),
    ]),
    ...(allContracts ?? []).map((c) => ({
      at: c.created_at, kind: "contrato", href: `/contracts/${c.id}`,
      title: `Contrato: ${c.title}`,
      detail: `${contractStatus(c.status).label} · ${formatBRL(Number(c.monthly_value))}/mês`,
    })),
    ...(signatures ?? []).map((sig) => ({
      at: sig.signed_at, kind: "assinatura", href: `/contracts/${sig.contract_id}`,
      title: `Contrato assinado por ${sig.signer_name}`,
    })),
    ...(allTickets ?? []).flatMap((t) => [
      {
        at: t.created_at, kind: "chamado", href: `/tickets/${t.id}`,
        title: `Chamado ${t.protocol} aberto: ${t.title}`, detail: t.status,
      },
      ...(t.closed_at ? [{
        at: t.closed_at, kind: "chamado", href: `/tickets/${t.id}`,
        title: `Chamado ${t.protocol} encerrado`,
      }] : []),
    ]),
    ...(docs ?? []).map((d) => ({
      at: d.created_at, kind: "documento", href: `/documents?cliente=${id}`,
      title: `Documento: ${d.name}`, detail: d.category,
    })),
    ...(appts ?? []).map((a) => ({
      at: a.starts_at, kind: "compromisso", href: "/agenda",
      title: a.title, detail: a.done ? "Concluído" : "Agendado",
    })),
    ...tasks.map((t) => ({
      at: t.completed_at ?? t.created_at, kind: "tarefa", href: "/tarefas",
      title: t.status === "done" ? `Tarefa concluída: ${t.title}` : `Tarefa criada: ${t.title}`,
      detail: t.due_date ? `Prazo ${formatDate(t.due_date)}` : null,
    })),
    ...((paymentsRes.data ?? []) as { id: string; description: string | null; amount: number; due_date: string; paid_at: string | null; status: string; created_at: string }[]).map((pay) => ({
      at: pay.paid_at ? `${pay.paid_at}T12:00:00-03:00` : pay.created_at,
      kind: "pagamento", href: "/finance",
      title: pay.description ?? "Cobrança",
      detail: `${formatBRL(Number(pay.amount))} · ${pay.status === "paid" ? "pago" : `vence ${formatDate(pay.due_date)}`}`,
    })),
  ];

  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{client.name}</h1>
          <p className="text-sm text-ink-soft">
            {client.type === "pj" ? "Pessoa jurídica" : "Pessoa física"} · cliente desde {formatDate(client.created_at)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/quotes/new?cliente=${id}`} className={linkButtonClass("outline")}>Novo orçamento</Link>
          <Link href={`/tickets/new?cliente=${id}`} className={linkButtonClass("outline")}>Novo chamado</Link>
          <Link href={`/documents?cliente=${id}`} className={linkButtonClass("outline")}>Documentos</Link>
          <Link href={`/portal-clientes?cliente=${id}`} className={linkButtonClass("outline")}>Portal do cliente</Link>
          {isAdmin && <Link href={`/contracts/new?cliente=${id}`} className={linkButtonClass("outline")}>Novo contrato</Link>}
          <Link href={`/clients/${id}/edit`} className={linkButtonClass("outline")}><Pencil size={15} /> Editar</Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-6">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Row label="CPF ou CNPJ" value={formatDocument(client.document)} />
              <Row label="Situação" value={client.status === "active" ? "Ativo" : "Inativo"} />
              <Row label="E-mail" value={client.email} />
              <Row label="Telefone" value={client.phone} />
              <div className="sm:col-span-2"><Row label="Endereço" value={address ? `${address} · CEP ${client.zip ?? "—"}` : null} /></div>
              <div className="sm:col-span-2"><Row label="Observações" value={client.notes} /></div>
            </dl>
          </Card>

          <Card className="p-6">
            <h2 className="mb-3 font-semibold">Contratos</h2>
            {(contracts ?? []).length === 0 && <p className="text-sm text-ink-soft">Nenhum contrato vinculado.</p>}
            <ul className="divide-y divide-line">
              {(contracts ?? []).map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                  <span>{c.title}</span>
                  <span className="flex items-center gap-3">
                    <span className="text-ink-soft">{formatBRL(c.monthly_value)}/mês</span>
                    <Badge tone={c.status === "active" ? "accent" : "neutral"}>{c.status}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-6">
            <h2 className="mb-3 font-semibold">Chamados</h2>
            {(tickets ?? []).length === 0 && <p className="text-sm text-ink-soft">Nenhum chamado registrado.</p>}
            <ul className="divide-y divide-line">
              {(tickets ?? []).map((t) => (
                <li key={t.id} className="flex items-center justify-between py-2 text-sm">
                  <span>{t.protocol} · {t.title}</span>
                  <Badge>{t.status}</Badge>
                </li>
              ))}
            </ul>
          </Card>
          <ClientTimeline events={timeline} />

          <TasksPanel
            tasks={tasks} staff={staff ?? []} names={staffNames} clientId={id}
            backTo={`/clients/${id}`} currentUserId={profile.id} isAdmin={isAdmin}
          />
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="mb-1 font-semibold">Mensagem de WhatsApp</h2>
            <p className="mb-3 text-sm text-ink-soft">Modelo por situação, já com o nome do cliente.</p>
            <WhatsappTemplatePicker
              templates={templates} phone={client.phone}
              nome={client.name} empresa={client.name}
              apresentacao={`${origin}/apresentacao`}
            />
          </Card>
          <BookingCard clientId={id} origin={origin} slug={client.booking_slug} enabled={client.booking_enabled} services={client.booking_services}
            openHour={client.booking_open_hour ?? 8} closeHour={client.booking_close_hour ?? 18}
            lunchStart={client.booking_lunch_start ?? null} lunchEnd={client.booking_lunch_end ?? null}
            professionals={client.booking_professionals ?? null} clubPlans={client.booking_club_plans ?? null} />
        {isAdmin && (
          <>
            <RatingCard clientId={id} rating={(ratingRes.data as ClientRating | null) ?? null} />
            <PortalAccessCard
              clientId={id} clientName={client.name} clientPhone={client.phone} origin={origin}
              hasAccess={!!portalRes.data} active={!!portalRes.data?.active}
            />
            <DeleteClientCard clientId={id} clientName={client.name} />
          </>
        )}
        </div>
      </div>
    </div>
  );
}
