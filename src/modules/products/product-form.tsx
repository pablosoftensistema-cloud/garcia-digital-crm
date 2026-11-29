"use client";

import { useActionState } from "react";
import Link from "next/link";
import { saveProduct } from "./actions";
import { Button, linkButtonClass } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

type Product = { id: string; name: string; description: string | null; sku: string | null; price: number; recurring: boolean; active: boolean };

export function ProductForm({ product }: { product?: Product }) {
  const [state, action, pending] = useActionState(saveProduct.bind(null, product?.id ?? null), undefined);
  return (
    <form action={action} className="space-y-6">
      <Card className="grid gap-4 p-6 md:grid-cols-2">
        <Field label="Nome do produto ou serviço" className="md:col-span-2"><Input name="name" required defaultValue={product?.name} /></Field>
        <Field label="Valor (R$)" hint="Exemplo: 2500,00">
          <Input name="price" inputMode="decimal" defaultValue={product ? String(product.price).replace(".", ",") : ""} />
        </Field>
        <Field label="Código (opcional)"><Input name="sku" defaultValue={product?.sku ?? ""} /></Field>
        <Field label="Descrição" className="md:col-span-2"><Textarea name="description" defaultValue={product?.description ?? ""} /></Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="recurring" defaultChecked={product?.recurring ?? false} className="size-4 accent-accent" />
          Cobrado todo mês (recorrente)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="size-4 accent-accent" />
          Ativo (aparece nos orçamentos)
        </label>
      </Card>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar produto"}</Button>
        <Link href="/products" className={linkButtonClass("outline")}>Cancelar</Link>
      </div>
    </form>
  );
}
