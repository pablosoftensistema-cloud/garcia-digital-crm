import { notFound } from "next/navigation";
import { BusinessShell, getPublicBusiness } from "@/modules/client-products/public-page";
import { PollVote } from "@/components/client-products/public-forms";

export const metadata = { title: "Enquetes" };

// 86 · Enquete/votação para os clientes do cliente.
export default async function PollsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getPublicBusiness(slug);
  if (!biz.polls_enabled) notFound();
  return (
    <BusinessShell biz={biz} title="Enquetes"
      subtitle="Sua opinião ajuda a gente a melhorar. Um voto por telefone em cada enquete.">
      <div className="space-y-6">
        {biz.polls.length === 0 && (
          <p className="rounded-lg border border-line bg-white p-6 text-sm text-ink-soft">
            Nenhuma enquete aberta no momento. Volte em breve!
          </p>
        )}
        {biz.polls.map((poll) => (
          <PollVote key={poll.id} slug={biz.slug} businessName={biz.business_name} poll={poll} />
        ))}
      </div>
    </BusinessShell>
  );
}
