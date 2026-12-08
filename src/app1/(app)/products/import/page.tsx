import { requireAdmin } from "@/lib/auth";
import { ImportProductsForm } from "@/modules/products/import-form";

export default async function ImportProductsPage() {
  await requireAdmin();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Importar produtos</h1>
      <ImportProductsForm />
    </div>
  );
}
