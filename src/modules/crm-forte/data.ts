// Leituras compartilhadas do Lote 3. Todas degradam com graça se a
// migration 0013 ainda não tiver sido aplicada (retornam vazio/padrão).

import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_WHATSAPP_TEMPLATES, type WhatsappTemplate } from "@/lib/crm-forte";
import type { CrmTask, LeadTag } from "@/types/database";

type Db = SupabaseClient;

/** Modelos ativos do banco; sem tabela/sem linhas, usa os padrões do código. */
export async function getWhatsappTemplates(supabase: Db): Promise<WhatsappTemplate[]> {
  const { data } = await supabase
    .from("whatsapp_templates")
    .select("id, situation, title, body")
    .eq("active", true)
    .order("situation")
    .order("title");
  return data && data.length > 0 ? (data as WhatsappTemplate[]) : DEFAULT_WHATSAPP_TEMPLATES;
}

export async function getLeadTags(supabase: Db): Promise<{
  tags: LeadTag[];
  linksByLead: Map<string, LeadTag[]>;
}> {
  const [{ data: tags }, { data: links }] = await Promise.all([
    supabase.from("lead_tags").select("id, name, color").order("name"),
    supabase.from("lead_tag_links").select("lead_id, tag_id").limit(5000),
  ]);
  const tagList = (tags ?? []) as LeadTag[];
  const byId = new Map(tagList.map((t) => [t.id, t]));
  const linksByLead = new Map<string, LeadTag[]>();
  for (const link of links ?? []) {
    const tag = byId.get(link.tag_id);
    if (!tag) continue;
    const arr = linksByLead.get(link.lead_id) ?? [];
    arr.push(tag);
    linksByLead.set(link.lead_id, arr);
  }
  return { tags: tagList, linksByLead };
}

export async function getTasksFor(
  supabase: Db,
  filter: { leadId?: string; clientId?: string },
): Promise<CrmTask[]> {
  let query = supabase.from("crm_tasks").select("*").order("status").order("due_date", { nullsFirst: false }).limit(100);
  if (filter.leadId) query = query.eq("lead_id", filter.leadId);
  if (filter.clientId) query = query.eq("client_id", filter.clientId);
  const { data } = await query;
  return (data ?? []) as CrmTask[];
}
