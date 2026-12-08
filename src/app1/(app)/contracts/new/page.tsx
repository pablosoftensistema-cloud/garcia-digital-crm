import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ContractForm } from "@/modules/contracts/contract-form";

export default async function NewContractPage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await requireAdmin();
  const { cliente } = await searchParams;
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, name").order("name");
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Novo contrato</h1>
      <ContractForm clients={clients ?? []} defaultClient={cliente} />
    </div>
  );
}
