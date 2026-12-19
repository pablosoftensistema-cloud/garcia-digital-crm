import { Star } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { ReferralForm, SatisfactionForm } from "@/modules/portal/components";
import { referralStatusLabel } from "@/modules/portal/constants";
import { formatDate } from "@/lib/utils";

// 70 programa de indicação com registro · 71 pesquisa de satisfação.
export default async function PortalReferralPage() {
  await requireProfile();
  const supabase = await createClient();
  const [{ data: referrals }, { data: surveys }] = await Promise.all([
    supabase.from("portal_referrals")
      .select("id, referred_name, status, created_at")
      .order("created_at", { ascending: false }).limit(50),
    supabase.from("portal_satisfaction")
      .select("id, rating, comment, created_at")
      .order("created_at", { ascending: false }).limit(10),
  ]);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Indicar e avaliar</h1>
        <p className="text-sm text-ink-soft">Indique quem precisa da Garcia Digital e conte como estamos indo.</p>
      </div>

      <section className="space-y-4">
        <Card className="space-y-4 p-6">
          <div>
            <h2 className="font-semibold">Indique uma empresa ou pessoa</h2>
            <p className="text-sm text-ink-soft">
              Registre aqui e a Garcia Digital entra em contato. Você acompanha o andamento das suas indicações abaixo.
            </p>
          </div>
          <ReferralForm />
        </Card>
        {(referrals ?? []).length > 0 && (
          <Card className="divide-y divide-line">
            {(referrals ?? []).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-medium">{r.referred_name}</p>
                  <p className="text-xs text-ink-mute">Indicado em {formatDate(r.created_at)}</p>
                </div>
                <Badge tone={r.status === "converted" ? "accent" : r.status === "new" ? "warn" : "neutral"}>
                  {referralStatusLabel(r.status)}
                </Badge>
              </div>
            ))}
          </Card>
        )}
      </section>

      <section className="space-y-4">
        <Card className="space-y-4 p-6">
          <div>
            <h2 className="font-semibold">Pesquisa de satisfação</h2>
            <p className="text-sm text-ink-soft">Sua avaliação ajuda a Garcia Digital a melhorar o atendimento.</p>
          </div>
          <SatisfactionForm />
        </Card>
        {(surveys ?? []).length > 0 && (
          <Card className="divide-y divide-line">
            {(surveys ?? []).map((s) => (
              <div key={s.id} className="space-y-1 p-4">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <span className="flex" aria-label={`${s.rating} de 5 estrelas`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} size={15} className={n <= s.rating ? "fill-accent text-accent" : "text-line"} />
                    ))}
                  </span>
                  <span className="text-xs text-ink-mute">{formatDate(s.created_at)}</span>
                </p>
                {s.comment && <p className="text-sm text-ink-soft">{s.comment}</p>}
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
