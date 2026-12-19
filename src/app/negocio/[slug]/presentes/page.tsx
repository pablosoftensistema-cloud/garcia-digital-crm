import { notFound } from "next/navigation";
import { BusinessShell, getPublicBusiness } from "@/modules/client-products/public-page";
import { GiftListView } from "@/components/client-products/public-forms";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Lista de presentes" };

// 88 · Lista de presentes/eventos com reserva por convidado.
export default async function GiftsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getPublicBusiness(slug);
  if (!biz.gifts_enabled) notFound();
  return (
    <BusinessShell biz={biz} title="Lista de presentes"
      subtitle="Escolha um presente e reserve com seu nome e WhatsApp, sem repetir o presente de outro convidado.">
      <div className="space-y-6">
        {biz.gift_lists.length === 0 && (
          <p className="rounded-lg border border-line bg-white p-6 text-sm text-ink-soft">
            Nenhuma lista publicada no momento.
          </p>
        )}
        {biz.gift_lists.map((list) => (
          <div key={list.id} className="space-y-2">
            {list.event_date && (
              <p className="text-sm text-ink-soft">Evento em {formatDate(list.event_date)}</p>
            )}
            <GiftListView slug={biz.slug} businessName={biz.business_name} list={list} />
          </div>
        ))}
      </div>
    </BusinessShell>
  );
}
