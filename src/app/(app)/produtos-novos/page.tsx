import { requireModule } from "@/lib/auth";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";
import { createClient } from "@/lib/supabase/server";
import { getOrigin } from "@/lib/origin";
import { ClientProductsManagement } from "@/modules/client-products/management";

// Lote 6 — gestão dos produtos novos pela equipe (itens 76–82, 84, 86, 88).
export default async function ClientProductsPage({
  searchParams,
}: { searchParams: Promise<{ cliente?: string }> }) {
  const profile = await requireModule("produtos-novos");
  const { cliente = "" } = await searchParams;
  const supabase = await createClient();
  const [{ data: clients }, origin] = await Promise.all([
    supabase.from("clients").select("id, name").order("name"),
    getOrigin(),
  ]);
  const options = (clients ?? []).map((c) => ({ id: c.id, name: c.name }));
  const selected = cliente && options.some((c) => c.id === cliente) ? cliente : "";
  return (
    <div className="max-w-5xl">
      <SectionTabs tabs={SECTION_TABS.produtos} activeHref="/produtos-novos" profile={profile} />
      <ClientProductsManagement
        clients={options} selected={selected} isStaff origin={origin} basePath="/produtos-novos"
      />
    </div>
  );
}
