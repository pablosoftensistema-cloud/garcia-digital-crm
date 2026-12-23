import Link from "next/link";
import { Plus } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { contractStatus } from "@/modules/contracts/constants";
import { formatBRL, formatDate } from "@/lib/utils";

export default async function ContractsPage() {
  const profile = await requireModule("contracts");
  const supabase = await createClient();
  const { data } = await supabase
    .from("contracts")
    .select("id, title, status, monthly_value, start_date, end_date, clients(name)")
    .order("created_at", { ascending: false })
    .limit(300);
  const contracts = data ?? [];

  return (
    <div className="max-w-6xl">
      <SectionTabs tabs={SECTION_TABS.contratos} activeHref="/contracts" profile={profile} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Contratos</h1>
          <p className="text-sm text-ink-soft">Serviços contratados, valores e vigência.</p>
        </div>
        {profile.role === "admin" && (
          <Link href="/contracts/new" className={linkButtonClass()}><Plus size={16} /> Novo contrato</Link>
        )}
      </div>

      <Card className="divide-y divide-line">
        {contracts.length === 0 && <p className="p-6 text-sm text-ink-soft">Nenhum contrato cadastrado ainda.</p>}
        {contracts.map((c) => {
          const st = contractStatus(c.status);
          const client = c.clients as unknown as { name: string } | null;
          return (
            <Link key={c.id} href={`/contracts/${c.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-paper">
              <div className="min-w-0">
                <p className="truncate font-medium">{c.title}</p>
                <p className="truncate text-sm text-ink-soft">
                  {client?.name ?? "—"} · {formatDate(c.start_date)} até {c.end_date ? formatDate(c.end_date) : "sem prazo"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <span className="text-sm">{formatBRL(Number(c.monthly_value))}<span className="text-ink-mute">/mês</span></span>
                <Badge tone={st.tone}>{st.label}</Badge>
              </div>
            </Link>
          );
        })}
      </Card>
    </div>
  );
}
