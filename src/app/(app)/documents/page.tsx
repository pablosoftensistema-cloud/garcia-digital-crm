import { requireModule } from "@/lib/auth";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { UploadForm } from "@/modules/documents/upload-form";
import { DeleteDocumentButton } from "@/modules/documents/delete-document-button";
import { DOC_CATEGORIES } from "@/modules/documents/constants";
import { toggleVisibility } from "@/modules/documents/actions";
import { formatBytes, formatDate } from "@/lib/utils";

export default async function DocumentsPage({
  searchParams,
}: { searchParams: Promise<{ cliente?: string; categoria?: string }> }) {
  const profile = await requireModule("documents");
  const { cliente = "", categoria = "" } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("documents")
    .select("id, name, category, size_bytes, visible_to_client, project_id, created_at, clients(name)")
    .order("created_at", { ascending: false })
    .limit(300);
  if (cliente) query = query.eq("client_id", cliente);
  if (categoria) query = query.eq("category", categoria);

  const [{ data: docs }, { data: clients }, { data: projects }] = await Promise.all([
    query,
    supabase.from("clients").select("id, name").order("name"),
    supabase.from("portal_projects").select("id, title, client_id").order("created_at", { ascending: false }).limit(200),
  ]);
  const projectTitle = new Map((projects ?? []).map((p) => [p.id, p.title]));

  return (
    <div className="max-w-5xl">
      <SectionTabs tabs={SECTION_TABS.contratos} activeHref="/documents" profile={profile} />
      <h1 className="text-2xl font-semibold">Documentos</h1>
      <p className="mb-6 text-sm text-ink-soft">Aba de Contratos: contratos, propostas, cadastros e anexos vinculados ao cliente (e ao projeto, quando houver). Na ficha do contrato, o botão “Ver documentos do cliente” abre esta lista já filtrada.</p>

      <UploadForm clients={clients ?? []} projects={projects ?? []} defaultClient={cliente || undefined} />

      <form className="mb-4 flex flex-wrap gap-2">
        <Select name="cliente" defaultValue={cliente} className="max-w-60">
          <option value="">Todos os clientes</option>
          {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select name="categoria" defaultValue={categoria} className="max-w-48">
          <option value="">Todas as categorias</option>
          {DOC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Button variant="outline" type="submit">Filtrar</Button>
      </form>

      <Card className="divide-y divide-line">
        {(docs ?? []).length === 0 && <p className="p-6 text-sm text-ink-soft">Nenhum documento encontrado.</p>}
        {(docs ?? []).map((d) => {
          const client = d.clients as unknown as { name: string } | null;
          return (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{d.name}</p>
                <p className="truncate text-xs text-ink-mute">
                  {client?.name ?? "—"} · {d.category ?? "Sem categoria"}{d.project_id ? ` · projeto: ${projectTitle.get(d.project_id) ?? "—"}` : ""} · {formatBytes(d.size_bytes)} · {formatDate(d.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <Badge tone={d.visible_to_client ? "accent" : "neutral"}>{d.visible_to_client ? "Visível ao cliente" : "Interno"}</Badge>
                <a href={`/api/documents/${d.id}`} className="font-medium text-accent-dark hover:underline">Baixar</a>
                <form action={toggleVisibility.bind(null, d.id, d.visible_to_client)}>
                  <button className="text-ink-soft hover:underline">{d.visible_to_client ? "Ocultar do cliente" : "Mostrar ao cliente"}</button>
                </form>
                {profile.role === "admin" && <DeleteDocumentButton id={d.id} />}
              </div>
            </div>
          );
        })}
      </Card>
    </div>
  );
}
