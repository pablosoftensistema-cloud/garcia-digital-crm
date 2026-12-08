import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TicketForm } from "@/modules/tickets/ticket-form";

export default async function NewTicketPage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await requireStaff();
  const { cliente } = await searchParams;
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, name").eq("status", "active").order("name");
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Novo chamado</h1>
      <TicketForm clients={clients ?? []} defaultClient={cliente} />
    </div>
  );
}
