import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LeadForm } from "@/modules/leads/lead-form";

export default async function NewLeadPage() {
  await requireProfile();
  const supabase = await createClient();
  const { data: staff } = await supabase
    .from("profiles").select("id, full_name").in("role", ["admin", "employee"]).eq("active", true).order("full_name");
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Novo lead</h1>
      <LeadForm staff={staff ?? []} />
    </div>
  );
}
