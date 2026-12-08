import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: doc } = await supabase.from("documents").select("name, storage_path").eq("id", id).single();
  if (!doc) return new NextResponse("Documento não encontrado.", { status: 404 });

  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(doc.storage_path, 60, { download: doc.name });
  if (error || !data) return new NextResponse("Não foi possível gerar o link.", { status: 500 });

  return NextResponse.redirect(data.signedUrl);
}
