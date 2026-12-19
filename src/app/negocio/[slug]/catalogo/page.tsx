import { notFound } from "next/navigation";
import { BusinessShell, getPublicBusiness } from "@/modules/client-products/public-page";
import { Storefront } from "@/components/client-products/public-forms";

export const metadata = { title: "Catálogo digital" };

// 78 · Catálogo digital para lojas, com pedido no WhatsApp.
export default async function CatalogPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getPublicBusiness(slug);
  if (!biz.catalog_enabled) notFound();
  return (
    <BusinessShell biz={biz} title="Catálogo digital"
      subtitle="Escolha os produtos e finalize pelo WhatsApp da loja.">
      <Storefront slug={biz.slug} businessName={biz.business_name} kind="catalog"
        items={biz.catalog_items} orderLabel="Sua sacola" />
    </BusinessShell>
  );
}
