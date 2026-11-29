import { notFound } from "next/navigation";

const modules: Record<string, { title: string; text: string }> = {
  leads: { title: "Leads", text: "Funil comercial: origem, responsável, propostas e estágio da negociação." },
  contracts: { title: "Contratos", text: "Serviços contratados, valores, vigência e documentos assinados." },
  tickets: { title: "Chamados", text: "Protocolo, prioridade, responsável e histórico de interações." },
  documents: { title: "Documentos", text: "Arquivos de clientes, contratos e propostas no Supabase Storage." },
  finance: { title: "Financeiro", text: "Cobranças, pagamentos, vencimentos e receita recorrente." },
  agenda: { title: "Agenda e relatórios", text: "Compromissos, retornos comerciais e indicadores por período." },
};

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const m = modules[module];
  if (!m) notFound();
  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold">{m.title}</h1>
      <p className="mt-2 text-ink-soft">{m.text}</p>
      <p className="mt-6 rounded-md bg-white p-4 text-sm text-ink-soft border border-line">
        Este módulo será construído nas próximas etapas. As tabelas e as regras de segurança já existem no banco.
      </p>
    </div>
  );
}
