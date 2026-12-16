import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { toCsv } from "@/lib/crm-forte";
import { BACKUP_DATASETS, type BackupTable } from "@/lib/backup-datasets";
import { todayISO } from "@/lib/utils";

// 40 · Exportação/backup. Somente administrador (inclui financeiro).
// ?formato=json -> backup completo | ?formato=csv&conjunto=leads -> planilha

async function fetchAll(table: BackupTable): Promise<Record<string, unknown>[]> {
  const supabase = await createClient();
  const rows: Record<string, unknown>[] = [];
  const page = 1000;
  const orderCol = table === "lead_tag_links" ? "lead_id" : "id";
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase.from(table).select("*").order(orderCol).range(from, from + page - 1);
    if (error || !data || data.length === 0) break;
    rows.push(...(data as Record<string, unknown>[]));
    if (data.length < page) break;
  }
  return rows;
}

export async function GET(req: NextRequest) {
  const profile = await getProfile();
  if (!profile) return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });
  if (profile.role !== "admin") {
    return NextResponse.json({ error: "Backup é restrito a administradores." }, { status: 403 });
  }

  const formato = req.nextUrl.searchParams.get("formato") ?? "json";
  const conjunto = req.nextUrl.searchParams.get("conjunto") ?? "";
  const stamp = todayISO();

  if (formato === "csv") {
    const dataset = BACKUP_DATASETS.find((d) => d.table === conjunto);
    if (!dataset) return NextResponse.json({ error: "Conjunto desconhecido." }, { status: 400 });
    const rows = await fetchAll(dataset.table);
    return new NextResponse(toCsv(rows), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="garcia-digital-${dataset.table}-${stamp}.csv"`,
        "cache-control": "no-store",
      },
    });
  }

  const tables: Record<string, Record<string, unknown>[]> = {};
  for (const dataset of BACKUP_DATASETS) {
    tables[dataset.table] = await fetchAll(dataset.table);
  }
  const payload = {
    sistema: "Garcia Digital CRM",
    exportado_em: new Date().toISOString(),
    exportado_por: profile.full_name,
    observacao:
      "Backup dos registros. Arquivos anexados (documentos/fotos) ficam no Storage do Supabase; aqui estão os registros deles.",
    tabelas: tables,
  };
  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="garcia-digital-backup-${stamp}.json"`,
      "cache-control": "no-store",
    },
  });
}
