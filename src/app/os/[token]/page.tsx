import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatBRL, formatDate, formatDateTime } from "@/lib/utils";
import { serviceOrderStatusLabel } from "@/modules/client-products/constants";

export const metadata = { title: "Acompanhar ordem de serviço" };

// 79 · Acompanhamento da ordem de serviço pelo cliente final, sem login,
// só pelo link com token (dados internos nunca aparecem aqui).
export default async function ServiceOrderTrackPage({
  params,
}: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_service_order", { p_token: token });
  if (!data) notFound();
  const order = data as {
    business_name: string; customer_name: string; equipment: string | null;
    plate_or_serial: string | null; problem: string | null; diagnosis: string | null;
    budget_amount: number | null; status: string; promised_date: string | null;
    updated_at: string;
  };
  const steps = ["received", "diagnosing", "waiting_approval", "in_progress", "ready", "delivered"];
  const current = steps.indexOf(order.status);

  return (
    <main className="min-h-screen bg-paper">
      <header className="bg-black px-6 py-10 text-center text-white">
        <p className="text-xs uppercase tracking-widest text-white/60">Ordem de serviço</p>
        <h1 className="mt-2 text-2xl font-semibold">{order.business_name}</h1>
        <p className="mt-2 text-sm text-white/70">Olá, {order.customer_name}! Veja como está o seu serviço.</p>
      </header>
      <section className="mx-auto max-w-xl space-y-6 px-4 py-8">
        <div className="rounded-lg border border-line bg-white p-6">
          <p className="text-sm text-ink-soft">Situação atual</p>
          <p className="mt-1 text-xl font-semibold text-accent-dark">
            {serviceOrderStatusLabel(order.status)}
          </p>
          {current >= 0 && (
            <ol className="mt-5 space-y-2">
              {steps.map((step, i) => (
                <li key={step} className={`flex items-center gap-3 text-sm ${i <= current ? "font-medium text-ink" : "text-ink-mute"}`}>
                  <span aria-hidden className={`grid size-6 place-items-center rounded-full text-xs ${i <= current ? "bg-accent text-white" : "border border-line bg-paper"}`}>
                    {i < current ? "✓" : i + 1}
                  </span>
                  {serviceOrderStatusLabel(step)}
                </li>
              ))}
            </ol>
          )}
          <p className="mt-4 text-xs text-ink-mute">Atualizado em {formatDateTime(order.updated_at)}</p>
        </div>
        <div className="space-y-2 rounded-lg border border-line bg-white p-6 text-sm">
          {(order.equipment || order.plate_or_serial) && (
            <p><strong>Veículo/equipamento:</strong> {[order.equipment, order.plate_or_serial].filter(Boolean).join(" · ")}</p>
          )}
          {order.problem && <p><strong>Problema relatado:</strong> {order.problem}</p>}
          {order.diagnosis && <p><strong>Diagnóstico:</strong> {order.diagnosis}</p>}
          {order.budget_amount != null && <p><strong>Orçamento:</strong> {formatBRL(order.budget_amount)}</p>}
          {order.promised_date && <p><strong>Data prometida:</strong> {formatDate(order.promised_date)}</p>}
        </div>
        <p className="text-center text-xs text-ink-mute">
          Guarde este link: ele mostra só a sua ordem de serviço, sem precisar de senha.
        </p>
      </section>
    </main>
  );
}
