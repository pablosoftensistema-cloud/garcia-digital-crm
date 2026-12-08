import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print-button";
import { QuoteDocument, type QuoteDoc } from "@/modules/quotes/quote-document";
import { waNumber } from "@/lib/contacts";

export const metadata = { title: "Orçamento · Garcia Digital", robots: { index: false, follow: false } };

export default async function PublicQuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_quote", { p_token: token });
  if (!data) notFound();
  const q = data as QuoteDoc;
  const wa = waNumber(q.company?.phone);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-ink-soft">Orçamento {q.number} da Garcia Digital</p>
        <div className="flex gap-2">
          {wa && (
            <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`Olá! Vi o orçamento ${q.number} e gostaria de conversar.`)}`}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-white px-4 text-sm font-medium hover:bg-paper">
              <MessageCircle size={15} /> Falar no WhatsApp
            </a>
          )}
          <PrintButton label="Baixar PDF" />
        </div>
      </div>
      <QuoteDocument q={q} />
      <p className="mt-4 text-center text-xs text-ink-mute print:hidden">Para salvar em PDF, clique em Baixar PDF e escolha “Salvar como PDF” no destino da impressão.</p>
    </main>
  );
}
