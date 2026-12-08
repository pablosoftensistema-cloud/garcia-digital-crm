import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { MessageForm } from "@/modules/tickets/message-form";
import { MessageList } from "@/modules/tickets/message-list";
import { updateTicket } from "@/modules/tickets/actions";
import { TICKET_PRIORITY, TICKET_STATUS, ticketPriority, ticketStatus } from "@/modules/tickets/constants";
import { formatDateTime } from "@/lib/utils";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: t }, { data: messages }, { data: staff }] = await Promise.all([
    supabase.from("tickets").select("*, clients(id, name)").eq("id", id).single(),
    supabase.from("ticket_messages").select("id, body, internal, created_at, author_id").eq("ticket_id", id).order("created_at"),
    supabase.from("profiles").select("id, full_name, role").eq("active", true),
  ]);
  if (!t) notFound();
  const client = t.clients as unknown as { id: string; name: string } | null;
  const names = new Map((staff ?? []).map((p) => [p.id, p.full_name]));
  const team = (staff ?? []).filter((p) => p.role !== "client");
  const st = ticketStatus(t.status);
  const pr = ticketPriority(t.priority);

  return (
    <div className="max-w-5xl">
      <div className="mb-6">
        <p className="text-sm text-ink-soft">{t.protocol}</p>
        <h1 className="text-2xl font-semibold">{t.title}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          {client && <Link href={`/clients/${client.id}`} className="hover:underline">{client.name}</Link>}
          · aberto em {formatDateTime(t.created_at)}
          {t.category && <>· {t.category}</>}
          <Badge tone={pr.tone}>{pr.label}</Badge><Badge tone={st.tone}>{st.label}</Badge>
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {t.description && (
            <Card className="p-6">
              <h2 className="mb-2 text-sm font-semibold">Descrição</h2>
              <p className="whitespace-pre-wrap text-sm">{t.description}</p>
            </Card>
          )}
          <Card className="p-6">
            <h2 className="mb-4 font-semibold">Interações</h2>
            <MessageList messages={messages ?? []} names={names} />
            <div className="mt-6 border-t border-line pt-6"><MessageForm ticketId={id} allowInternal /></div>
          </Card>
        </div>

        <Card className="h-fit p-6">
          <h2 className="mb-4 font-semibold">Andamento</h2>
          <form action={updateTicket.bind(null, id)} className="space-y-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium">Situação
              <Select name="status" defaultValue={t.status}>
                {TICKET_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">Prioridade
              <Select name="priority" defaultValue={t.priority}>
                {TICKET_PRIORITY.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </Select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">Responsável
              <Select name="assignee_id" defaultValue={t.assignee_id ?? ""}>
                <option value="">Sem responsável</option>
                {team.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
              </Select>
            </label>
            <Button type="submit">Salvar andamento</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
