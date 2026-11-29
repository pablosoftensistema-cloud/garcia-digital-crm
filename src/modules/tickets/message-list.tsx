import { Badge } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";

type Msg = { id: string; body: string; internal: boolean; created_at: string; author_id: string | null };

export function MessageList({ messages, names }: { messages: Msg[]; names: Map<string, string> }) {
  if (messages.length === 0) return <p className="text-sm text-ink-soft">Nenhuma mensagem ainda.</p>;
  return (
    <ul className="space-y-4">
      {messages.map((m) => (
        <li key={m.id} className={`rounded-md border p-3 ${m.internal ? "border-warn/40 bg-warn-tint" : "border-line bg-paper"}`}>
          <p className="mb-1 flex items-center gap-2 text-xs text-ink-mute">
            {(m.author_id && names.get(m.author_id)) || "Equipe Garcia Digital"} · {formatDateTime(m.created_at)}
            {m.internal && <Badge tone="warn">Nota interna</Badge>}
          </p>
          <p className="whitespace-pre-wrap text-sm">{m.body}</p>
        </li>
      ))}
    </ul>
  );
}
