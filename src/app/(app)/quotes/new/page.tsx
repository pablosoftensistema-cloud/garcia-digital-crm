import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { QuoteForm } from "@/modules/quotes/quote-form";

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ cliente?: string; lead?: string }> }) {
  await requireStaff();
  const { cliente, lead } = await searchParams;
  const supabase = await createClient();
  const [{ data: clients }, { data: leads }, { data: products }] = await Promise.all([
    supabase.from("clients").select("id, name").eq("status", "active").order("name"),
    supabase.from("leads").select("id, name, company").not("stage", "in", "(won,lost)").is("client_id", null).order("name"),
    supabase.from("products").select("id, name, price, recurring").eq("active", true).order("name"),
  ]);
  return (
    <div className="max-w-4xl">
      <h1 className="mb-6 text-2xl font-semibold">Novo orçamento</h1>
      <QuoteForm
        parties={{ clients: clients ?? [], leads: leads ?? [] }}
        products={(products ?? []).map((p) => ({ ...p, price: Number(p.price) }))}
        defaultParty={cliente ? `c:${cliente}` : lead ? `l:${lead}` : undefined}
      />
    </div>
  );
}
