import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ProductForm } from "@/modules/products/product-form";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("*").eq("id", id).single();
  if (!data) notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Editar produto</h1>
      <ProductForm product={data} />
    </div>
  );
}
