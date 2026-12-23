import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";

type VoiceEvent = {
  id: string;
  channel: string;
  outcome: string;
  error_code: string | null;
  created_at: string;
};

const OUTCOME_LABEL: Record<string, string> = {
  success: "Voz gerada",
  quota_refused: "Recusada por cota",
  error: "Outro erro",
};

export default async function FabrisiaVozPage() {
  await requireAdmin();
  const supabase = await createClient();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("fabrisia_voice_events")
    .select("id, channel, outcome, error_code, created_at")
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(5000);
  const rows = (data ?? []) as VoiceEvent[];

  const attempts = rows.length;
  const quotaRefused = rows.filter((r) => r.outcome === "quota_refused").length;
  const rate = attempts > 0 ? (quotaRefused / attempts) * 100 : 0;

  let currentStreak = 0;
  let maxStreak = 0;
  for (const r of rows) {
    currentStreak = r.outcome === "quota_refused" ? currentStreak + 1 : 0;
    maxStreak = Math.max(maxStreak, currentStreak);
  }
  const alert = (attempts >= 5 && rate > 20) || maxStreak >= 3;
  const recent = [...rows].reverse().slice(0, 30);

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold">Voz da Fabrisia — recusas por cota</h1>
      <p className="mt-2 text-sm text-ink-soft">
        Últimas 24 horas de tentativas reais de gerar a voz (frase repetida vinda do cache não conta,
        porque não gasta cota). Alerta combinado: pelo menos 5 tentativas com mais de 20% recusadas por
        cota, ou 3 recusas por cota seguidas. Não guardamos texto falado nem áudio — só canal, resultado,
        código curto do erro e horário.
      </p>

      {error && (
        <Card className="mt-6 p-4 text-sm text-ink-soft">
          Ainda não foi possível ler os registros de voz. Se a tabela acabou de ser criada, aguarde a
          primeira tentativa de voz e recarregue esta página.
        </Card>
      )}

      {!error && attempts === 0 && (
        <Card className="mt-6 p-4 text-sm text-ink-soft">
          Nenhuma tentativa de voz registrada nas últimas 24 horas. Quando alguém tocar para ouvir a
          Fabrisia no CRM ou na apresentação pública, a tentativa aparece aqui.
        </Card>
      )}

      {!error && attempts > 0 && (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs text-ink-mute">Tentativas (24h)</p>
              <p className="mt-1 text-2xl font-semibold">{attempts}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-ink-mute">Recusas por cota</p>
              <p className="mt-1 text-2xl font-semibold">{quotaRefused}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-ink-mute">Taxa de recusa por cota</p>
              <p className="mt-1 text-2xl font-semibold">{rate.toFixed(1).replace(".", ",")}%</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-ink-mute">Recusas seguidas (atual / máxima)</p>
              <p className="mt-1 text-2xl font-semibold">
                {currentStreak} / {maxStreak}
              </p>
            </Card>
          </div>

          <Card className="mt-4 p-4 text-sm">
            {alert ? (
              <span>
                <strong>Acima do limite combinado.</strong> Vale decidir sobre o faturamento pago da voz
                com estes números — nenhuma cobrança é ativada automaticamente.
              </span>
            ) : (
              <span>Dentro do limite combinado nas últimas 24 horas.</span>
            )}
          </Card>

          <h2 className="mt-8 text-lg font-semibold">Últimos eventos</h2>
          <div className="mt-3 space-y-2">
            {recent.map((r) => (
              <Card key={r.id} className="p-3 text-sm">
                <span className="text-ink-mute">
                  {new Date(r.created_at).toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>{" "}
                · {r.channel === "publico" ? "Apresentação pública" : "CRM"} ·{" "}
                {OUTCOME_LABEL[r.outcome] ?? r.outcome}
                {r.error_code ? <span className="text-ink-mute"> · {r.error_code}</span> : null}
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
