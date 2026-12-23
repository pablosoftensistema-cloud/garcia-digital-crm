import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { DeleteProductButton } from "@/modules/products/delete-product-button";
import { formatBRL } from "@/lib/utils";

export default async function ProductsPage() {
  const profile = await requireModule("products");
  const isAdmin = profile.role === "admin";
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("*").order("name");
  const products = data ?? [];

  return (
    <div className="max-w-4xl">
      <SectionTabs tabs={SECTION_TABS.produtos} activeHref="/products" profile={profile} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Produtos e serviços</h1>
          <p className="text-sm text-ink-soft">Catálogo usado nos orçamentos e contratos.</p>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <Link href="/products/import" className={linkButtonClass("outline")}><Upload size={15} /> Importar planilha</Link>
            <Link href="/products/new" className={linkButtonClass()}><Plus size={16} /> Novo produto</Link>
          </div>
        )}
      </div>

      <Card className="divide-y divide-line">
        {products.length === 0 && <p className="p-6 text-sm text-ink-soft">Nenhum produto cadastrado.</p>}
        {products.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className={`truncate text-sm font-medium ${p.active ? "" : "text-ink-mute line-through"}`}>{p.name}</p>
              {p.description && <p className="truncate text-xs text-ink-soft">{p.description}</p>}
            </div>
            <div className="flex items-center gap-4">
              {p.recurring && <Badge tone="accent">Mensal</Badge>}
              {!p.active && <Badge>Inativo</Badge>}
              <span className="text-sm font-medium">{formatBRL(Number(p.price))}</span>
              {isAdmin && (
                <div className="flex items-center gap-3 text-xs">
                  <Link href={`/products/${p.id}/edit`} className="text-accent-dark hover:underline">Editar</Link>
                  <DeleteProductButton id={p.id} />
                </div>
              )}
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
