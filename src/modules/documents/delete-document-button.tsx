"use client";

import { deleteDocument } from "./actions";

export function DeleteDocumentButton({ id }: { id: string }) {
  return (
    <form
      action={deleteDocument.bind(null, id)}
      onSubmit={(e) => { if (!window.confirm("Excluir este documento definitivamente?")) e.preventDefault(); }}
    >
      <button className="text-xs text-danger hover:underline">Excluir</button>
    </form>
  );
}
