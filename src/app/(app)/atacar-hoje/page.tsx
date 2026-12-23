import Link from "next/link";
import { MessageCircle, Target } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { waNumber } from "@/lib/contacts";
import { formatBRL } from "@/lib/utils";
import { stageLabel } from "@/modules/leads/constants";
import { changeStage } from "@/modules/leads/actions";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";

/**
 * Item 36 — Fila "atacar hoje": até 20 leads priorizados para o primeiro
 * contato/retorno do dia, com mensagem de WhatsApp pronta personalizada.
 * Somente leitura até clicar: nada é enviado nem alterado automaticamente.
 * Prioridade: quem chegou pela Fabrisia/agendamento/checklist/feira primeiro,
 * depois leads novos mais recentes, depois parados há mais tempo.
 */
export default async function AtacarHojePage() {
  const profile = await requireModule("atacar-hoje");
  const supabase = await createClient();
  const { data } = await supabase
    .from("leads")
    .select("id, name, company, phone, stage, source, estimated_value, notes, created_at, updated_at")
    .not("stage", "in", "(won,lost)")
    .order("created_at", { ascending: false })
    .limit(500);
  const leads = data ?? [];
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const score = (l: (typeof leads)[number]) => {
    let s = 0;
    if (/^(Fabrisia|Agendamento|Checklist|Feira)/.test(l.source ?? "")) s += 100;
    if ((l.notes ?? "").includes("PROMPT DO PROJETO ACEITO")) s += 50;
    if (l.stage === "new") s += 30;
    if (new Date(l.updated_at).getTime() < weekAgo) s += 20;
    if (Number(l.estimated_value ?? 0) > 0) s += 10;
    return s;
  };
  const queue = leads
    .filter((l) => l.stage === "new" || new Date(l.updated_at).getTime() < weekAgo)
    .sort((a, b) => score(b) - score(a) || +new Date(b.created_at) - +new Date(a.created_at))
    .slice(0, 20);

  return (
    <div className="max-w-4xl">
      <SectionTabs tabs={SECTION_TABS.leads} activeHref="/atacar-hoje" profile={profile} />
      <h1 className="flex items-center gap-2 text-2xl font-semibold">
        <Target size={24} className="text-accent-dark" /> Atacar hoje
      </h1>
      <p className="mb-6 text-ink-soft">
        Os {queue.length} leads mais importantes para contatar hoje, em ordem de prioridade. Toque em
        &ldquo;Conversar no WhatsApp&rdquo; para abrir a conversa com a mensagem pronta e, depois de falar,
        marque &ldquo;Contato feito&rdquo;.
      </p>

      {queue.length === 0 ? (
        <Card className="p-5 text-sm text-ink-soft">
          Nenhum lead novo ou parado esperando contato. Fila limpa por hoje 🎉
        </Card>
      ) : (
        <ol className="space-y-3">
          {queue.map((l, i) => {
            const wa = waNumber(l.phone);
            const first = (l.name ?? "").split(" ")[0];
            const hasPrompt = (l.notes ?? "").includes("PROMPT DO PROJETO ACEITO");
            const msg = hasPrompt
              ? `Olá, ${first}! Sou o Pablo, da Garcia Digital. Vi o prompt do seu projeto que você montou com a Fabrisia e quero te passar a proposta. Podemos conversar?`
              : `Olá, ${first}! Sou o Pablo, da Garcia Digital. Vi seu contato e quero te ajudar a colocar seu negócio para vender pela internet. Podemos conversar rapidinho?`;
            const waLink = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(msg)}` : null;
            const days = Math.floor((Date.now() - new Date(l.updated_at).getTime()) / 86400000);
            return (
              <li key={l.id}>
                <Card className="flex flex-wrap items-center gap-3 p-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-black text-sm font-semibold text-white">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{l.company ?? l.name}</p>
                    <p className="text-xs text-ink-soft">
                      {stageLabel(l.stage)}
                      {l.source ? ` · ${l.source}` : ""}
                      {days >= 1 ? ` · parado há ${days} dia${days > 1 ? "s" : ""}` : " · chegou hoje"}
                      {hasPrompt ? " · prompt do projeto aceito" : ""}
                      {Number(l.estimated_value ?? 0) > 0 ? ` · ${formatBRL(Number(l.estimated_value))}` : ""}
                    </p>
                  </div>
                  {waLink ? (
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark"
                    >
                      <MessageCircle size={16} /> Conversar no WhatsApp
                    </a>
                  ) : (
                    <span className="text-xs text-ink-mute">Sem telefone válido</span>
                  )}
                  <Link
                    href={`/leads/${l.id}`}
                    className="inline-flex h-10 items-center rounded-md border border-line bg-white px-4 text-sm font-semibold hover:bg-paper"
                  >
                    Abrir cadastro
                  </Link>
                  {l.stage === "new" && (
                    <form action={changeStage.bind(null, l.id)}>
                      <input type="hidden" name="stage" value="contacted" />
                      <button
                        type="submit"
                        className="inline-flex h-10 items-center rounded-md border border-accent px-4 text-sm font-semibold text-accent-dark hover:bg-accent-tint"
                      >
                        Marcar contato feito
                      </button>
                    </form>
                  )}
                </Card>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
