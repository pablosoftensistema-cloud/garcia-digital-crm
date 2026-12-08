import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ContractForm } from "@/modules/contracts/contract-form";

export default async function EditContractPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, { data: clients }] = await Promise.all([
    supabase.from("contracts").select("*").eq("id", id).single(),
    supabase.from("clients").select("id, name").order("name"),
  ]);
  if (!data) notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Editar contrato</h1>
      <ContractForm contract={data} clients={clients ?? []} />
    </div>
  );
}
