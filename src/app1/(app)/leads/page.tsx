import Link from "next/link";
import { Plus } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { STAGES } from "@/modules/leads/constants";
import { formatBRL } from "@/lib/utils";
import type { Lead } from "@/types/database";

export default async function LeadsPage() {
  await requireProfile();
  const supabase = await createClient();

  const [{ data }, { data: staff }] = await Promise.all([
    supabase.from("leads").select("*").order("updated_at", { ascending: false }).limit(500),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "employee"]),
  ]);
  const leads = (data ?? []) as Lead[];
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

      {leads.length === 0 && (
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
                {items.map((l) => (
                  <Link key={l.id} href={`/leads/${l.id}`}>
                    <Card className="mb-2 p-3 transition-colors hover:border-accent">
                      <p className="truncate text-sm font-medium">{l.company ?? l.name}</p>
                      {l.company && <p className="truncate text-xs text-ink-soft">{l.name}</p>}
                      <div className="mt-2 flex items-center justify-between text-xs text-ink-mute">
                        <span>{l.owner_id ? owners.get(l.owner_id) ?? "—" : "Sem responsável"}</span>
                        {l.estimated_value != null && <span>{formatBRL(Number(l.estimated_value))}</span>}
                      </div>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
