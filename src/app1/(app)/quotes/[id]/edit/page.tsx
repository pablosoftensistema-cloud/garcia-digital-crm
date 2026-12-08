import { notFound, redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { QuoteForm } from "@/modules/quotes/quote-form";

export default async function EditQuotePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: q }, { data: lines }, { data: clients }, { data: leads }, { data: products }] = await Promise.all([
    supabase.from("quotes").select("*").eq("id", id).single(),
    supabase.from("quote_items").select("*").eq("quote_id", id).order("position"),
    supabase.from("clients").select("id, name").eq("status", "active").order("name"),
    supabase.from("leads").select("id, name, company").not("stage", "in", "(won,lost)").is("client_id", null).order("name"),
    supabase.from("products").select("id, name, price, recurring").eq("active", true).order("name"),
  ]);
  if (!q) notFound();
  if (q.status === "approved") redirect(`/quotes/${id}`);

  // Garante que o cliente/lead atual aparece na lista mesmo se estiver inativo
  const clientList = clients ?? [];
  const leadList = leads ?? [];
  if (q.client_id && !clientList.some((c) => c.id === q.client_id)) {
    const { data: c } = await supabase.from("clients").select("id, name").eq("id", q.client_id).single();
    if (c) clientList.push(c);
  }
  if (q.lead_id && !leadList.some((l) => l.id === q.lead_id)) {
    const { data: l } = await supabase.from("leads").select("id, name, company").eq("id", q.lead_id).single();
    if (l) leadList.push(l);
  }

  return (
    <div className="max-w-4xl">
      <h1 className="mb-6 text-2xl font-semibold">Editar orçamento {q.number}</h1>
      <QuoteForm
        parties={{ clients: clientList, leads: leadList }}
        products={(products ?? []).map((p) => ({ ...p, price: Number(p.price) }))}
        initial={{
          id, title: q.title, notes: q.notes, valid_until: q.valid_until, discount: Number(q.discount),
          party: q.client_id ? `c:${q.client_id}` : `l:${q.lead_id}`,
          items: (lines ?? []).map((l) => ({
            product_id: l.product_id, description: l.description, recurring: l.recurring,
            quantity: String(Number(l.quantity)).replace(".", ","), unit_price: String(Number(l.unit_price)).replace(".", ","),
          })),
        }}
      />
    </div>
  );
}
