"use client";

import { useActionState, useEffect, useRef } from "react";
import { uploadDocument } from "./actions";
import { DOC_CATEGORIES } from "./constants";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

export function UploadForm({ clients, projects = [], defaultClient }: {
  clients: { id: string; name: string }[];
  projects?: { id: string; title: string; client_id: string }[];
  defaultClient?: string;
}) {
  const [state, action, pending] = useActionState(uploadDocument, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);

  return (
    <Card className="mb-6 p-6">
      <h2 className="mb-4 font-semibold">Enviar documento</h2>
      <form ref={ref} action={action} className="grid gap-4 md:grid-cols-2">
        <Field label="Cliente">
          <Select name="client_id" required defaultValue={defaultClient ?? ""}>
            <option value="" disabled>Escolha o cliente</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Categoria">
          <Select name="category" defaultValue="">
            <option value="">Sem categoria</option>
            {DOC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Projeto do portal (opcional)" hint="Liga o arquivo ao projeto do cliente no portal.">
          <Select name="project_id" defaultValue="">
            <option value="">Sem projeto</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.title} — {clients.find((c) => c.id === p.client_id)?.name ?? "cliente"}</option>
            ))}
          </Select>
        </Field>
        <Field label="Nome do documento" hint="Opcional. Se vazio, usa o nome do arquivo.">
          <Input name="name" />
        </Field>
        <Field label="Arquivo (até 10 MB)">
          <input name="file" type="file" required className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-paper file:px-3 file:py-2 file:text-sm" />
        </Field>
        <label className="flex items-center gap-2 text-sm md:col-span-2">
          <input type="checkbox" name="visible_to_client" className="size-4 accent-accent" />
          Disponibilizar para o cliente no portal
        </label>
        <div className="md:col-span-2">
          {state?.error && <p role="alert" className="mb-2 text-sm text-danger">{state.error}</p>}
          {state?.ok && <p role="status" className="mb-2 text-sm text-accent-dark">{state.ok}</p>}
          <Button type="submit" disabled={pending}>{pending ? "Enviando..." : "Enviar documento"}</Button>
        </div>
      </form>
    </Card>
  );
}
