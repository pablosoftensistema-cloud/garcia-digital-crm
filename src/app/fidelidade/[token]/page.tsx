import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { QrLink } from "@/modules/client-products/components";
import { getOrigin } from "@/lib/origin";

export const metadata = { title: "Meu cartão fidelidade" };

// 84 · Cartão fidelidade no celular do cliente final, pelo link com token.
export default async function LoyaltyCardPage({
  params,
}: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const supabase = await createClient();
  const [{ data }, origin] = await Promise.all([
    supabase.rpc("public_loyalty_card", { p_token: token }),
    getOrigin(),
  ]);
  if (!data) notFound();
  const card = data as {
    business_name: string; customer_name: string; stamps: number;
    rewards_redeemed: number; title: string; stamps_required: number;
    reward_text: string | null;
  };
  const ready = card.stamps >= card.stamps_required;
  const shown = Math.min(card.stamps, card.stamps_required);

  return (
    <main className="min-h-screen bg-paper">
      <header className="bg-black px-6 py-10 text-center text-white">
        <p className="text-xs uppercase tracking-widest text-white/60">{card.title}</p>
        <h1 className="mt-2 text-2xl font-semibold">{card.business_name}</h1>
        <p className="mt-2 text-sm text-white/70">Cartão de {card.customer_name}</p>
      </header>
      <section className="mx-auto max-w-xl space-y-6 px-4 py-8">
        <div className="rounded-2xl border border-line bg-white p-6 text-center">
          <div className="flex flex-wrap justify-center gap-2" aria-label={`${card.stamps} de ${card.stamps_required} carimbos`}>
            {Array.from({ length: card.stamps_required }).map((_, i) => (
              <span key={i} aria-hidden
                className={`grid size-12 place-items-center rounded-full text-base font-semibold ${
                  i < shown ? "bg-accent text-white" : "border-2 border-dashed border-line text-ink-mute"
                }`}>
                {i < shown ? "★" : i + 1}
              </span>
            ))}
          </div>
          <p className="mt-5 font-semibold">
            {ready
              ? "🎉 Recompensa liberada! Mostre este cartão no balcão."
              : `${card.stamps} de ${card.stamps_required} carimbos — faltam ${card.stamps_required - card.stamps}.`}
          </p>
          {card.reward_text && <p className="mt-1 text-sm text-ink-soft">Recompensa: {card.reward_text}</p>}
          {card.rewards_redeemed > 0 && (
            <p className="mt-1 text-xs text-ink-mute">{card.rewards_redeemed} recompensa(s) já resgatada(s).</p>
          )}
        </div>
        <div className="flex justify-center rounded-lg border border-line bg-white p-6">
          <QrLink url={`${origin}/fidelidade/${token}`} label="Mostre no balcão para carimbar" />
        </div>
        <p className="text-center text-xs text-ink-mute">
          Guarde este link no celular (adicione à tela inicial). Ele mostra só o seu cartão.
        </p>
      </section>
    </main>
  );
}
