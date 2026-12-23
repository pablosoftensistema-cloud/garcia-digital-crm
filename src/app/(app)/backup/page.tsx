import { Download } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { BACKUP_DATASETS } from "@/lib/backup-datasets";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";

// 40 · Exportação/backup dos dados (CSV/JSON). Somente administrador,
// porque o backup completo inclui o financeiro.

export default async function BackupPage() {
  const profile = await requireModule("backup");
  return (
    <div className="max-w-4xl">
      <SectionTabs tabs={SECTION_TABS.usuarios} activeHref="/backup" profile={profile} />
      <h1 className="text-2xl font-semibold">Exportação e backup</h1>
      <p className="mb-6 text-sm text-ink-soft">
        Baixe uma cópia dos dados do CRM. Guarde o arquivo em lugar seguro: ele contém dados de clientes
        e do financeiro. Recomendado baixar o backup completo pelo menos uma vez por mês.
      </p>

      <Card className="mb-6 border-accent/40 p-6">
        <h2 className="mb-1 font-semibold">Backup completo (JSON)</h2>
        <p className="mb-4 text-sm text-ink-soft">
          Todas as tabelas num arquivo só: clientes, leads, orçamentos, contratos, chamados, financeiro,
          agenda, tarefas, etiquetas, modelos, metas e assinaturas (os arquivos anexados ficam no Supabase;
          aqui vão os registros deles).
        </p>
        <a
          href="/api/backup?formato=json"
          className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-5 text-sm font-medium text-white hover:bg-accent-dark"
        >
          <Download size={16} aria-hidden /> Baixar backup completo (.json)
        </a>
      </Card>

      <Card className="p-6">
        <h2 className="mb-1 font-semibold">Planilhas (CSV)</h2>
        <p className="mb-4 text-sm text-ink-soft">
          Uma planilha por assunto, para abrir no Excel ou Google Planilhas (separador ponto e vírgula).
        </p>
        <ul className="divide-y divide-line">
          {BACKUP_DATASETS.map((d) => (
            <li key={d.table} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-medium">{d.label}</p>
                <p className="text-xs text-ink-mute">Tabela {d.table}</p>
              </div>
              <a
                href={`/api/backup?formato=csv&conjunto=${d.table}`}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-white px-4 text-sm font-medium hover:bg-paper"
              >
                <Download size={14} aria-hidden /> CSV
              </a>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
