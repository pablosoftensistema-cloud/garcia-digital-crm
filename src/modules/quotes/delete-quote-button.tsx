"use client";

import { Trash2 } from "lucide-react";
import { deleteQuote } from "./actions";
import { Button } from "@/components/ui/button";

export function DeleteQuoteButton({ id }: { id: string }) {
  return (
    <form
      action={deleteQuote.bind(null, id)}
      onSubmit={(e) => { if (!window.confirm("Excluir este orçamento?")) e.preventDefault(); }}
    >
      <Button type="submit" variant="outline" className="text-danger"><Trash2 size={15} /> Excluir</Button>
    </form>
  );
}
