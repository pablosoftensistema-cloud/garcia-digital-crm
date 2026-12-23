import Link from "next/link";
import { Cake, Download, ExternalLink, MessageCircle, Star } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { CopyTextButton } from "@/components/copy-text-button";
import {
  AnnouncementForm, ApprovalForm, MaintenanceForm, PortalChatForm, ProjectForm,
  StageForm, TrainingVideoForm,
} from "@/modules/portal/components";
import {
  deleteAnnouncement, deleteStage, deleteTrainingVideo, markBirthdaySent,
  markChatReadByStaff, referralToLead, toggleAnnouncement, toggleTrainingVideo,
  updateMaintenanceStatus, updateProjectStatus, updateReferralStatus, updateStageStatus,
} from "@/modules/portal/actions";
import {
  MAINTENANCE_STATUS, PROJECT_STATUS, REFERRAL_STATUS, STAGE_STATUS,
  approvalStatusLabel, approvalTone, birthdayMessage, daysUntil, maintenanceStatusLabel,
  nextBirthday, projectProgress, projectStatusLabel, referralStatusLabel,
  stageStatusLabel, stageTone,
} from "@/modules/portal/constants";
import { waNumber } from "@/lib/contacts";
import { formatDate, formatDateTime, todayISO } from "@/lib/utils";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";

