import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/utils";
import {
  AGENT_PLANS, AGENT_STATUS, ENTRY_FEE, entryInstallment, firstMonthsFee,
  type InstagramAgent, type AgentReport,
} from "@/lib/instagram-agent";
import { CreateAgentForm, ReportForm } from "@/modules/instagram-agent/agent-form";
import { setAgentStatus, registerUsage } from "@/modules/instagram-agent/actions";

export default async function AgenteInstagramPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("instagram_agents").select("*").order("created_at", { ascending: false });
  const agents = (data ?? []) as InstagramAgent[];
  const { data: reps } = await supabase.from("instagram_agent_reports").select("*")
    .order("report_date", { ascending: false }).limit(20);
  const reports = (reps ?? []) as AgentReport[];
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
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
          A conexão oficial com a Meta e a IA paga entram com a implantação do primeiro cliente.
        </p>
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
              <div className="mt-4 flex flex-wrap gap-2">
                <form action={registerUsage}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="kind" value="post" /><Button type="submit" variant="outline">+1 post hoje</Button></form>
                <form action={registerUsage}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="kind" value="reply" /><Button type="submit" variant="outline">+1 resposta hoje</Button></form>
                {["aguardando_implantacao", "ativo", "pausado", "cancelado"].filter((st) => st !== a.status).map((st) => (
                  <form key={st} action={setAgentStatus}>
                    <input type="hidden" name="id" value={a.id} /><input type="hidden" name="status" value={st} />
                    <Button type="submit" variant="ghost">{AGENT_STATUS[st]}</Button>
                  </form>
                ))}
              </div>
            </Card>
          );
        })}
      </section>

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
