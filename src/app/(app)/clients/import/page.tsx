import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { normPhone } from "@/lib/contacts";
import { ImportContacts } from "@/modules/clients/import-contacts";

export default async function ImportContactsPage() {
  await requireStaff();
  const supabase = await createClient();
  const [{ data: cl }, { data: ld }] = await Promise.all([
    supabase.from("clients").select("phone, email"),
    supabase.from("leads").select("phone, email"),
  ]);
  const rows = [...(cl ?? []), ...(ld ?? [])];
  const phones = [...new Set(rows.map((r) => normPhone(r.phone)).filter(Boolean))];
  const emails = [...new Set(rows.map((r) => (r.email ?? "").toLowerCase()).filter(Boolean))];

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold">Importar contatos do celular</h1>
      <p className="mb-6 text-sm text-ink-soft">Traga seus contatos para o CRM como clientes ou leads, escolhendo um a um ou em lote.</p>
      <ImportContacts knownPhones={phones} knownEmails={emails} />
    </div>
  );
}
