import { MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { contractStatus } from "@/modules/contracts/constants";
import { paymentStatus } from "@/modules/finance/constants";
import { methodLabel } from "@/lib/form";
import { waNumber } from "@/lib/contacts";
import { formatBRL, formatDate, todayISO } from "@/lib/utils";

export default async function PortalPaymentsPage() {
  const supabase = await createClient();
  const [{ data: contracts }, { data: payments }, { data: co }] = await Promise.all([
    supabase.from("contracts").select("id, title, monthly_value, setup_value, start_date, end_date, status").order("created_at", { ascending: false }),
    supabase.from("payments").select("id, description, amount, due_date, paid_at, status, method").neq("status", "cancelled").order("due_date", { ascending: false }),
    supabase.rpc("portal_company"),
  ]);

  const today = todayISO();
  const rows = (payments ?? []).map((p) => ({
    ...p, shown: p.status === "pending" && p.due_date < today ? "overdue" : p.status,
  }));
  const open = rows.filter((r) => r.shown !== "paid").sort((a, b) => a.due_date.localeCompare(b.due_date));
  const paid = rows.filter((r) => r.shown === "paid");
  const wa = waNumber(co?.phone);

  const Row = ({ r }: { r: (typeof rows)[number] }) => {
    const st = paymentStatus(r.shown);
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{r.description ?? "Cobrança"}</p>
          <p className="text-xs text-ink-mute">
            Vence em {formatDate(r.due_date)}{r.paid_at ? ` · pago em ${formatDate(r.paid_at)}` : ""}{r.method ? ` · ${methodLabel(r.method)}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium">{formatBRL(Number(r.amount))}</span>
          <Badge tone={st.tone}>{st.label}</Badge>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Mensalidades e contratos</h1>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Seus contratos</h2>
        <Card className="divide-y divide-line">
          {(contracts ?? []).length === 0 && <p className="p-4 text-sm text-ink-soft">Nenhum contrato encontrado.</p>}
          {(contracts ?? []).map((c) => {
            const st = contractStatus(c.status);
            return (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{c.title}</p>
                  <p className="text-xs text-ink-mute">{formatDate(c.start_date)} até {c.end_date ? formatDate(c.end_date) : "sem prazo"}</p>
                </div>
                <div className="flex items-center gap-3">
                  {Number(c.monthly_value) > 0 && <span className="text-sm">{formatBRL(Number(c.monthly_value))}<span className="text-ink-mute">/mês</span></span>}
                  <Badge tone={st.tone}>{st.label}</Badge>
                </div>
              </div>
            );
          })}
        </Card>
      </section>

      {open.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Em aberto</h2>
          <Card className="divide-y divide-line">{open.map((r) => <Row key={r.id} r={r} />)}</Card>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Pagas</h2>
        <Card className="divide-y divide-line">
          {paid.length === 0 && <p className="p-4 text-sm text-ink-soft">Nenhum pagamento registrado ainda.</p>}
          {paid.map((r) => <Row key={r.id} r={r} />)}
        </Card>
      </section>

      {(co?.pix_key || wa) && (
        <Card className="p-6">
          <h2 className="mb-2 font-semibold">Como pagar</h2>
          {co?.pix_key && <p className="text-sm">Chave Pix: <strong>{co.pix_key}</strong></p>}
          {wa && (
            <a href={`https://wa.me/${wa}?text=${encodeURIComponent("Olá! Estou enviando o comprovante do meu pagamento.")}`}
              className="mt-3 inline-flex h-9 items-center gap-2 rounded-md border border-line bg-white px-4 text-sm font-medium hover:bg-paper">
              <MessageCircle size={15} /> Enviar comprovante pelo WhatsApp
            </a>
          )}
        </Card>
      )}
    </div>
  );
}
