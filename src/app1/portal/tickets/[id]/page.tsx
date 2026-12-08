import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { MessageForm } from "@/modules/tickets/message-form";
import { MessageList } from "@/modules/tickets/message-list";
import { ticketStatus } from "@/modules/tickets/constants";
import { formatDateTime } from "@/lib/utils";

export default async function PortalTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: t }, { data: messages }, { data: people }] = await Promise.all([
    supabase.from("tickets").select("id, protocol, title, description, status, created_at").eq("id", id).single(),
    supabase.from("ticket_messages").select("id, body, internal, created_at, author_id").eq("ticket_id", id).order("created_at"),
    supabase.from("profiles").select("id, full_name"),
  ]);
  if (!t) notFound();
  const st = ticketStatus(t.status);
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  const closed = t.status === "closed";

  return (
    <div className="space-y-6">
      <Link href="/portal" className="text-sm text-ink-soft hover:underline">← Voltar</Link>
      <div>
        <p className="text-sm text-ink-soft">{t.protocol} · aberto em {formatDateTime(t.created_at)}</p>
        <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold">{t.title} <Badge tone={st.tone}>{st.label}</Badge></h1>
      </div>
      {t.description && <Card className="p-6"><p className="whitespace-pre-wrap text-sm">{t.description}</p></Card>}
      <Card className="p-6">
        <h2 className="mb-4 font-semibold">Conversa</h2>
        <MessageList messages={messages ?? []} names={names} />
        {!closed && <div className="mt-6 border-t border-line pt-6"><MessageForm ticketId={id} allowInternal={false} /></div>}
        {closed && <p className="mt-4 text-sm text-ink-soft">Este chamado foi fechado. Abra um novo se precisar de ajuda.</p>}
      </Card>
    </div>
  );
}
