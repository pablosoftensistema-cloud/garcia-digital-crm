import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LeadForm } from "@/modules/leads/lead-form";
import type { Lead } from "@/types/database";

export default async function EditLeadPage({ params }: { params: Promise<{ id: string }> }) {
  await requireProfile();
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, { data: staff }] = await Promise.all([
    supabase.from("leads").select("*").eq("id", id).single(),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "employee"]).eq("active", true).order("full_name"),
  ]);
  if (!data) notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Editar lead</h1>
      <LeadForm lead={data as Lead} staff={staff ?? []} />
    </div>
  );
}
