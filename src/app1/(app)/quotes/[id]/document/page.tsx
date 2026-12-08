import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print-button";
import { QuoteDocument, type QuoteDoc } from "@/modules/quotes/quote-document";

export default async function QuoteDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const supabase = await createClient();
  const { data: q } = await supabase.from("quotes").select("share_token").eq("id", id).single();
  if (!q) notFound();
  const { data } = await supabase.rpc("public_quote", { p_token: q.share_token });
  if (!data) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link href={`/quotes/${id}`} className="text-sm text-ink-soft hover:underline">← Voltar ao orçamento</Link>
        <PrintButton />
      </div>
      <QuoteDocument q={data as QuoteDoc} />
    </div>
  );
}
