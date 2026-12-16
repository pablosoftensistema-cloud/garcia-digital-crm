import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { contractStatus } from "@/modules/contracts/constants";
import { GeneratePayments } from "@/modules/contracts/generate-payments";
import { DeleteContractButton } from "@/modules/contracts/delete-contract-button";
import { paymentStatus } from "@/modules/finance/constants";
import { formatBRL, formatDate, formatDateTime } from "@/lib/utils";

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-ink-mute">{label}</dt>
      <dd className="text-sm">{value || "—"}</dd>
    </div>
  );
}

export default async function ContractPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ assinado?: string }> }) {
  const profile = await requireStaff();
  const isAdmin = profile.role === "admin";
  const { id } = await params;
  const { assinado } = await searchParams;
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("contracts").select("*, clients(id, name)").eq("id", id).single();
  if (!c) notFound();
  const client = c.clients as unknown as { id: string; name: string } | null;
  const st = contractStatus(c.status);

  const { data: signatures } = await supabase
    .from("contract_signatures")
    .select("id, signer_name, signer_document, signature_data, signed_at")
    .eq("contract_id", id)
    .order("signed_at", { ascending: false });
  const latestSignature = signatures?.[0] ?? null;

  const { data: payments } = isAdmin
    ? await supabase.from("payments").select("id, description, amount, due_date, status").eq("contract_id", id).order("due_date")
    : { data: [] };

  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{c.title}</h1>
          <p className="text-sm text-ink-soft">
            {client ? <Link href={`/clients/${client.id}`} className="hover:underline">{client.name}</Link> : "—"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={st.tone}>{st.label}</Badge>
          {isAdmin && (
            <>
              <Link href={`/contracts/${id}/edit`} className={linkButtonClass("outline")}><Pencil size={15} /> Editar</Link>
              <DeleteContractButton id={id} />
            </>
          )}
        </div>
      </div>

      {assinado === "1" && (
        <p role="status" className="mb-4 rounded-md bg-accent-tint p-3 text-sm text-accent-dark">
          Assinatura registrada com sucesso. Ela já aparece abaixo e no documento do contrato.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-6">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Row label="Valor mensal" value={formatBRL(Number(c.monthly_value))} />
              <Row label="Taxa de implantação" value={formatBRL(Number(c.setup_value))} />
              <Row label="Início" value={formatDate(c.start_date)} />
              <Row label="Término" value={c.end_date ? formatDate(c.end_date) : "Sem prazo"} />
              <Row label="Cobrança" value={c.recurring ? "Recorrente" : "Avulsa"} />
              <div className="sm:col-span-2"><Row label="Condições comerciais" value={c.description} /></div>
            </dl>
          </Card>

          {isAdmin && (
            <Card className="p-6">
              <h2 className="mb-3 font-semibold">Cobranças deste contrato</h2>
              {(payments ?? []).length === 0 && <p className="text-sm text-ink-soft">Nenhuma cobrança gerada ainda.</p>}
              <ul className="divide-y divide-line">
                {(payments ?? []).map((p) => {
                  const ps = paymentStatus(p.status);
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="truncate">{p.description}</span>
                      <span className="flex shrink-0 items-center gap-3">
                        <span className="text-ink-soft">{formatDate(p.due_date)}</span>
                        <span>{formatBRL(Number(p.amount))}</span>
                        <Badge tone={ps.tone}>{ps.label}</Badge>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          <Card className="p-6">
            <h2 className="mb-2 font-semibold">Assinatura do cliente</h2>
            {latestSignature ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={latestSignature.signature_data} alt={`Assinatura de ${latestSignature.signer_name}`}
                  className="max-h-28 w-auto rounded-md border border-line bg-white p-2" />
                <p className="mt-2 text-sm text-ink-soft">
                  Assinado por <strong className="text-ink">{latestSignature.signer_name}</strong>
                  {latestSignature.signer_document ? ` · doc. ${latestSignature.signer_document}` : ""}
                  {" "}em {formatDateTime(latestSignature.signed_at)}.
                  {(signatures ?? []).length > 1 ? ` (${(signatures ?? []).length} registros de assinatura)` : ""}
                </p>
              </>
            ) : (
              <p className="text-sm text-ink-soft">
                Ainda sem assinatura registrada. Passe o celular para o cliente assinar desenhando na tela.
              </p>
            )}
            <Link href={`/contracts/${id}/assinar`} className={`${linkButtonClass(latestSignature ? "outline" : "primary")} mt-3`}>
              {latestSignature ? "Assinar novamente" : "Assinar pelo celular"}
            </Link>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Link href={`/contracts/${id}/document`} className={linkButtonClass()}>Ver contrato para imprimir / PDF</Link>
            {client && (
              <Link href={`/documents?cliente=${client.id}`} className={linkButtonClass("outline")}>
                Ver documentos do cliente
              </Link>
            )}
          </div>
        </div>

        {isAdmin && (
          <Card className="h-fit p-6">
            <h2 className="mb-1 font-semibold">Gerar cobranças</h2>
            <p className="mb-4 text-sm text-ink-soft">Cria as parcelas mensais no Financeiro a partir do valor mensal.</p>
            <GeneratePayments contractId={id} hasSetup={Number(c.setup_value) > 0} />
          </Card>
        )}
      </div>
    </div>
  );
}
