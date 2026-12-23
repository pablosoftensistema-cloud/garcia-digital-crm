"use client";

import { useActionState, useState } from "react";
import { deleteExpense, saveExpense } from "./actions";
import { EXPENSE_CATEGORIES } from "./constants";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";

export type ExpenseFormData = {
  id: string;
  description: string;
  supplier: string | null;
  category: string;
  amount: number;
  due_date: string;
  recurring: boolean;
  notes: string | null;
};

const moneyInput = (n: number) => n.toFixed(2).replace(".", ",");

/** Cadastro/edição de conta a pagar. Sem `expense`, cria uma nova. */
export function ExpenseForm({ expense }: { expense?: ExpenseFormData }) {
  const [state, action, pending] = useActionState(saveExpense, undefined);
  return (
    <form action={action} className="grid gap-4 md:grid-cols-2">
      {expense && <input type="hidden" name="id" value={expense.id} />}
      <Field label="Descrição" className="md:col-span-2">
        <Input
          name="description" required
          placeholder="Ex.: Internet do escritório"
          defaultValue={expense?.description ?? ""}
        />
      </Field>
      <Field label="Fornecedor">
        <Input name="supplier" placeholder="Ex.: Vivo" defaultValue={expense?.supplier ?? ""} />
      </Field>
      <Field label="Categoria">
        <Select name="category" defaultValue={expense?.category ?? "outros"}>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Valor (R$)" hint="Exemplo: 149,90">
        <Input
          name="amount" inputMode="decimal" required
          defaultValue={expense ? moneyInput(Number(expense.amount)) : ""}
        />
      </Field>
      <Field label="Vencimento">
        <Input name="due_date" type="date" required defaultValue={expense?.due_date ?? ""} />
      </Field>
      <Field label="Observações" className="md:col-span-2">
        <Input name="notes" placeholder="Opcional" defaultValue={expense?.notes ?? ""} />
      </Field>
      <label className="flex items-center gap-2 text-sm md:col-span-2">
        <input
          type="checkbox" name="recurring"
          defaultChecked={expense?.recurring ?? false}
          className="h-4 w-4 accent-[var(--color-accent,#2563eb)]"
        />
        Recorrente mensal — ao marcar como paga, a conta do mês seguinte é gerada automaticamente
      </label>
      {state?.error && <p role="alert" className="text-sm text-danger md:col-span-2">{state.error}</p>}
      {state?.ok && <p className="text-sm text-accent-dark md:col-span-2">{state.ok}</p>}
      <div className="md:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando..." : expense ? "Salvar alterações" : "Cadastrar despesa"}
        </Button>
      </div>
    </form>
  );
}

/**
 * Exclusão em dois passos inline (sem window.confirm, que trava no celular
 * e na automação): Excluir → Confirmar exclusão / Cancelar.
 */
export function DeleteExpenseButton({ id }: { id: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button
        type="button"
        className="text-ink-soft hover:underline"
        onClick={() => setConfirming(true)}
      >
        Excluir
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-2">
      <form action={deleteExpense.bind(null, id)}>
        <button type="submit" className="font-medium text-danger hover:underline">
          Confirmar exclusão
        </button>
      </form>
      <button
        type="button"
        className="text-ink-soft hover:underline"
        onClick={() => setConfirming(false)}
      >
        Cancelar
      </button>
    </span>
  );
}
