import { createClient } from "@/lib/supabase/server";
import { formatBRL, formatDate } from "@/lib/utils";
import { SIGNER_ROLE_LABEL } from "@/lib/cpf";
import { SignForm } from "./sign-form";

export const dynamic = "force-dynamic";

type PublicLink = {
  contract_title: string;
  contract_description: string | null;
  monthly_value: number;
  setup_value: number;
  recurring: boolean;
  start_date: string | null;
  end_date: string | null;
  client_name: string | null;
  company_name: string;
  signer_role: string;
  signer_name: string | null;
  expired: boolean;
  used: boolean;
  expires_at: string | null;
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8">
      <div className="mx-auto max-w-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto h-28 w-auto" />
        <h1 className="mt-2 text-center text-xl font-semibold text-white">Assinatura de contrato</h1>
        <p className="mb-6 text-center text-sm text-slate-300">Assine pelo celular, sem precisar imprimir nada.</p>
        {children}
      </div>
    </main>
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl bg-white p-6 text-center shadow">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 text-sm text-slate-600">{text}</p>
    </div>
  );
}

export default async function AssinarPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_signature_link", { p_token: token });
  const link = (data ?? null) as PublicLink | null;

  if (!link) {
    return (
      <Shell>
        <Notice title="Link inválido" text="Este link de assinatura não foi encontrado. Confira se copiou o link inteiro ou peça um novo à Garcia Digital." />
      </Shell>
    );
  }
  if (link.used) {
    return (
      <Shell>
        <Notice title="Contrato já assinado ✅" text="Este link já foi usado e a assinatura está registrada no sistema da Garcia Digital. Obrigado!" />
      </Shell>
    );
  }
  if (link.expired) {
    return (
      <Shell>
        <Notice title="Link expirado" text="Este link de assinatura venceu. Peça um novo link à Garcia Digital para assinar." />
      </Shell>
    );
  }

  const role = SIGNER_ROLE_LABEL[link.signer_role] ?? link.signer_role;

  return (
    <Shell>
      <div className="mb-5 space-y-2 rounded-2xl bg-white p-5 shadow">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
          {link.company_name} · assinatura do {role.toLowerCase()}
        </p>
        <h2 className="text-lg font-semibold text-slate-900">{link.contract_title}</h2>
        {link.client_name && <p className="text-sm text-slate-600">Cliente: <strong className="text-slate-900">{link.client_name}</strong></p>}
        <dl className="grid grid-cols-2 gap-3 pt-1 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Valor mensal</dt>
            <dd className="font-medium text-slate-900">{formatBRL(Number(link.monthly_value))}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Implantação</dt>
            <dd className="font-medium text-slate-900">{formatBRL(Number(link.setup_value))}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Início</dt>
            <dd className="font-medium text-slate-900">{link.start_date ? formatDate(link.start_date) : "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Término</dt>
            <dd className="font-medium text-slate-900">{link.end_date ? formatDate(link.end_date) : "Sem prazo"}</dd>
          </div>
        </dl>
        {link.contract_description && (
          <div className="pt-1">
            <p className="text-xs text-slate-500">Condições comerciais</p>
            <p className="whitespace-pre-wrap text-sm text-slate-800">{link.contract_description}</p>
          </div>
        )}
      </div>

      <SignForm token={token} expectedName={link.signer_name} />
    </Shell>
  );
}
