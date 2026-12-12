import Link from "next/link";
import { MessageCircle, Plus, Search } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { STAGES } from "@/modules/leads/constants";
import { formatBRL } from "@/lib/utils";
import type { Lead } from "@/types/database";
import { waNumber } from "@/lib/contacts";

function ageLabel(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "hoje";
  if (days === 1) return "há 1 dia";
  return `há ${days} dias`;
}

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  await requireProfile();
  const supabase = await createClient();

  const [{ data }, { data: staff }] = await Promise.all([
    supabase.from("leads").select("*").order("updated_at", { ascending: false }).limit(500),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "employee"]),
  ]);
  const allLeads = (data ?? []) as Lead[];
  const term = q.trim().toLowerCase();
  const leads = term
    ? allLeads.filter((l) =>
        [l.name, l.company, l.phone, l.email, l.source, l.business_segment]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(term)),
      )
    : allLeads;
  const owners = new Map((staff ?? []).map((p) => [p.id, p.full_name]));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Leads</h1>
          <p className="text-sm text-ink-soft">Acompanhe cada oportunidade do primeiro contato ao fechamento.</p>
        </div>
        <Link href="/leads/new" className={linkButtonClass()}><Plus size={16} /> Novo lead</Link>
      </div>

      <form method="get" className="mb-6 flex max-w-md gap-2" role="search">
        <label className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" aria-hidden />
          <input
            name="q"
            defaultValue={q}
            placeholder="Buscar por nome, empresa, telefone ou origem"
            aria-label="Buscar leads"
            className="h-10 w-full rounded-md border border-line bg-white pl-9 pr-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          />
        </label>
        <button type="submit" className="h-10 rounded-md border border-line bg-white px-4 text-sm font-medium hover:bg-paper">
          Buscar
        </button>
        {term && (
          <Link href="/leads" className="inline-flex h-10 items-center rounded-md px-3 text-sm text-ink-soft hover:text-ink">
            Limpar
          </Link>
        )}
      </form>
      {term && (
        <p className="mb-4 text-sm text-ink-soft">
          {leads.length} {leads.length === 1 ? "lead encontrado" : "leads encontrados"} para “{q.trim()}”.
        </p>
      )}

      {allLeads.length === 0 && (
        <Card className="mb-6 p-6 text-sm text-ink-soft">
          Nenhum lead ainda. Cadastre o primeiro interessado pelo botão Novo lead.
        </Card>
      )}

      <div className="flex gap-4 overflow-x-auto pb-4">
        {STAGES.map((stage) => {
          const items = leads.filter((l) => l.stage === stage.value);
          const total = items.reduce((s, l) => s + Number(l.estimated_value ?? 0), 0);
          return (
            <section key={stage.value} className="w-72 shrink-0" aria-label={stage.label}>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h2 className="text-sm font-semibold">{stage.label} <span className="font-normal text-ink-mute">({items.length})</span></h2>
                {total > 0 && <span className="text-xs text-ink-mute">{formatBRL(total)}</span>}
              </div>
              <div className="space-y-2 rounded-lg bg-line/40 p-2">
                {items.length === 0 && <p className="px-2 py-3 text-xs text-ink-mute">Nenhum lead neste estágio.</p>}
                {items.map((l) => {
                  const wa = waNumber(l.phone);
                  const hasPrompt = (l.notes ?? "").includes("PROMPT DO PROJETO ACEITO");
                  return (
                    <Card key={l.id} className="mb-2 p-3 transition-colors hover:border-accent">
                      <Link href={`/leads/${l.id}`} className="block">
                        <p className="truncate text-sm font-medium">{l.company ?? l.name}</p>
                        {l.company && <p className="truncate text-xs text-ink-soft">{l.name}</p>}
                        {hasPrompt && (
                          <span className="mt-1 inline-block rounded-full bg-accent-tint px-2 py-0.5 text-[11px] font-semibold text-accent-dark">
                            Prompt do projeto aceito
                          </span>
                        )}
                        <div className="mt-2 flex items-center justify-between text-xs text-ink-mute">
                          <span>{l.owner_id ? owners.get(l.owner_id) ?? "—" : "Sem responsável"}</span>
                          {l.estimated_value != null && <span>{formatBRL(Number(l.estimated_value))}</span>}
                        </div>
                        <p className="mt-1 text-xs text-ink-mute">
                          {l.source ? `${l.source} · ` : ""}atualizado {ageLabel(l.updated_at)}
                        </p>
                      </Link>
                      {wa && (
                        <a
                          href={`https://wa.me/${wa}?text=${encodeURIComponent(`Olá, ${(l.proprietor_name || l.name).split(" ")[0]}! Aqui é da Garcia Digital. Vi seu interesse e queria conversar sobre o seu projeto.`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex h-8 items-center gap-1 rounded-md border border-line bg-white px-3 text-xs font-medium hover:bg-paper"
                        >
                          <MessageCircle size={13} aria-hidden /> WhatsApp
                        </a>
                      )}
                    </Card>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
