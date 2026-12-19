import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { PortalChatForm } from "@/modules/portal/components";
import { formatDateTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

// 69 · Chat do cliente com a Garcia Digital (conversa própria, via RLS).
export default async function PortalChatPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data: messages } = await supabase.from("portal_messages")
    .select("id, author_role, body, created_at")
    .order("created_at").limit(200);
  // Marca as respostas da equipe como lidas (função fechada no banco).
  await supabase.rpc("portal_mark_chat_read");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Falar com a Garcia Digital</h1>
        <p className="text-sm text-ink-soft">
          Tire dúvidas e acompanhe seu projeto por aqui. Para suporte com protocolo, use os chamados na página inicial.
        </p>
      </div>
      <Card className="space-y-4 p-6">
        {(messages ?? []).length === 0 && (
          <p className="text-sm text-ink-soft">Nenhuma mensagem ainda. Escreva a primeira abaixo — a equipe responde por aqui.</p>
        )}
        <ul className="space-y-3">
          {(messages ?? []).map((m) => {
            const mine = m.author_role === "client";
            return (
              <li key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div className={cn(
                  "max-w-[85%] rounded-lg border p-3",
                  mine ? "border-accent/30 bg-accent-tint" : "border-line bg-paper",
                )}>
                  <p className="mb-1 text-xs text-ink-mute">
                    {mine ? profile.full_name : "Garcia Digital"} · {formatDateTime(m.created_at)}
                  </p>
                  <p className="whitespace-pre-wrap text-sm">{m.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="border-t border-line pt-4">
          <PortalChatForm clientId={null} />
        </div>
      </Card>
    </div>
  );
}
