import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CompanyForm } from "@/modules/settings/company-form";

export default async function CompanyPage() {
  await requireModule("company");
  const supabase = await createClient();
  const { data } = await supabase.from("company_settings").select("*").eq("id", true).single();
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Dados da empresa</h1>
      <p className="mb-6 text-sm text-ink-soft">Esses dados saem no cabeçalho dos orçamentos e na identificação da contratada nos contratos.</p>
      <CompanyForm company={data ?? {}} />
    </div>
  );
}
