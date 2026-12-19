import { notFound } from "next/navigation";
import { BusinessShell, getPublicBusiness } from "@/modules/client-products/public-page";
import { LoyaltyEnroll } from "@/components/client-products/public-forms";

export const metadata = { title: "Cartão fidelidade" };

// 84 · Programa de fidelidade digital (carimbo no celular).
export default async function LoyaltyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getPublicBusiness(slug);
  if (!biz.loyalty_enabled || !biz.loyalty) notFound();
  return (
    <BusinessShell biz={biz} title={biz.loyalty.title}
      subtitle={`Junte ${biz.loyalty.stamps_required} carimbos${biz.loyalty.reward_text ? ` e ganhe: ${biz.loyalty.reward_text}` : ""}.`}>
      <div className="space-y-6">
        <div className="flex flex-wrap justify-center gap-2" aria-hidden>
          {Array.from({ length: biz.loyalty.stamps_required }).map((_, i) => (
            <span key={i} className="grid size-11 place-items-center rounded-full border-2 border-dashed border-line bg-white text-sm text-ink-mute">
              {i + 1}
            </span>
          ))}
        </div>
        <LoyaltyEnroll slug={biz.slug} businessName={biz.business_name} />
        <p className="text-center text-sm text-ink-soft">
          Já tem cartão? Abra o link que você guardou ou peça no balcão para reenviarem pelo WhatsApp.
        </p>
      </div>
    </BusinessShell>
  );
}
