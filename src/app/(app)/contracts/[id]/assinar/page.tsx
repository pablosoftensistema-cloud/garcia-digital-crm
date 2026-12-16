import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { formatBRL, formatDate, formatDateTime } from "@/lib/utils";
import { SignaturePad } from "@/modules/crm-forte/components";

// 55 · Assinatura de contrato digital simples pelo celular:
// o cliente desenha a assinatura na tela e o registro fica guardado.

export default async function AssinarContratoPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const supabase = await createClient();

  const { data: contract } = await supabase
    .from("contracts")
    .select("*, clients(id, name, document)")
    .eq("id", id)
    .single();
  if (!contract) notFound();
  const client = contract.clients as unknown as { id: string; name: string; document: string | null } | null;

  const { data: signatures } = await supabase
    .from("contract_signatures")
    .select("id, signer_name, signer_document, signed_at")
    .eq("contract_id", id)
    .order("signed_at", { ascending: false });

  return (
    <div className="mx-auto max-w-2xl">
      <p className="mb-2 text-sm text-ink-soft">
        <Link href={`/contracts/${id}`} className="hover:underline">← Voltar ao contrato</Link>
      </p>
      <h1 className="text-2xl font-semibold">Assinar contrato</h1>
      <p className="mb-6 text-sm text-ink-soft">
        Passe o celular para o cliente: ele confere o resumo, desenha a assinatura com o dedo e confirma.
        Antes de assinar, mostre o{" "}
        <Link href={`/contracts/${id}/document`} className="font-medium text-accent-dark underline">
          contrato completo
        </Link>.
      </p>

      <Card className="mb-6 p-5">
        <h2 className="font-semibold">{contract.title}</h2>
        <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-ink-mute">Cliente</dt><dd>{client?.name ?? "—"}</dd></div>
          <div><dt className="text-xs text-ink-mute">Início</dt><dd>{formatDate(contract.start_date)}</dd></div>
          <div><dt className="text-xs text-ink-mute">Valor mensal</dt><dd>{formatBRL(Number(contract.monthly_value))}</dd></div>
          <div><dt className="text-xs text-ink-mute">Implantação</dt><dd>{formatBRL(Number(contract.setup_value))}</dd></div>
        </dl>
        {contract.description && (
          <p className="mt-3 whitespace-pre-wrap border-t border-line pt-3 text-sm text-ink-soft">{contract.description}</p>
        )}
      </Card>

      {(signatures ?? []).length > 0 && (
        <Card className="mb-6 border-accent/40 p-5">
          <h2 className="mb-2 font-semibold">Assinaturas já registradas</h2>
          <ul className="space-y-1 text-sm">
            {(signatures ?? []).map((s) => (
              <li key={s.id}>
                {s.signer_name}
                {s.signer_document ? ` · doc. ${s.signer_document}` : ""} · {formatDateTime(s.signed_at)}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-mute">Assinar de novo adiciona um novo registro, sem apagar o anterior.</p>
        </Card>
      )}

      <Card className="p-5">
        <SignaturePad
          contractId={id}
          defaultName={client?.name ?? ""}
          defaultDocument={client?.document ?? null}
        />
      </Card>
    </div>
  );
}
