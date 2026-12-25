import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireModule } from "@/lib/auth";
import { Card, Badge } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { Button, linkButtonClass } from "@/components/ui/button";
import { formatDocument } from "@/lib/utils";

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; excluido?: string }> }) {
  await requireModule("clients");
  const { q = "", excluido } = await searchParams;
  const term = q.replace(/[,()%*]/g, " ").trim();

  const supabase = await createClient();
  let query = supabase
    .from("clients")
    .select("id, name, type, document, email, phone, status")
    .order("name")
    .limit(100);
  if (term) query = query.or(`name.ilike.%${term}%,email.ilike.%${term}%,document.ilike.%${term.replace(/\D/g, "") || "§"}%`);
  const { data: clients } = await query;

  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Clientes</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/clients/import" className={linkButtonClass("outline")}><Upload size={15} /> Importar contatos</Link>
          <Link href="/clients/new" className={linkButtonClass()}><Plus size={16} /> Novo cliente</Link>
        </div>
      </div>

      {excluido && (
        <p className="mb-4 rounded-md border border-line bg-paper p-3 text-sm">Cliente excluído.</p>
      )}

      <form className="mb-4 flex gap-2">
        <Input name="q" defaultValue={q} placeholder="Buscar por nome, e-mail ou CPF/CNPJ" className="max-w-sm" />
        <Button variant="outline" type="submit">Buscar</Button>
      </form>

      <Card className="divide-y divide-line">
        {(clients ?? []).length === 0 && (
          <p className="p-6 text-sm text-ink-soft">
            {term ? "Nenhum cliente encontrado para esta busca." : "Nenhum cliente cadastrado ainda. Comece pelo botão Novo cliente."}
          </p>
        )}
        {(clients ?? []).map((c) => (
          <Link key={c.id} href={`/clients/${c.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-paper">
            <div className="min-w-0">
              <p className="truncate font-medium">{c.name}</p>
              <p className="truncate text-sm text-ink-soft">
                {formatDocument(c.document)} · {c.email ?? c.phone ?? "sem contato"}
              </p>
            </div>
            <Badge tone={c.status === "active" ? "accent" : "neutral"}>{c.status === "active" ? "Ativo" : "Inativo"}</Badge>
          </Link>
        ))}
      </Card>
    </div>
  );
}
