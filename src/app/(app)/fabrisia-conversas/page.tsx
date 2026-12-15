import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";

const CHANNEL_LABEL: Record<string, string> = {
  status: "Status do WhatsApp",
  google: "Google",
  grupo: "Grupo local",
  instagram: "Instagram",
  qr: "QR Code",
  cartao: "Cartão digital",
  apresentacao: "Apresentação",
  demonstracao: "Demonstração",
};

type EventRow = {
  id: number;
  event: string;
  detail: string | null;
  channel: string | null;
  created_at: string;
};

export default async function FabrisiaConversasPage() {
  await requireProfile();
  const supabase = await createClient();
  const { data } = await supabase
    .from("fabrisia_events")
    .select("id, event, detail, channel, created_at")
    .in("event", ["conversa", "prompt_montado"])
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = (data ?? []) as EventRow[];

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold">Conversas com a Fabrisia</h1>
      <p className="mt-2 text-sm text-ink-soft">
        Aqui você vê o que os visitantes perguntaram para a Fabrisia nas páginas públicas, com data, hora e
        canal de origem. Quem só conversa e não deixa nome e telefone continua anônimo — não há como saber
        quem é. Só vira cliente identificável quem deixa os dados: essas pessoas aparecem na seção
        “Clientes que chegaram” do{" "}
        <Link href="/dashboard" className="font-semibold text-accent-dark underline">
          painel
        </Link>{" "}
        e na lista de{" "}
        <Link href="/leads?q=Fabrisia" className="font-semibold text-accent-dark underline">
          leads da Fabrisia
        </Link>
        , com botão direto para o WhatsApp.
      </p>

      <div className="mt-6 space-y-3">
        {rows.length === 0 && (
          <Card className="p-4 text-sm text-ink-soft">
            Nenhuma conversa registrada ainda. Quando um visitante falar com a Fabrisia na apresentação, na
            demonstração ou no cartão digital, a pergunta aparece aqui.
          </Card>
        )}
        {rows.map((r) => {
          const when = new Date(r.created_at).toLocaleString("pt-BR", {
            timeZone: "America/Sao_Paulo",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });
          return (
            <Card key={r.id} className="p-4">
              <p className="text-xs text-ink-mute">
                {when} · {r.event === "prompt_montado" ? "Prompt de projeto montado" : "Conversa"}
                {r.channel ? ` · veio de: ${CHANNEL_LABEL[r.channel] ?? r.channel}` : ""}
              </p>
              <p className="mt-1 text-sm">
                {r.detail ? (
                  <>“{r.detail}”</>
                ) : (
                  <span className="text-ink-soft">
                    Conversa anterior ao registro detalhado — visitante não deixou contato.
                  </span>
                )}
              </p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
