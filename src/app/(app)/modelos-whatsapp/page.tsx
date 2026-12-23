import { requireModule } from "@/lib/auth";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { situationLabel } from "@/lib/crm-forte";
import { getWhatsappTemplates } from "@/modules/crm-forte/data";
import { deleteWhatsappTemplate } from "@/modules/crm-forte/actions";
import { WhatsappTemplateForm } from "@/modules/crm-forte/components";

// 38 · Modelos de WhatsApp por situação, com {nome}.
// Equipe usa na ficha do lead/cliente e em Mensagens; administrador edita aqui.

export default async function ModelosWhatsappPage() {
  const profile = await requireModule("modelos-whatsapp");
  const isAdmin = profile.role === "admin";
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("whatsapp_templates")
    .select("id, situation, title, body, active")
    .order("situation")
    .order("title");
  const fromDb = rows ?? [];
  const templates = fromDb.length > 0 ? fromDb : (await getWhatsappTemplates(supabase)).map((t) => ({ ...t, active: true }));
  const usingDefaults = fromDb.length === 0;

  return (
    <div className="max-w-4xl">
      <SectionTabs tabs={SECTION_TABS.mensagens} activeHref="/modelos-whatsapp" profile={profile} />
      <h1 className="text-2xl font-semibold">Modelos de WhatsApp</h1>
      <p className="mb-6 text-sm text-ink-soft">
        Mensagens prontas por situação. Use <code>{"{nome}"}</code> para o primeiro nome da pessoa,{" "}
        <code>{"{empresa}"}</code> para a empresa e <code>{"{apresentacao}"}</code> para o link da apresentação.
        Elas aparecem na ficha do lead, na ficha do cliente e na tela de Mensagens.
        O envio continua assistido: o WhatsApp abre com o texto pronto.
      </p>

      {usingDefaults && (
        <p className="mb-6 rounded-md bg-warn-tint p-3 text-sm text-warn">
          Mostrando os modelos padrão do sistema. Para editar e salvar modelos próprios,
          aplique a migration 0013 no Supabase (ela também semeia estes textos).
        </p>
      )}

      <div className="space-y-4">
        {templates.map((t) => (
          <Card key={t.id} className="p-5">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded bg-accent-tint px-2 py-0.5 text-xs font-semibold text-accent-dark">
                {situationLabel(t.situation)}
              </span>
              <h2 className="font-semibold">{t.title}</h2>
              {!t.active && <span className="rounded bg-paper px-2 py-0.5 text-xs text-ink-soft">Desativado</span>}
            </div>
            <p className="whitespace-pre-wrap rounded-md bg-paper p-3 text-sm">{t.body}</p>
            {isAdmin && !usingDefaults && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-medium text-accent-dark">Editar modelo</summary>
                <div className="mt-3"><WhatsappTemplateForm template={t} /></div>
                <form action={deleteWhatsappTemplate.bind(null, t.id)} className="mt-2">
                  <button type="submit" className="text-xs text-danger hover:underline">Excluir este modelo</button>
                </form>
              </details>
            )}
          </Card>
        ))}
      </div>

      {isAdmin && !usingDefaults && (
        <Card className="mt-6 p-5">
          <h2 className="mb-3 font-semibold">Novo modelo</h2>
          <WhatsappTemplateForm />
        </Card>
      )}
      {!isAdmin && (
        <p className="mt-6 text-sm text-ink-soft">Criar e editar modelos é tarefa de administrador; a equipe usa os modelos prontos.</p>
      )}
    </div>
  );
}
