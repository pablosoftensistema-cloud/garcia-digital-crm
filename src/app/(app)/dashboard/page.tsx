import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { formatBRL } from "@/lib/utils";
import { cargoLabel } from "@/lib/profile-label";

export default async function DashboardPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const count = { count: "exact" as const, head: true };

  const [clients, leads, contracts, tickets] = await Promise.all([
    supabase.from("clients").select("*", count).eq("status", "active"),
    supabase.from("leads").select("estimated_value").not("stage", "in", "(won,lost)"),
    supabase.from("contracts").select("*", count).eq("status", "active"),
    supabase.from("tickets").select("*", count).in("status", ["open", "in_progress", "waiting_client"]),
  ]);

  const openLeads = leads.data ?? [];
  const pipelineValue = openLeads.reduce((sum, l) => sum + Number(l.estimated_value ?? 0), 0);

  // Informação financeira: apenas administradores
  let recurring: number | null = null;
  if (profile.role === "admin") {
    const { data } = await supabase
      .from("contracts").select("monthly_value").eq("status", "active").eq("recurring", true);
    recurring = (data ?? []).reduce((sum, c) => sum + Number(c.monthly_value), 0);
  }

  const cards = [
    { label: "Clientes ativos", value: clients.count ?? 0 },
    { label: "Leads em negociação", value: openLeads.length },
    { label: "Valor em negociação", value: formatBRL(pipelineValue) },
    { label: "Contratos ativos", value: contracts.count ?? 0 },
    { label: "Chamados pendentes", value: tickets.count ?? 0 },
    ...(recurring !== null ? [{ label: "Receita recorrente mensal", value: formatBRL(recurring) }] : []),
  ];

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold">Olá, {profile.full_name}</h1>
      <p className="mb-8 text-ink-soft">{cargoLabel(profile)}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Card key={c.label} className="p-5">
            <p className="text-sm text-ink-soft">{c.label}</p>
            <p className="mt-2 text-3xl font-semibold">{c.value}</p>
          </Card>
        ))}
      </div>

      <footer className="mt-12 flex flex-col items-center gap-2 rounded-lg bg-black px-6 py-6">
        <img src="/logo-dark.png" alt="Garcia Digital" className="h-24 w-auto" />
        <p className="text-xs text-white/60">Gestão, relacionamento e tecnologia em um só lugar.</p>
      </footer>
    </div>
  );
}
