import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SatisfactionForm } from "@/components/booking/satisfaction-form";
export const metadata = { title: "Avaliar atendimento" };

export default async function SatisfactionPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_booking_by_token", { p_token: token });
  if (!data) notFound();
  const booking = data as { business_name: string };
  return (
    <main className="min-h-screen bg-paper">
      <header className="bg-black px-6 py-10 text-center text-white">
        <p className="text-xs uppercase tracking-widest text-white/60">Pesquisa de satisfação</p>
        <h1 className="mt-2 text-2xl font-semibold">{booking.business_name}</h1>
        <p className="mt-2 text-sm text-white/70">Como foi seu atendimento? Leva menos de um minuto.</p>
      </header>
      <section className="mx-auto max-w-xl px-4 py-8">
        <SatisfactionForm token={token} />
      </section>
    </main>);
}
