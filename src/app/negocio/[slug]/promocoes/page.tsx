import { notFound } from "next/navigation";
import { BusinessShell, getPublicBusiness } from "@/modules/client-products/public-page";
import { Storefront } from "@/components/client-products/public-forms";

export const metadata = { title: "Promoções relâmpago" };

// 82 · Página de promoções relâmpago com contagem regressiva.
export default async function PromoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getPublicBusiness(slug);
  if (!biz.promo_enabled) notFound();
  return (
    <BusinessShell biz={biz} title="Promoções relâmpago"
      subtitle="Ofertas por tempo limitado. Garanta a sua pelo WhatsApp antes que acabe.">
      <Storefront slug={biz.slug} businessName={biz.business_name} kind="promo"
        items={biz.promo_items} orderLabel="Quero aproveitar" />
    </BusinessShell>
  );
}
