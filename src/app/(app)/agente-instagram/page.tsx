import { requireAdmin } from "@/lib/auth";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button, linkButtonClass } from "@/components/ui/button";
import { metaConfigMissing } from "@/lib/instagram-agent-meta";
import { formatBRL } from "@/lib/utils";
import {
  AGENT_EVENT_LABELS, AGENT_PLANS, AGENT_STATUS, ENTRY_FEE,
  entryInstallment, firstMonthsFee,
  type InstagramAgent, type AgentReport, type InstagramAgentEvent,
} from "@/lib/instagram-agent";
import { CreateAgentForm, ReportForm } from "@/modules/instagram-agent/agent-form";
import {
  activateAgentReceiving, setAgentStatus, registerUsage, removeAgent,
} from "@/modules/instagram-agent/actions";

const ERROS_CONEXAO: Record<string, string> = {
  config_meta: "Conexão com a Meta ainda não configurada no servidor (falta a chave do app). Avise a Garcia Digital.",
  autorizacao_cancelada: "A autorização na Meta foi cancelada. É só tentar conectar de novo.",
  retorno_invalido: "O retorno da Meta expirou ou não confere. Tente conectar de novo.",
  agente_nao_encontrado: "Cliente do agente não encontrado.",
  troca_do_codigo: "A Meta não aceitou concluir a conexão. Tente de novo; se repetir, confira a configuração do app.",
  sem_conta_compartilhada: "Nenhuma conta do Instagram foi compartilhada na autorização. Conecte de novo e selecione a conta da loja.",
  salvar_conexao: "A conta autorizou, mas não deu para salvar a conexão. Confira se a migration 0022 já foi aplicada.",
  servidor: "Servidor sem chave de serviço para salvar a conexão.",
};

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function maskedId(id: string | null) {
  if (!id) return "remetente não identificado";
  return id.length > 8 ? `ID …${id.slice(-6)}` : `ID ${id}`;
}

