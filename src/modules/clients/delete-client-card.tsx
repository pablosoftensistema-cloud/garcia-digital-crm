"use client";

import { useActionState, useState } from "react";
import { Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { deleteClient, type FormState } from "./actions";

/**
 * Excluir cliente (só administrador; a action revalida no servidor).
 * Confirmação em dois passos inline, sem window.confirm (diálogo nativo
 * trava no celular e na automação). Cliente com registros vinculados é
 * bloqueado pela action, que devolve a lista do que impede.
 */
export function DeleteClientCard({ clientId, clientName }: { clientId: string; clientName: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(
    deleteClient.bind(null, clientId),
    undefined,
  );

  return (
    <Card className="p-6">
      <h2 className="mb-1 font-semibold">Excluir cliente</h2>
      <p className="mb-3 text-sm text-ink-soft">
        Apaga o cadastro de <strong>{clientName}</strong> para sempre. Só funciona se ele não tiver
        nenhum registro vinculado (contratos, cobranças, orçamentos, chamados etc.); com histórico,
        o caminho é inativar em Editar.
      </p>
      {state?.error && (
        <p className="mb-3 rounded-md border border-line bg-paper p-3 text-sm text-danger">
          {state.error}
        </p>
      )}
      {!confirming ? (
        <Button type="button" variant="danger" onClick={() => setConfirming(true)}>
          <Trash2 size={15} /> Excluir
        </Button>
      ) : (
        <div className="space-y-3">
          <p className="text-sm font-medium">
            Tem certeza? Excluir {clientName} é irreversível e não dá para desfazer.
          </p>
          <div className="flex flex-wrap gap-2">
            <form action={action}>
              <Button type="submit" variant="danger" disabled={pending}>
                {pending ? "Excluindo..." : "Confirmar exclusão"}
              </Button>
            </form>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)} disabled={pending}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