// Lote 5 — gestão do portal do cliente pela equipe (itens 66–75).
// Filtre por cliente para projeto/etapas/aprovações/chat/manutenção;
// indicações, satisfação, aniversários, mural e vídeos são gerais.
export default async function PortalClientsPage({
  searchParams,
}: { searchParams: Promise<{ cliente?: string }> }) {
  const profile = await requireModule("portal-clientes");
  const isAdmin = profile.role === "admin";
  const { cliente = "" } = await searchParams;
  const supabase = await createClient();
  const today = todayISO();

  const { data: clients } = await supabase.from("clients")
    .select("id, name, phone, birth_date, birthday_opt_in, birthday_last_sent_year, status")
    .order("name");
  const clientOptions = (clients ?? []).map((c) => ({ id: c.id, name: c.name }));
  const selected = cliente && (clients ?? []).some((c) => c.id === cliente) ? cliente : "";
  const selectedName = (clients ?? []).find((c) => c.id === selected)?.name;

  let projectsQ = supabase.from("portal_projects")
    .select("id, client_id, title, description, status, visible_to_client, created_at")
    .order("created_at", { ascending: false }).limit(100);
  let approvalsQ = supabase.from("portal_approvals")
    .select("id, client_id, project_id, title, preview_url, status, client_comment, decided_at, created_at")
    .order("created_at", { ascending: false }).limit(100);
  let maintenanceQ = supabase.from("portal_maintenance")
    .select("id, client_id, title, description, scheduled_date, recurrence_months, status")
    .order("scheduled_date").limit(200);
  if (selected) {
    projectsQ = projectsQ.eq("client_id", selected);
    approvalsQ = approvalsQ.eq("client_id", selected);
    maintenanceQ = maintenanceQ.eq("client_id", selected);
  }

  const [
    { data: projects }, { data: approvals }, { data: maintenance },
    { data: referrals }, { data: surveys }, { data: announcements },
    { data: videos }, { data: unread },
  ] = await Promise.all([
    projectsQ, approvalsQ, maintenanceQ,
    supabase.from("portal_referrals")
      .select("id, referrer_client_id, referred_name, referred_phone, referred_email, notes, status, lead_id, created_at, clients(name)")
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("portal_satisfaction")
      .select("id, client_id, rating, comment, allow_contact, created_at, clients(name, phone)")
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("portal_announcements")
      .select("id, title, body, link_url, link_label, published, published_at, expires_at, created_at")
      .order("created_at", { ascending: false }).limit(50),
    supabase.from("portal_training_videos")
      .select("id, title, description, video_url, position, published, created_at")
      .order("position").order("created_at"),
    supabase.from("portal_messages").select("client_id")
      .eq("author_role", "client").is("read_by_staff_at", null).limit(500),
  ]);
  const { data: portalDocuments } = await supabase.from("documents")
    .select("id, name, client_id").eq("visible_to_client", true)
    .order("created_at", { ascending: false }).limit(200);

  const projectIds = (projects ?? []).map((p) => p.id);
  const [{ data: stages }, { data: projectFiles }, chatRes] = await Promise.all([
    projectIds.length
      ? supabase.from("portal_project_stages")
          .select("id, project_id, title, description, status, position, due_date, completed_at")
          .in("project_id", projectIds).order("position")
      : Promise.resolve({ data: [] }),
    projectIds.length
      ? supabase.from("documents").select("id, project_id, name, visible_to_client, created_at")
          .in("project_id", projectIds).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    selected
      ? supabase.from("portal_messages").select("id, author_role, body, created_at")
          .eq("client_id", selected).order("created_at").limit(200)
      : Promise.resolve({ data: [] }),
  ]);
  const chatMessages = chatRes.data ?? [];

  const clientName = new Map((clients ?? []).map((c) => [c.id, c.name]));
  const unreadByClient = new Map<string, number>();
  for (const m of unread ?? []) unreadByClient.set(m.client_id, (unreadByClient.get(m.client_id) ?? 0) + 1);

  // 72 · Aniversários próximos (só com consentimento), mensagem pronta.
  const birthdays = (clients ?? [])
    .filter((c) => c.status === "active" && c.birthday_opt_in && c.birth_date)
    .map((c) => ({ ...c, next: nextBirthday(c.birth_date, today)! }))
    .map((c) => ({ ...c, inDays: daysUntil(c.next, today) }))
    .filter((c) => c.inDays <= 30)
    .sort((a, b) => a.inDays - b.inDays);

  const avgRating = (surveys ?? []).length
    ? ((surveys ?? []).reduce((s, x) => s + x.rating, 0) / (surveys ?? []).length).toFixed(1).replace(".", ",")
    : null;

  const statusForm = (
    action: (fd: FormData) => Promise<void>,
    options: readonly { value: string; label: string }[],
    current: string,
    extra?: React.ReactNode,
  ) => (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <Select name="status" defaultValue={current} className="max-w-44" aria-label="Situação">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Select>
      {extra}
      <Button type="submit" variant="outline">Salvar</Button>
    </form>
  );

  return (
    <div className="max-w-5xl space-y-10">
      <SectionTabs tabs={SECTION_TABS.portal} activeHref="/portal-clientes" profile={profile} />
      <div>
        <h1 className="text-2xl font-semibold">Portal do cliente</h1>
        <p className="text-sm text-ink-soft">
          Projeto por etapas, aprovação de telas, arquivos, chat, indicações, satisfação,
          aniversários, manutenção, mural e treinamentos. O cliente só vê os próprios dados.
        </p>
      </div>

      <form className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Cliente (projeto, chat e manutenção)</span>
          <Select name="cliente" defaultValue={selected} className="max-w-72">
            <option value="">Todos os clientes</option>
            {clientOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}{unreadByClient.get(c.id) ? ` · ${unreadByClient.get(c.id)} msg nova(s)` : ""}
              </option>
            ))}
          </Select>
        </label>
        <Button type="submit" variant="outline">Filtrar</Button>
        {selected && (
          <Link href={`/clients/${selected}`} className="text-sm font-medium text-accent-dark hover:underline">
            Abrir ficha de {selectedName} →
          </Link>
        )}
      </form>

      {/* 66 · Projetos e etapas + 68 arquivos do projeto */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Projetos e etapas</h2>
        <Card className="p-6"><ProjectForm clients={clientOptions} defaultClient={selected || undefined} /></Card>
        {(projects ?? []).length === 0 && <Card className="p-6"><p className="text-sm text-ink-soft">Nenhum projeto {selected ? "para este cliente" : "criado"} ainda.</p></Card>}
        {(projects ?? []).map((p) => {
          const own = (stages ?? []).filter((s) => s.project_id === p.id);
          const files = (projectFiles ?? []).filter((f) => f.project_id === p.id);
          return (
            <Card key={p.id} className="space-y-4 p-6">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-semibold">{p.title}</h3>
                <span className="text-sm text-ink-soft">{clientName.get(p.client_id) ?? "—"}</span>
                <Badge tone={p.status === "done" ? "accent" : "neutral"}>{projectStatusLabel(p.status)}</Badge>
                <Badge tone={p.visible_to_client ? "accent" : "warn"}>{p.visible_to_client ? "Visível no portal" : "Oculto do cliente"}</Badge>
                <span className="text-sm text-ink-soft">{projectProgress(own)}% concluído</span>
              </div>
              {p.description && <p className="whitespace-pre-wrap text-sm text-ink-soft">{p.description}</p>}
              {statusForm(updateProjectStatus.bind(null, p.id), PROJECT_STATUS, p.status, (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="visible_to_client" defaultChecked={p.visible_to_client} className="size-4 accent-accent" />
                  Visível ao cliente
                </label>
              ))}
              <ol className="space-y-3">
                {own.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        {s.title} <Badge tone={stageTone(s.status)}>{stageStatusLabel(s.status)}</Badge>
                      </p>
                      <p className="text-xs text-ink-mute">
                        {s.description ?? ""}
                        {s.due_date ? ` · previsão ${formatDate(s.due_date)}` : ""}
                        {s.completed_at ? ` · concluída ${formatDate(s.completed_at)}` : ""}
                      </p>
                    </div>
                    {statusForm(updateStageStatus.bind(null, s.id), STAGE_STATUS, s.status)}
                    <form action={deleteStage.bind(null, s.id)}>
                      <button className="text-sm text-danger hover:underline">Excluir etapa</button>
                    </form>
                  </li>
                ))}
              </ol>
              <div className="border-t border-line pt-4"><StageForm projectId={p.id} /></div>
              <div className="border-t border-line pt-4">
                <h4 className="mb-2 text-sm font-semibold">Arquivos do projeto</h4>
                {files.length === 0
                  ? <p className="text-sm text-ink-soft">Nenhum arquivo ligado. Envie em Documentos escolhendo este projeto e marcando “disponibilizar no portal”.</p>
                  : (
                    <ul className="divide-y divide-line">
                      {files.map((f) => (
                        <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                          <span className="min-w-0 truncate">{f.name}</span>
                          <span className="flex items-center gap-3">
                            <Badge tone={f.visible_to_client ? "accent" : "warn"}>{f.visible_to_client ? "No portal" : "Interno"}</Badge>
                            <a href={`/api/documents/${f.id}`} className="flex items-center gap-1 font-medium text-accent-dark hover:underline">
                              <Download size={14} /> Baixar
                            </a>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                <Link href={`/documents?cliente=${p.client_id}`} className="mt-2 inline-block text-sm font-medium text-accent-dark hover:underline">
                  Enviar arquivo do projeto →
                </Link>
              </div>
            </Card>
          );
        })}
      </section>

      {/* 67 · Aprovação de telas */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Aprovação de telas</h2>
        <Card className="p-6">
          <ApprovalForm
            clients={clientOptions}
            projects={(projects ?? []).map((p) => ({ id: p.id, title: p.title, client_id: p.client_id }))}
            documents={portalDocuments ?? []}
            defaultClient={selected || undefined}
          />
        </Card>
        <Card className="divide-y divide-line">
          {(approvals ?? []).length === 0 && <p className="p-4 text-sm text-ink-soft">Nenhuma tela enviada para aprovação.</p>}
          {(approvals ?? []).map((a) => (
            <div key={a.id} className="space-y-1 p-4">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                {a.title}
                <span className="font-normal text-ink-soft">{clientName.get(a.client_id) ?? "—"}</span>
                <Badge tone={approvalTone(a.status)}>{approvalStatusLabel(a.status)}</Badge>
                {a.preview_url && (
                  <a href={a.preview_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-medium text-accent-dark hover:underline">
                    <ExternalLink size={13} /> Tela
                  </a>
                )}
              </p>
              <p className="text-xs text-ink-mute">
                Enviada em {formatDateTime(a.created_at)}
                {a.decided_at ? ` · decidida em ${formatDateTime(a.decided_at)}` : ""}
              </p>
              {a.client_comment && <p className="text-sm text-ink-soft">Comentário do cliente: {a.client_comment}</p>}
            </div>
          ))}
        </Card>
      </section>

      {/* 69 · Chat */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Chat com o cliente</h2>
        {!selected && (
          <Card className="p-6">
            <p className="text-sm text-ink-soft">
              Escolha um cliente no filtro acima para ver e responder a conversa.
              {unreadByClient.size > 0 && ` Há mensagens não lidas de ${unreadByClient.size} cliente(s).`}
            </p>
          </Card>
        )}
        {selected && (
          <Card className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold">{selectedName}</h3>
              {(unreadByClient.get(selected) ?? 0) > 0 && (
                <form action={markChatReadByStaff.bind(null, selected)}>
                  <Button type="submit" variant="outline">Marcar como lidas ({unreadByClient.get(selected)})</Button>
                </form>
              )}
            </div>
            {chatMessages.length === 0 && <p className="text-sm text-ink-soft">Nenhuma mensagem ainda. Você pode começar a conversa abaixo.</p>}
            <ul className="space-y-3">
              {chatMessages.map((m) => (
                <li key={m.id} className={`flex ${m.author_role === "staff" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] rounded-lg border p-3 ${m.author_role === "staff" ? "border-accent/30 bg-accent-tint" : "border-line bg-paper"}`}>
                    <p className="mb-1 text-xs text-ink-mute">
                      {m.author_role === "staff" ? "Garcia Digital" : selectedName} · {formatDateTime(m.created_at)}
                    </p>
                    <p className="whitespace-pre-wrap text-sm">{m.body}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-line pt-4"><PortalChatForm clientId={selected} /></div>
          </Card>
        )}
      </section>

      {/* 70 · Indicações */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Indicações de clientes</h2>
        <Card className="divide-y divide-line">
          {(referrals ?? []).length === 0 && <p className="p-4 text-sm text-ink-soft">Nenhuma indicação registrada ainda.</p>}
          {(referrals ?? []).map((r) => {
            const referrer = (r.clients as unknown as { name: string } | null)?.name;
            const wa = waNumber(r.referred_phone);
            return (
              <div key={r.id} className="space-y-2 p-4">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {r.referred_name}
                  <span className="font-normal text-ink-soft">indicado por {referrer ?? clientName.get(r.referrer_client_id) ?? "cliente"}</span>
                  <Badge tone={r.status === "converted" ? "accent" : r.status === "new" ? "warn" : "neutral"}>
                    {referralStatusLabel(r.status)}
                  </Badge>
                </p>
                <p className="text-xs text-ink-mute">
                  {r.referred_phone}{r.referred_email ? ` · ${r.referred_email}` : ""} · {formatDate(r.created_at)}
                  {r.notes ? ` · ${r.notes}` : ""}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  {statusForm(updateReferralStatus.bind(null, r.id), REFERRAL_STATUS, r.status)}
                  {wa && (
                    <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm font-medium text-accent-dark hover:underline">
                      <MessageCircle size={14} /> WhatsApp
                    </a>
                  )}
                  {r.lead_id
                    ? <Link href={`/leads/${r.lead_id}`} className="text-sm font-medium text-accent-dark hover:underline">Ver lead →</Link>
                    : (
                      <form action={referralToLead.bind(null, r.id)}>
                        <button className="text-sm font-medium text-accent-dark hover:underline">Transformar em lead</button>
                      </form>
                    )}
                </div>
              </div>
            );
          })}
        </Card>
      </section>

      {/* 71 · Satisfação */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">
          Pesquisa de satisfação{avgRating ? ` · média ${avgRating} de 5` : ""}
        </h2>
        <Card className="divide-y divide-line">
          {(surveys ?? []).length === 0 && <p className="p-4 text-sm text-ink-soft">Nenhuma avaliação recebida ainda.</p>}
          {(surveys ?? []).map((s) => {
            const who = s.clients as unknown as { name: string; phone: string | null } | null;
            const wa = s.allow_contact ? waNumber(who?.phone) : null;
            return (
              <div key={s.id} className="space-y-1 p-4">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <span className="flex" aria-label={`${s.rating} de 5 estrelas`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} size={15} className={n <= s.rating ? "fill-accent text-accent" : "text-line"} />
                    ))}
                  </span>
                  {who?.name ?? clientName.get(s.client_id) ?? "Cliente"}
                  <span className="text-xs font-normal text-ink-mute">{formatDate(s.created_at)}</span>
                  {s.allow_contact && <Badge tone="accent">Aceita contato</Badge>}
                </p>
                {s.comment && <p className="text-sm text-ink-soft">{s.comment}</p>}
                {wa && (
                  <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-accent-dark hover:underline">
                    <MessageCircle size={14} /> Chamar no WhatsApp
                  </a>
                )}
              </div>
            );
          })}
        </Card>
      </section>

      {/* 72 · Aniversários */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Cake size={19} /> Aniversários próximos (30 dias)</h2>
        <p className="text-sm text-ink-soft">
          Só clientes que autorizaram a mensagem. Revise o texto e envie você mesmo pelo WhatsApp; depois marque como enviado.
        </p>
        <Card className="divide-y divide-line">
          {birthdays.length === 0 && <p className="p-4 text-sm text-ink-soft">Nenhum aniversário autorizado nos próximos 30 dias.</p>}
          {birthdays.map((c) => {
            const message = birthdayMessage(c.name);
            const wa = waNumber(c.phone);
            const sent = c.birthday_last_sent_year === Number(c.next.slice(0, 4));
            return (
              <div key={c.id} className="space-y-2 p-4">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {c.name}
                  <Badge tone={c.inDays === 0 ? "accent" : "neutral"}>
                    {c.inDays === 0 ? "Hoje!" : c.inDays === 1 ? "Amanhã" : `Em ${c.inDays} dias`} · {formatDate(c.next)}
                  </Badge>
                  {sent && <Badge tone="accent">Mensagem marcada como enviada</Badge>}
                </p>
                <p className="rounded-md bg-paper p-3 text-sm text-ink-soft">{message}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <CopyTextButton text={message} label="Copiar mensagem" />
                  {wa && (
                    <a
                      href={`https://wa.me/${wa}?text=${encodeURIComponent(message)}`}
                      target="_blank" rel="noreferrer"
                      className="flex items-center gap-1 text-sm font-medium text-accent-dark hover:underline"
                    >
                      <MessageCircle size={14} /> Abrir no WhatsApp
                    </a>
                  )}
                  <form action={markBirthdaySent.bind(null, c.id, Number(c.next.slice(0, 4)))}>
                    <button className="text-sm text-ink-soft hover:underline">Marcar como enviada</button>
                  </form>
                </div>
              </div>
            );
          })}
        </Card>
      </section>

      {/* 73 · Manutenção programada */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Retornos de manutenção</h2>
        <Card className="p-6"><MaintenanceForm clients={clientOptions} defaultClient={selected || undefined} /></Card>
        <Card className="divide-y divide-line">
          {(maintenance ?? []).length === 0 && <p className="p-4 text-sm text-ink-soft">Nenhum retorno programado.</p>}
          {(maintenance ?? []).map((m) => (
            <div key={m.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {m.title}
                  <span className="font-normal text-ink-soft">{clientName.get(m.client_id) ?? "—"}</span>
                  <Badge tone={m.status === "done" ? "accent" : m.status === "scheduled" && m.scheduled_date < today ? "danger" : m.status === "scheduled" ? "warn" : "neutral"}>
                    {maintenanceStatusLabel(m.status)}{m.status === "scheduled" && m.scheduled_date < today ? " · vencido" : ""}
                  </Badge>
                </p>
                <p className="text-xs text-ink-mute">
                  {formatDate(m.scheduled_date)}
                  {m.recurrence_months ? ` · repete a cada ${m.recurrence_months} ${m.recurrence_months === 1 ? "mês" : "meses"} (ao marcar realizado, o próximo é programado)` : ""}
                  {m.description ? ` · ${m.description}` : ""}
                </p>
              </div>
              {statusForm(updateMaintenanceStatus.bind(null, m.id), MAINTENANCE_STATUS, m.status)}
            </div>
          ))}
        </Card>
      </section>

      {/* 74 · Mural */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Mural de novidades</h2>
        <Card className="p-6"><AnnouncementForm /></Card>
        <Card className="divide-y divide-line">
          {(announcements ?? []).length === 0 && <p className="p-4 text-sm text-ink-soft">Nenhuma novidade criada.</p>}
          {(announcements ?? []).map((a) => (
            <div key={a.id} className="space-y-1 p-4">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                {a.title}
                <Badge tone={a.published ? "accent" : "warn"}>{a.published ? "Publicada" : "Rascunho"}</Badge>
                {a.expires_at && <span className="text-xs font-normal text-ink-mute">até {formatDate(a.expires_at)}</span>}
              </p>
              <p className="whitespace-pre-wrap text-sm text-ink-soft">{a.body}</p>
              <div className="flex flex-wrap gap-4 pt-1">
                <form action={toggleAnnouncement.bind(null, a.id, !a.published)}>
                  <button className="text-sm font-medium text-accent-dark hover:underline">
                    {a.published ? "Despublicar" : "Publicar"}
                  </button>
                </form>
                {isAdmin && (
                  <form action={deleteAnnouncement.bind(null, a.id)}>
                    <button className="text-sm text-danger hover:underline">Excluir</button>
                  </form>
                )}
              </div>
            </div>
          ))}
        </Card>
      </section>

      {/* 75 · Treinamento em vídeo */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Treinamento em vídeo</h2>
        {isAdmin
          ? <Card className="p-6"><TrainingVideoForm /></Card>
          : <Card className="p-6"><p className="text-sm text-ink-soft">Os links de treinamento são configurados pelo administrador.</p></Card>}
        <Card className="divide-y divide-line">
          {(videos ?? []).length === 0 && <p className="p-4 text-sm text-ink-soft">Nenhum vídeo cadastrado. Adicione o link de um vídeo já publicado (YouTube, Vimeo etc.).</p>}
          {(videos ?? []).map((v) => (
            <div key={v.id} className="space-y-1 p-4">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                {v.title}
                <Badge tone={v.published ? "accent" : "warn"}>{v.published ? "No portal" : "Oculto"}</Badge>
                <span className="text-xs font-normal text-ink-mute">ordem {v.position}</span>
              </p>
              {v.description && <p className="text-sm text-ink-soft">{v.description}</p>}
              <div className="flex flex-wrap gap-4 pt-1">
                <a href={v.video_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm font-medium text-accent-dark hover:underline">
                  <ExternalLink size={13} /> Abrir vídeo
                </a>
                {isAdmin && (
                  <>
                    <form action={toggleTrainingVideo.bind(null, v.id, !v.published)}>
                      <button className="text-sm font-medium text-accent-dark hover:underline">
                        {v.published ? "Ocultar do portal" : "Mostrar no portal"}
                      </button>
                    </form>
                    <form action={deleteTrainingVideo.bind(null, v.id)}>
                      <button className="text-sm text-danger hover:underline">Excluir</button>
                    </form>
                  </>
                )}
              </div>
            </div>
          ))}
        </Card>
      </section>
    </div>
  );
}
