import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PaymentForm } from "@/modules/finance/payment-form";

export default async function NewPaymentPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, name").order("name");
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Nova cobrança</h1>
      <PaymentForm clients={clients ?? []} />
    </div>
  );
}
