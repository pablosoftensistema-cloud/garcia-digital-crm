import { requireAdmin } from "@/lib/auth";
import { ProductForm } from "@/modules/products/product-form";

export default async function NewProductPage() {
  await requireAdmin();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Novo produto</h1>
      <ProductForm />
    </div>
  );
}
