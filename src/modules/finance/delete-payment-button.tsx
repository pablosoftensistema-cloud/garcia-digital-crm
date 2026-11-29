"use client";

import { deletePayment } from "./actions";

export function DeletePaymentButton({ id }: { id: string }) {
  return (
    <form
      action={deletePayment.bind(null, id)}
      onSubmit={(e) => { if (!window.confirm("Excluir esta cobrança?")) e.preventDefault(); }}
    >
      <button className="text-xs text-danger hover:underline">Excluir</button>
    </form>
  );
}
