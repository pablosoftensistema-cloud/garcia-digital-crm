import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BookingForm } from "@/components/booking/booking-form";
import { VisitTracker } from "@/components/visit-tracker";
export const metadata = { title: "Agendamento online" };
export default async function BookingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_booking_page", { p_slug: slug });
  if (!data) notFound();
  const page = data as { business_name: string; services: {name:string;price:number|null;duration:number}[]; busy: string[] };
  return (
    <main className="min-h-screen bg-paper">
      <VisitTracker page="agendamento" />
      <header className="bg-black px-6 py-10 text-center text-white">
        <p className="text-xs uppercase tracking-widest text-white/60">Agendamento online</p>
        <h1 className="mt-2 text-2xl font-semibold">{page.business_name}</h1>
        <p className="mt-2 text-sm text-white/70">Escolha o serviço, o dia e o horário. Leva menos de um minuto.</p>
      </header>
      <section className="mx-auto max-w-xl px-4 py-8">
        <BookingForm slug={slug} business={page.business_name} services={page.services} busy={page.busy ?? []} />
        <p className="mt-4 text-center text-xs text-ink-mute">Horários de segunda a sábado, das 8h às 18h.</p>
      </section>
    </main>);
}
