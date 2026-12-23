import { requireModule } from "@/lib/auth";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";
import { createClient } from "@/lib/supabase/server";
import { getOrigin } from "@/lib/origin";
import { MessageComposer, type Recipient } from "@/modules/messages/composer";
import { getWhatsappTemplates } from "@/modules/crm-forte/data";
import { applyTemplate, situationLabel } from "@/lib/crm-forte";

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ texto?: string }> }) {
  const profile = await requireModule("messages");
  const { texto } = await searchParams;
  const origin = await getOrigin();
  const supabase = await createClient();
  const [{ data: clients }, { data: leads }, templates] = await Promise.all([
    supabase.from("clients").select("id, name, phone").eq("status", "active").not("phone", "is", null).order("name").limit(2000),
    supabase.from("leads").select("id, name, company, proprietor_name, phone").not("stage", "in", "(won,lost)").not("phone", "is", null).order("name").limit(2000),
    getWhatsappTemplates(supabase),
  ]);
  const messageTemplates = templates.map((t) => ({
    label: `${situationLabel(t.situation)} — ${t.title}`,
    // {nome}/{empresa} continuam para a troca por contato; o link já entra pronto.
    text: applyTemplate(t.body, { nome: "{nome}", empresa: "{empresa}", apresentacao: `${origin}/apresentacao` }),
  }));

  const recipients: Recipient[] = [
    ...(clients ?? []).map((c) => ({ key: `c:${c.id}`, kind: "client" as const, id: c.id, name: c.name, phone: c.phone as string })),
    ...(leads ?? []).map((l) => ({
      key: `l:${l.id}`, kind: "lead" as const, id: l.id, name: l.company ?? l.name, phone: l.phone as string,
      greet: l.proprietor_name || l.name,
    })),
  ];

  return (
    <div className="max-w-6xl">
      <SectionTabs tabs={SECTION_TABS.mensagens} activeHref="/messages" profile={profile} />
      <h1 className="text-2xl font-semibold">Mensagens</h1>
      <p className="mb-6 text-sm text-ink-soft">Escolha os contatos e o texto. O WhatsApp abre com a mensagem pronta e cada envio fica no histórico.</p>
      <MessageComposer recipients={recipients} origin={origin} initialMessage={texto?.slice(0, 1500)} templates={messageTemplates} />
    </div>
  );
}
