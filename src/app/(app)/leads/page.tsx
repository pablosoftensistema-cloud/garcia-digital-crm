import Link from "next/link";
import { Plus, Search, Upload } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { LeadsBoard } from "@/modules/leads/leads-board";
import type { Lead } from "@/types/database";
import { STAGES, stageLabel } from "@/modules/leads/constants";
import { stageProbabilityLabel, weightedValue } from "@/lib/crm-forte";
import { getLeadTags } from "@/modules/crm-forte/data";
import { formatBRL } from "@/lib/utils";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; origem?: string; responsavel?: string; parados?: string; etiqueta?: string }>;
}) {
  const { q = "", origem = "", responsavel = "", parados = "", etiqueta = "" } = await searchParams;
  const profile = await requireModule("leads");
  const supabase = await createClient();

  const [{ data }, { data: staff }] = await Promise.all([
    supabase.from("leads").select("*").order("updated_at", { ascending: false }).limit(500),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "employee"]),
  ]);
  const allLeads = (data ?? []) as Lead[];
  const [{ tags: allTags, linksByLead }, { data: historyRows }] = await Promise.all([
    getLeadTags(supabase),
    supabase.from("lead_stage_history").select("stage, entered_at, exited_at").limit(5000),
  ]);
  const owners = Object.fromEntries((staff ?? []).map((p) => [p.id, p.full_name]));
  const sources = [...new Set(allLeads.map((l) => l.source).filter(Boolean) as string[])].sort();

  const phoneCount = new Map<string, number>();
  for (const l of allLeads) {
    const digits = (l.phone ?? "").replace(/\D/g, "");
    if (digits.length >= 10) phoneCount.set(digits, (phoneCount.get(digits) ?? 0) + 1);
  }
  const duplicatePhones = [...phoneCount.entries()].filter(([, n]) => n > 1).map(([d]) => d);

  const term = q.trim().toLowerCase();
  const weekAgo = Date.now() - 7 * 86400000;
  const leads = allLeads.filter((l) => {
    if (
      term &&
      ![l.name, l.company, l.phone, l.email, l.source, l.business_segment]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term))
    )
      return false;
    if (origem && l.source !== origem) return false;
    if (responsavel === "sem" && l.owner_id) return false;
    if (responsavel && responsavel !== "sem" && l.owner_id !== responsavel) return false;
    if (parados === "1" && (new Date(l.updated_at).getTime() >= weekAgo || ["won", "lost"].includes(l.stage)))
      return false;
    if (etiqueta && !(linksByLead.get(l.id) ?? []).some((t) => t.id === etiqueta)) return false;
    return true;
  });
  const filtered = Boolean(term || origem || responsavel || parados || etiqueta);

  // 48 · Valor esperado ponderado pela etapa (só negociações abertas)
  const openLeads = allLeads.filter((l) => !["won", "lost"].includes(l.stage));
  const pipelineTotal = openLeads.reduce((sum, l) => sum + Number(l.estimated_value ?? 0), 0);
  const pipelineWeighted = openLeads.reduce((sum, l) => sum + weightedValue(l.estimated_value, l.stage), 0);

  // 47 · Tempo médio em cada etapa (períodos registrados no histórico)
  const stageTime = STAGES.map((stage) => {
    const periods = (historyRows ?? []).filter((h) => h.stage === stage.value);
    if (periods.length === 0) return { ...stage, days: null as number | null, count: 0 };
    const totalDays = periods.reduce((sum, h) => {
      const end = h.exited_at ? new Date(h.exited_at).getTime() : Date.now();
      return sum + Math.max(0, end - new Date(h.entered_at).getTime()) / 86400000;
    }, 0);
    return { ...stage, days: totalDays / periods.length, count: periods.length };
  });

  // 46 · Motivos de perda mais comuns
  const lossCounts = new Map<string, number>();
  for (const l of allLeads) {
    if (l.stage === "lost" && l.loss_reason) lossCounts.set(l.loss_reason, (lossCounts.get(l.loss_reason) ?? 0) + 1);
  }
  const lossSummary = [...lossCounts.entries()].sort((a, b) => b[1] - a[1]);

  const selectClass =
    "h-10 rounded-md border border-line bg-white px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

  return (
    <div>
      <SectionTabs tabs={SECTION_TABS.leads} activeHref="/leads" profile={profile} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Leads</h1>
          <p className="text-sm text-ink-soft">
            Acompanhe cada oportunidade do primeiro contato ao fechamento. Arraste os cartões entre as etapas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/leads/import" className={linkButtonClass("outline")}><Upload size={16} /> Importar CSV</Link>
          <Link href="/leads/new" className={linkButtonClass()}><Plus size={16} /> Novo lead</Link>
        </div>
      </div>

      <form method="get" className="mb-6 flex flex-wrap gap-2" role="search">
        <label className="relative min-w-56 flex-1 sm:max-w-md">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" aria-hidden />
          <input
            name="q"
            defaultValue={q}
            placeholder="Buscar por nome, empresa, telefone ou origem"
            aria-label="Buscar leads"
            className="h-10 w-full rounded-md border border-line bg-white pl-9 pr-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          />
        </label>
        <select name="origem" defaultValue={origem} aria-label="Filtrar por origem" className={selectClass}>
          <option value="">Todas as origens</option>
          {sources.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select name="responsavel" defaultValue={responsavel} aria-label="Filtrar por responsável" className={selectClass}>
          <option value="">Todos os responsáveis</option>
          <option value="sem">Sem responsável</option>
          {(staff ?? []).map((p) => (
            <option key={p.id} value={p.id}>{p.full_name}</option>
          ))}
        </select>
        {allTags.length > 0 && (
          <select name="etiqueta" defaultValue={etiqueta} aria-label="Filtrar por etiqueta" className={selectClass}>
            <option value="">Todas as etiquetas</option>
            {allTags.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        )}
        <label className="inline-flex h-10 items-center gap-2 rounded-md border border-line bg-white px-3 text-sm">
          <input type="checkbox" name="parados" value="1" defaultChecked={parados === "1"} className="size-4 accent-accent" />
          Parados há 7+ dias
        </label>
        <button type="submit" className="h-10 rounded-md border border-line bg-white px-4 text-sm font-medium hover:bg-paper">
          Filtrar
        </button>
        {filtered && (
          <Link href="/leads" className="inline-flex h-10 items-center rounded-md px-3 text-sm text-ink-soft hover:text-ink">
            Limpar
          </Link>
        )}
      </form>
      {filtered && (
        <p className="mb-4 text-sm text-ink-soft">
          {leads.length} {leads.length === 1 ? "lead encontrado" : "leads encontrados"} com esses filtros.
        </p>
      )}

      {allLeads.length === 0 && (
        <Card className="mb-6 p-6 text-sm text-ink-soft">
          Nenhum lead ainda. Cadastre o primeiro interessado pelo botão Novo lead.
        </Card>
      )}

      <section aria-label="Resumo do funil" className="mb-6 grid gap-3 md:grid-cols-3">
        <Card className="p-4">
          <p className="text-sm text-ink-soft">Valor em negociação (aberto)</p>
          <p className="mt-1 text-2xl font-semibold">{formatBRL(pipelineTotal)}</p>
          <p className="mt-1 text-sm text-accent-dark">
            Valor esperado ponderado: <strong>{formatBRL(pipelineWeighted)}</strong>
          </p>
          <p className="mt-1 text-xs text-ink-mute">
            Ponderado pela chance de cada etapa: {STAGES.filter((x) => !["won", "lost"].includes(x.value))
              .map((x) => `${x.label} ${stageProbabilityLabel(x.value)}`).join(" · ")}.
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-ink-soft">Tempo médio em cada etapa</p>
          <ul className="mt-2 space-y-1 text-sm">
            {stageTime.map((x) => (
              <li key={x.value} className="flex justify-between gap-3">
                <span>{x.label}</span>
                <span className="text-ink-soft">
                  {x.days === null ? "sem dados ainda" : `${x.days < 1 ? "<1 dia" : `${x.days.toFixed(1).replace(".", ",")} dias`} (${x.count})`}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-ink-mute">Conta os períodos registrados; leads antigos entram a partir da última atualização conhecida.</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-ink-soft">Motivos de perda</p>
          {lossSummary.length === 0 ? (
            <p className="mt-2 text-sm text-ink-soft">Nenhuma perda com motivo registrado ainda. Ao arrastar um lead para Perdido, o sistema pergunta o motivo.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {lossSummary.map(([reason, n]) => (
                <li key={reason} className="flex justify-between gap-3">
                  <span>{reason}</span>
                  <span className="font-medium">{n}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-xs text-ink-mute">Etapa atual dos perdidos: {stageLabel("lost")}.</p>
        </Card>
      </section>

      <LeadsBoard
        leads={leads.map((l) => ({
          id: l.id,
          name: l.name,
          company: l.company,
          proprietor_name: l.proprietor_name,
          phone: l.phone,
          source: l.source,
          stage: l.stage,
          owner_id: l.owner_id,
          estimated_value: l.estimated_value != null ? Number(l.estimated_value) : null,
          notes: l.notes,
          updated_at: l.updated_at,
          loss_reason: l.loss_reason ?? null,
          tags: linksByLead.get(l.id) ?? [],
        }))}
        owners={owners}
        duplicatePhones={duplicatePhones}
      />
    </div>
  );
}
