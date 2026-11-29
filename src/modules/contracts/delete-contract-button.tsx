"use client";

import { Trash2 } from "lucide-react";
import { deleteContract } from "./actions";
import { Button } from "@/components/ui/button";

export function DeleteContractButton({ id }: { id: string }) {
  return (
    <form
      action={deleteContract.bind(null, id)}
      onSubmit={(e) => {
        if (!window.confirm("Excluir este contrato? As cobranças já geradas continuam no financeiro.")) e.preventDefault();
      }}
    >
      <Button type="submit" variant="outline" className="text-danger"><Trash2 size={15} /> Excluir</Button>
    </form>
  );
}