export default async function AgenteInstagramPage({
  searchParams,
}: {
  searchParams: Promise<{
    conectado?: string; erro?: string; recebimento?: string;
    retirada?: string;
  }>;
}) {
  const profile = await requireAdmin();
  const { conectado, erro, recebimento, retirada } = await searchParams;
  const supabase = await createClient();
  // access_token fica fora da seleção: token nunca chega à tela.
  const baseColumns = "id,business_name,instagram_handle,owner_name,owner_whatsapp,plan,monthly_fee,entry_mode,entry_fee,agent_name,voice,tone,post_times,status,contract_start,min_months,posts_today,replies_today,usage_date,notes,created_at";
  const connectionColumns = "ig_user_id,ig_username,token_expires_at,connected_at";
  const webhookColumns =
    "webhook_subscribed_at,webhook_fields,webhook_last_attempt_at,webhook_last_error";
  const full = await supabase.from("instagram_agents")
    .select(`${baseColumns},${connectionColumns},${webhookColumns}`)
    .order("created_at", { ascending: false });
  // Se as migrations 0022/0023 ainda não foram aplicadas, a tela continua abrindo.
  const connectionOnly = full.error
    ? await supabase.from("instagram_agents")
        .select(`${baseColumns},${connectionColumns}`)
        .order("created_at", { ascending: false })
    : null;
  const fallback = connectionOnly?.error
    ? await supabase.from("instagram_agents").select(baseColumns)
        .order("created_at", { ascending: false })
    : null;
  const agents = ((full.data ?? connectionOnly?.data ?? fallback?.data ?? []) as Partial<InstagramAgent>[])
    .map((a) => ({
      ig_user_id: null, ig_username: null, token_expires_at: null,
      connected_at: null, webhook_subscribed_at: null, webhook_fields: null,
      webhook_last_attempt_at: null, webhook_last_error: null, ...a,
    })) as InstagramAgent[];
  const eventsResult = await supabase.from("instagram_agent_events")
    .select("id,agent_id,ig_user_id,field,sender_id,sender_username,text,event_at,created_at")
    .order("created_at", { ascending: false }).limit(20);
  const events = (eventsResult.data ?? []) as InstagramAgentEvent[];
  const { data: reps } = await supabase.from("instagram_agent_reports").select("*")
    .order("report_date", { ascending: false }).limit(20);
  const reports = (reps ?? []) as AgentReport[];
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <SectionTabs tabs={SECTION_TABS.crescimento} activeHref="/agente-instagram" profile={profile} />
      <div>
        <h1 className="text-2xl font-semibold">Agente Virtual do Instagram</h1>
        <p className="text-sm text-ink-soft">
          Produto avulso: o cliente não precisa ter Garcia CRM nem site. O agente cria post/carrossel/story,
          publica nos horários do plano, responde comentários e mensagens de quem chamou a loja, conversa com o
          dono e manda relatório diário. Nome e voz (mulher ou homem) quem escolhe é o cliente.
        </p>
        <p className="mt-2 text-sm text-ink-soft">
          Sem seguir/deixar de seguir automático (a API oficial do Instagram não permite), sem DM fria e sem
          fechar preço sozinho — negociação chama o dono. Limite batido oferece upgrade e quem fecha é a Garcia Digital.
          A conexão é oficial, pela tela da Meta: o cliente autoriza sem passar a senha. A IA paga entra com a implantação do primeiro cliente.
        </p>
        {conectado && (
          <p className="mt-3 rounded-md border border-line bg-paper p-3 text-sm">
            Instagram conectado com sucesso pela autorização oficial da Meta.
          </p>
        )}
        {erro && (
          <p className="mt-3 rounded-md border border-line bg-paper p-3 text-sm text-danger">
            {ERROS_CONEXAO[erro] ?? "Não foi possível conectar. Tente de novo."}
          </p>
        )}
        {recebimento === "ativo" && (
          <p className="mt-3 rounded-md border border-line bg-paper p-3 text-sm">
            Recebimento ativado na Meta: comentários e mensagens desta conta
            passam a chegar aqui no CRM.
          </p>
        )}
        {recebimento === "erro" && (
          <p className="mt-3 rounded-md border border-line bg-paper p-3 text-sm text-danger">
            A conexão está salva, mas o recebimento ainda não ativou. Veja o
            motivo no card do cliente e tente pelo botão Ativar recebimento.
          </p>
        )}
        {retirada === "ok" && (
          <p className="mt-3 rounded-md border border-line bg-paper p-3 text-sm">
            Agente retirado do CRM e Instagram desconectado.
          </p>
        )}
        {retirada === "aviso_meta" && (
          <p className="mt-3 rounded-md border border-line bg-paper p-3 text-sm">
            Agente retirado do CRM e conexão apagada, mas a Meta não
            confirmou a desativação do recebimento. Se alguma notificação
            atrasada chegar, ela não será guardada sem agente conectado.
          </p>
        )}
        {retirada === "confirmacao" && (
          <p className="mt-3 rounded-md border border-line bg-paper p-3 text-sm text-danger">
            Para retirar, abra “Retirar agente e desconectar” no card e
            marque a confirmação antes de enviar.
          </p>
        )}
        {retirada === "erro" && (
          <p className="mt-3 rounded-md border border-line bg-paper p-3 text-sm text-danger">
            Não foi possível retirar o agente do CRM. Confira se ele ainda
            está na lista abaixo e tente de novo.
          </p>
        )}
        {metaConfigMissing().length > 0 && (
          <p className="mt-3 rounded-md border border-line bg-paper p-3 text-sm text-ink-soft">
            Conexão com a Meta aguardando configuração no servidor ({metaConfigMissing().join(", ")}).
            O botão Conectar Instagram libera assim que a chave do app for instalada.
          </p>
        )}
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        {Object.values(AGENT_PLANS).map((p) => (
          <Card key={p.label} className="p-5">
            <h2 className="font-semibold">Plano {p.label}</h2>
            <p className="text-xl font-semibold">{formatBRL(p.fee)}<span className="text-sm font-normal text-ink-soft">/mês</span></p>
            <p className="text-sm text-ink-soft">{p.detail}</p>
            <p className="mt-2 text-sm text-ink-soft">
              Entrada de {formatBRL(ENTRY_FEE)} ou sem entrada: 6x de {formatBRL(p.fee + entryInstallment)}, depois {formatBRL(p.fee)}/mês.
              Contrato mínimo de 6 meses; cancelar antes gera multa de 50% das mensalidades restantes.
            </p>
          </Card>
        ))}
      </section>

      <Card className="p-6">
        <h2 className="mb-4 font-semibold">Novo cliente do agente</h2>
        <CreateAgentForm />
      </Card>

      <section className="space-y-4">
        <h2 className="font-semibold">Clientes do agente ({agents.length})</h2>
        {agents.length === 0 && <Card className="p-6 text-sm text-ink-soft">Nenhum cliente cadastrado ainda. A estrutura está pronta para o primeiro.</Card>}
        {agents.map((a) => {
          const plan = AGENT_PLANS[a.plan];
          const posts = a.usage_date === today ? a.posts_today : 0;
          const replies = a.usage_date === today ? a.replies_today : 0;
          const overPosts = posts >= plan.postsPerDay;
          const overReplies = replies >= plan.repliesPerDay;
          return (
            <Card key={a.id} className="p-6">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{a.business_name}</h3>
                <Badge tone="accent">@{a.instagram_handle}</Badge>
                <Badge>Plano {plan.label} · {formatBRL(Number(a.monthly_fee))}/mês</Badge>
                <Badge tone={a.status === "ativo" ? "accent" : "neutral"}>{AGENT_STATUS[a.status] ?? a.status}</Badge>
              </div>
              <p className="text-sm text-ink-soft">
                Agente: <strong className="text-ink">{a.agent_name ?? "nome a escolher"}</strong> · voz de {a.voice}
                {a.tone ? ` · ${a.tone}` : ""}{a.post_times ? ` · publica ${a.post_times}` : ""}
                {a.owner_name ? ` · dono: ${a.owner_name}` : ""}{a.owner_whatsapp ? ` (${a.owner_whatsapp})` : ""}
              </p>
              <p className="mt-1 text-sm text-ink-soft">
                {a.entry_mode === "sem_entrada"
                  ? <>Sem entrada: 6 primeiras mensalidades de <strong className="text-ink">{formatBRL(firstMonthsFee(Number(a.monthly_fee), a.entry_mode))}</strong> (inclui {formatBRL(entryInstallment)} da entrada), depois {formatBRL(Number(a.monthly_fee))}/mês.</>
                  : <>Com entrada: <strong className="text-ink">{formatBRL(Number(a.entry_fee))}</strong> na assinatura + {formatBRL(Number(a.monthly_fee))}/mês.</>}
                {" "}Prazo mínimo de {a.min_months} meses{a.contract_start ? ` desde ${a.contract_start}` : ""}; multa de 50% das mensalidades restantes se cancelar antes.
              </p>
              <p className="mt-2 text-sm">
                Hoje: <strong>{posts}/{plan.postsPerDay} posts</strong> · <strong>{replies}/{plan.repliesPerDay} respostas</strong>
                {(overPosts || overReplies) && <span className="text-danger"> — limite do plano batido: oferecer upgrade e chamar a Garcia Digital para fechar.</span>}
              </p>
              {a.connected_at ? (
                <p className="mt-2 text-sm">
                  Conectado na Meta: <strong>@{a.ig_username ?? a.instagram_handle}</strong>
                  {" "}desde {new Date(a.connected_at).toLocaleDateString("pt-BR")}
                  {a.token_expires_at
                    ? ` · autorização válida até ${new Date(a.token_expires_at).toLocaleDateString("pt-BR")}`
                    : " · autorização sem expiração"}
                </p>
              ) : (
                <p className="mt-2 text-sm text-ink-soft">
                  Ainda não conectado na Meta. Clique em Conectar Instagram e autorize na tela oficial da Meta, selecionando a conta da loja.
                </p>
              )}
              {a.connected_at && (
                a.webhook_subscribed_at ? (
                  <p className="mt-1 text-sm">
                    Recebimento ativo desde {formatDateTime(a.webhook_subscribed_at)}
                    {" "}· comentários e mensagens chegam no CRM.
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-ink-soft">
                    Recebimento ainda não ativado nesta conta.
                  </p>
                )
              )}
              {a.webhook_last_error && (
                <p className="mt-1 text-sm text-danger">{a.webhook_last_error}</p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={`/api/agente-instagram/conectar?agentId=${a.id}`} className={linkButtonClass()}>
                  {a.connected_at ? "Reconectar Instagram" : "Conectar Instagram"}
                </a>
                {a.connected_at && (
                  <form action={activateAgentReceiving}>
                    <input type="hidden" name="id" value={a.id} />
                    <Button type="submit" variant="outline">
                      {a.webhook_subscribed_at ? "Reativar recebimento" : "Ativar recebimento"}
                    </Button>
                  </form>
                )}
                <form action={registerUsage}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="kind" value="post" /><Button type="submit" variant="outline">+1 post hoje</Button></form>
                <form action={registerUsage}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="kind" value="reply" /><Button type="submit" variant="outline">+1 resposta hoje</Button></form>
                {["aguardando_implantacao", "ativo", "pausado", "cancelado"].filter((st) => st !== a.status).map((st) => (
                  <form key={st} action={setAgentStatus}>
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="status" value={st} />
                    <Button type="submit" variant="ghost">{AGENT_STATUS[st]}</Button>
                  </form>
                ))}
              </div>
              <details className="mt-4 border-t border-line pt-4">
                <summary className="cursor-pointer text-sm font-medium text-danger">
                  Retirar agente e desconectar
                </summary>
                <form action={removeAgent} className="mt-3 space-y-3">
                  <input type="hidden" name="id" value={a.id} />
                  <p className="text-sm text-ink-soft">
                    Remove deste CRM o cadastro de {a.business_name}, a
                    conexão/token do Instagram e os eventos recebidos deste
                    agente. Não apaga o Instagram da pessoa nem o módulo
                    Agente Virtual. Para voltar, é só cadastrar e conectar
                    de novo quando surgir cliente.
                  </p>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="confirm"
                      value="sim"
                      required
                      className="mt-1"
                    />
                    <span>
                      Confirmo retirar este agente, a conexão e os eventos
                      recebidos
                    </span>
                  </label>
                  <Button type="submit" variant="danger">
                    Retirar agente e desconectar
                  </Button>
                </form>
              </details>
            </Card>
          );
        })}
      </section>

      <Card className="p-6">
        <h2 className="font-semibold">Últimos recebidos do Instagram</h2>
        <p className="mb-4 text-sm text-ink-soft">
          Mensagens e comentários que a Meta entregou ao CRM, do mais recente
          para o mais antigo.
        </p>
        <div className="space-y-3">
          {events.map((event) => {
            const agent = agents.find((a) => a.id === event.agent_id);
            const account = agent
              ? `@${agent.ig_username ?? agent.instagram_handle}`
              : maskedId(event.ig_user_id);
            const sender = event.sender_username
              ? `@${event.sender_username}`
              : maskedId(event.sender_id);
            return (
              <div key={event.id} className="rounded-md border border-line p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="accent">
                    {AGENT_EVENT_LABELS[event.field] ?? event.field}
                  </Badge>
                  <strong>{account}</strong>
                  <span className="text-ink-soft">
                    {formatDateTime(event.event_at ?? event.created_at)}
                  </span>
                </div>
                <p className="mt-2 text-ink-soft">De: {sender}</p>
                {event.text && (
                  <p className="mt-1">
                    {event.text.length > 280
                      ? `${event.text.slice(0, 280)}…`
                      : event.text}
                  </p>
                )}
              </div>
            );
          })}
          {events.length === 0 && (
            <p className="text-sm text-ink-soft">
              Nenhuma mensagem ou comentário recebido ainda. Depois de ativar
              o recebimento, mande uma mensagem de teste para a conta e
              recarregue esta página.
            </p>
          )}
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="mb-4 font-semibold">Relatório diário</h2>
        <ReportForm agents={agents.map((a) => ({ id: a.id, business_name: a.business_name }))} />
        <div className="mt-6 space-y-3">
          {reports.map((r) => {
            const agent = agents.find((a) => a.id === r.agent_id);
            return (
              <div key={r.id} className="rounded-md border border-line p-4 text-sm">
                <strong>{agent?.business_name ?? "Cliente"}</strong> · {r.report_date} · {r.posts_published} post(s) · {r.replies_done} resposta(s)
                {r.pending_negotiations && <p className="text-ink-soft">Aguardando o dono: {r.pending_negotiations}</p>}
                {r.summary && <p className="text-ink-soft">{r.summary}</p>}
              </div>
            );
          })}
          {reports.length === 0 && <p className="text-sm text-ink-soft">Nenhum relatório registrado ainda.</p>}
        </div>
      </Card>
    </div>
  );
}
