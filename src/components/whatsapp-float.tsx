import { MessageCircle } from "lucide-react";
export function WhatsAppFloat({ link }: { link: string | null }) {
  if (!link) return null;
  return (
    <a href={link} target="_blank" rel="noreferrer" aria-label="Chamar no WhatsApp"
      className="fixed bottom-6 left-4 z-40 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-lg hover:brightness-95 print:hidden">
      <MessageCircle size={18} /> WhatsApp
    </a>
  );
}
