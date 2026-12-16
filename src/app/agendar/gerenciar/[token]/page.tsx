import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ManageBooking } from "@/components/booking/manage-booking";
export const metadata = { title: "Gerenciar agendamento" };

const STATUS: Record<string, string> = {
  scheduled: "Agendado", confirmed: "Confirmado", cancelled: "Cancelado",
  done: "Concluído", no_show: "Não compareceu",
};

export default async function ManageBookingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_booking_by_token", { p_token: token });
  if (!data) notFound();
  const booking = data as {
    title: string; starts_at: string; status: string;
    professional: string | null; duration: number | null; business_name: string;
  };
  const when = new Date(booking.starts_at).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
  return (
    <main className="min-h-screen bg-paper">
      <header className="bg-black px-6 py-10 text-center text-white">
        <p className="text-xs uppercase tracking-widest text-white/60">Seu agendamento</p>
        <h1 className="mt-2 text-2xl font-semibold">{booking.business_name}</h1>
        <p className="mt-2 text-sm text-white/70">Remarque ou cancele por aqui, sem precisar ligar.</p>
      </header>
      <section className="mx-auto max-w-xl space-y-4 px-4 py-8">
        <div className="rounded-xl border border-line bg-white p-5">
          <p className="font-semibold">{booking.title}</p>
          <dl className="mt-3 space-y-2 text-sm text-ink-soft">
            <div className="flex justify-between gap-4"><dt>Quando</dt><dd className="text-right font-medium text-ink">{when}</dd></div>
            {booking.professional && <div className="flex justify-between gap-4"><dt>Profissional</dt><dd className="font-medium text-ink">{booking.professional}</dd></div>}
            {booking.duration && <div className="flex justify-between gap-4"><dt>Duração</dt><dd className="font-medium text-ink">{booking.duration} min</dd></div>}
            <div className="flex justify-between gap-4"><dt>Situação</dt><dd className="font-medium text-ink">{STATUS[booking.status] ?? booking.status}</dd></div>
          </dl>
          {booking.status === "cancelled" && <p className="mt-3 text-sm text-red-700">Este agendamento foi cancelado.</p>}
        </div>
        <ManageBooking token={token} status={booking.status} />
      </section>
    </main>);
}
