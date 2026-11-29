"use client";

import { deleteProduct } from "./actions";

export function DeleteProductButton({ id }: { id: string }) {
  return (
    <form
      action={deleteProduct.bind(null, id)}
      onSubmit={(e) => { if (!window.confirm("Excluir este produto? Orçamentos antigos não são afetados.")) e.preventDefault(); }}
    >
      <button className="text-xs text-danger hover:underline">Excluir</button>
    </form>
  );
}
