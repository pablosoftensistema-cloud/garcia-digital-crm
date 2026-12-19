import { notFound } from "next/navigation";
import { BusinessShell, getPublicBusiness } from "@/modules/client-products/public-page";
import { Storefront } from "@/components/client-products/public-forms";

export const metadata = { title: "Cardápio digital" };

// 77 · Cardápio digital com QR Code (na gestão) e pedido no WhatsApp.
export default async function MenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getPublicBusiness(slug);
  if (!biz.menu_enabled) notFound();
  return (
    <BusinessShell biz={biz} title="Cardápio digital"
      subtitle="Escolha os itens, informe nome e WhatsApp e confirme o pedido na conversa.">
      <Storefront slug={biz.slug} businessName={biz.business_name} kind="menu"
        items={biz.menu_items} orderLabel="Seu pedido" />
    </BusinessShell>
  );
}
