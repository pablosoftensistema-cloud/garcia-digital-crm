import { requireModule } from "@/lib/auth";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";
import { createClient } from "@/lib/supabase/server";
import { getOrigin } from "@/lib/origin";
import { GrowthManagement, type PartnerStats } from "@/modules/growth/management";
import type { GrowthSettings, Partner, PresentationBlock } from "@/types/database";

// Lote 7 — Crescimento (itens 92, 97–100 + estruturas 8–12/14/15).
// Só administrador: é aqui que o Pablo cadastra material real, ativa
// seções da apresentação, gerencia parceiros e (se um dia decidir)
// liga o remarketing. Antes da migration 0017, mostra o aviso e as
// telas vazias, sem quebrar.
export default async function GrowthPage() {
  const profile = await requireModule("crescimento");
  const supabase = await createClient();
  const [origin, settingsRes, blocksRes, partnersRes, referralsRes] = await Promise.all([
    getOrigin(),
    supabase.from("growth_settings").select("*").eq("id", true).maybeSingle(),
    supabase.from("presentation_blocks").select("*").order("kind").order("position").order("created_at"),
    supabase.from("partners").select("*").order("created_at"),
    supabase.from("partner_referrals").select("partner_id, kind").limit(10000),
  ]);

  const migrationPending = Boolean(settingsRes.error || blocksRes.error || partnersRes.error);
  const partners = (partnersRes.data ?? []) as Partner[];

  // Vendas por parceiro: orçamentos aprovados de leads indicados.
  const salesByPartner = new Map<string, { sales: number; value: number }>();
  if (partners.length) {
    const { data: partnerLeads } = await supabase
      .from("leads").select("id, partner_id").not("partner_id", "is", null).limit(5000);
    const leadPartner = new Map((partnerLeads ?? []).map((l) => [l.id, l.partner_id as string]));
    if (leadPartner.size) {
      const { data: approved } = await supabase
        .from("quotes").select("id, lead_id, discount").eq("status", "approved")
        .in("lead_id", [...leadPartner.keys()]);
      const approvedIds = (approved ?? []).map((q) => q.id);
      const { data: lines } = approvedIds.length
        ? await supabase.from("quote_items").select("quote_id, quantity, unit_price, recurring").in("quote_id", approvedIds)
        : { data: [] };
      for (const q of approved ?? []) {
        const partnerId = q.lead_id ? leadPartner.get(q.lead_id) : undefined;
        if (!partnerId) continue;
        const gross = (lines ?? [])
          .filter((l) => l.quote_id === q.id && !l.recurring)
          .reduce((acc, l) => acc + Number(l.quantity) * Number(l.unit_price), 0);
        const cur = salesByPartner.get(partnerId) ?? { sales: 0, value: 0 };
        cur.sales++;
        cur.value += Math.max(0, gross - Number(q.discount ?? 0));
        salesByPartner.set(partnerId, cur);
      }
    }
  }

  const stats: PartnerStats[] = partners.map((p) => {
    const refs = (referralsRes.data ?? []).filter((r) => r.partner_id === p.id);
    const sales = salesByPartner.get(p.id) ?? { sales: 0, value: 0 };
    return {
      ...p,
      visits: refs.filter((r) => r.kind === "visita").length,
      leads: refs.filter((r) => r.kind === "lead").length,
      sales: sales.sales,
      salesValue: sales.value,
    };
  });

  return (
    <div>
      <SectionTabs tabs={SECTION_TABS.crescimento} activeHref="/crescimento" profile={profile} />
      <GrowthManagement
      origin={origin}
      settings={(settingsRes.data as GrowthSettings | null) ?? null}
      blocks={(blocksRes.data ?? []) as PresentationBlock[]}
      partners={stats}
      migrationPending={migrationPending}
      />
    </div>
  );
}
