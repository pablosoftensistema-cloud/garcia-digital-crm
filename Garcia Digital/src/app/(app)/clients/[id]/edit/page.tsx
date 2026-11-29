import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ClientForm } from "@/modules/clients/client-form";
import type { Client } from "@/types/database";

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireProfile();
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("*").eq("id", id).single();
  if (!data) notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Editar cliente</h1>
      <ClientForm client={data as Client} />
    </div>
  );
}
