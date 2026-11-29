"use client";

import { MessageCircle } from "lucide-react";
import { logMessage } from "@/modules/messages/actions";
import { waNumber } from "@/lib/contacts";
import { Button } from "@/components/ui/button";

export function SendPresentation({
  leadId, phone, message, local,
}: { leadId: string; phone: string | null; message: string; local: boolean }) {
  const num = waNumber(phone);
  if (!num) return <p className="text-sm text-warn">Cadastre o telefone do lead para enviar.</p>;
  return (
    <div className="space-y-2">
      <Button
        onClick={() => {
          window.open(`https://wa.me/${num}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
          void logMessage("lead", leadId, "Apresentação dos serviços enviada.");
        }}
      >
        <MessageCircle size={15} /> Enviar apresentação
      </Button>
      {local && <p className="text-xs text-warn">O link só abre para o cliente depois que o CRM estiver publicado na Vercel.</p>}
    </div>
  );
}
