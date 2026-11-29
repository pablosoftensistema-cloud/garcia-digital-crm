"use client";

import { Trash2 } from "lucide-react";
import { deleteLead } from "./actions";
import { Button } from "@/components/ui/button";

export function DeleteLeadButton({ leadId }: { leadId: string }) {
  return (
    <form
      action={deleteLead.bind(null, leadId)}
      onSubmit={(e) => {
        if (!window.confirm("Excluir este lead e todo o histórico dele? Essa ação não pode ser desfeita.")) {
          e.preventDefault();
        }
      }}
    >
      <Button type="submit" variant="outline" className="text-danger"><Trash2 size={15} /> Excluir</Button>
    </form>
  );
}
