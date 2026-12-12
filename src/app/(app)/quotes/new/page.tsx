import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { QuoteForm } from "@/modules/quotes/quote-form";
import { suggestProducts } from "@/lib/fabrisia/project-estimate";

const PROMPT_MARKER =
  "PROMPT DO PROJETO ACEITO PELO CLIENTE — iniciar o projeto exatamente com este prompt:";

export default async function NewQuotePage({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string; lead?: string; prompt?: string }>;
}) {
  await requireStaff();
  const { cliente, lead, prompt } = await searchParams;
  const supabase = await createClient();
  const [{ data: clients }, { data: leads }, { data: products }] = await Promise.all([
    supabase.from("clients").select("id, name").eq("status", "active").order("name"),
    supabase.from("leads").select("id, name, company").not("stage", "in", "(won,lost)").is("client_id", null).order("name"),
    supabase.from("products").select("id, name, description, price, recurring").eq("active", true).order("name"),
  ]);

  const catalog = (products ?? []).map((p) => ({ ...p, price: Number(p.price) }));

  // Orçamento a partir do prompt aceito: título, observações e itens sugeridos
  // já vêm preenchidos para a equipe só conferir e ajustar.
  let defaultTitle: string | undefined;
  let defaultNotes: string | undefined;
  let defaultItems:
    | { product_id: string | null; description: string; quantity: string; unit_price: string; recurring: boolean }[]
    | undefined;
  if (lead && prompt) {
    const { data: leadRow } = await supabase
      .from("leads")
      .select("name, company, notes")
      .eq("id", lead)
      .maybeSingle();
    const notes = leadRow?.notes ?? "";
    if (notes.includes(PROMPT_MARKER)) {
      const projectPrompt = notes.split(PROMPT_MARKER)[1]?.trim() ?? "";
      const typeLine = projectPrompt
        .split("\n")
        .find((line: string) => line.toLowerCase().startsWith("tipo de projeto:"))
        ?.split(":")
        .slice(1)
        .join(":")
        .trim();
      defaultTitle = typeLine
        ? `${typeLine} — ${leadRow?.company ?? leadRow?.name ?? "projeto"}`
        : `Projeto — ${leadRow?.company ?? leadRow?.name ?? "Garcia Digital"}`;
      defaultNotes = `Orçamento montado a partir do prompt do projeto aceito pelo cliente com a Fabrisia.\n\n${projectPrompt}`;
      defaultItems = suggestProducts(projectPrompt, catalog).map((p) => ({
        product_id: p.id,
        description: p.name,
        quantity: "1",
        unit_price: String(p.price).replace(".", ","),
        recurring: p.recurring,
      }));
    }
  }

  return (
    <div className="max-w-4xl">
      <h1 className="mb-6 text-2xl font-semibold">Novo orçamento</h1>
      <QuoteForm
        parties={{ clients: clients ?? [], leads: leads ?? [] }}
        products={catalog}
        defaultParty={cliente ? `c:${cliente}` : lead ? `l:${lead}` : undefined}
        defaultTitle={defaultTitle}
        defaultNotes={defaultNotes}
        defaultItems={defaultItems}
      />
    </div>
  );
}
