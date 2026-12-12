import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { LeadsBoard } from "@/modules/leads/leads-board";
import type { Lead } from "@/types/database";

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; origem?: string; responsavel?: string; parados?: string }>;
}) {
  const { q = "", origem = "", responsavel = "", parados = "" } = await searchParams;
  await requireProfile();
  const supabase = await createClient();

  const [{ data }, { data: staff }] = await Promise.all([
    supabase.from("leads").select("*").order("updated_at", { ascending: false }).limit(500),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "employee"]),
  ]);
  const allLeads = (data ?? []) as Lead[];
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
    return true;
  });
  const filtered = Boolean(term || origem || responsavel || parados);

  const selectClass =
    "h-10 rounded-md border border-line bg-white px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Leads</h1>
          <p className="text-sm text-ink-soft">
            Acompanhe cada oportunidade do primeiro contato ao fechamento. Arraste os cartões entre as etapas.
          </p>
        </div>
        <Link href="/leads/new" className={linkButtonClass()}><Plus size={16} /> Novo lead</Link>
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
        }))}
        owners={owners}
        duplicatePhones={duplicatePhones}
      />
    </div>
  );
}
