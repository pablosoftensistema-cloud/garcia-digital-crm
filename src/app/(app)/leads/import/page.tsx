import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { normPhone } from "@/lib/contacts";
import { ImportLeadsCsv } from "@/modules/crm-forte/components";

// 39 · Importação de leads por planilha (CSV), com aviso de duplicidade.

export default async function ImportLeadsPage() {
  await requireStaff();
  const supabase = await createClient();
  const [{ data: leads }, { data: clients }] = await Promise.all([
    supabase.from("leads").select("phone, email").limit(5000),
    supabase.from("clients").select("phone, email").limit(5000),
  ]);

  const phones: string[] = [];
  const emails: string[] = [];
  for (const r of [...(leads ?? []), ...(clients ?? [])]) {
    const p = normPhone(r.phone);
    if (p.length >= 10) phones.push(p);
    if (r.email) emails.push(r.email.toLowerCase().trim());
  }

  return (
    <div className="max-w-4xl">
      <p className="mb-2 text-sm text-ink-soft">
        <Link href="/leads" className="hover:underline">← Voltar para Leads</Link>
      </p>
      <h1 className="text-2xl font-semibold">Importar leads por planilha</h1>
      <p className="mb-6 text-sm text-ink-soft">
        Traga contatos de uma planilha CSV. Antes de importar, o sistema mostra quem já existe
        (mesmo telefone ou e-mail) para não duplicar. Os importados entram como leads novos, com você como responsável.
      </p>
      <ImportLeadsCsv existingPhones={[...new Set(phones)]} existingEmails={[...new Set(emails)]} />
    </div>
  );
}
