"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { DEPARTMENTS, DEPARTMENT_DEFAULTS, MODULES, type Department } from "@/lib/modules";
import {
  createEmployee, updateEmployee, resetEmployeePassword, setEmployeeActive, type UserState,
} from "./actions";

export type EmployeeRow = {
  id: string;
  full_name: string;
  email: string | null;
  role: string;
  department: string | null;
  job_title: string | null;
  allowed_modules: string[] | null;
  active: boolean;
};

function Feedback({ state }: { state: UserState }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="text-sm text-danger">{state.error}</p>;
  if (state.ok) return <p role="status" className="text-sm text-accent-dark">{state.ok}</p>;
  return null;
}

function ModuleChecks({ selected, onChange }: { selected: string[]; onChange: (m: string[]) => void }) {
  const toggle = (key: string, on: boolean) =>
    onChange(on ? [...selected, key] : selected.filter((k) => k !== key));
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-ink">Módulos liberados</legend>
      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((m) => (
          <label key={m.key} className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm">
            <input
              type="checkbox"
              name="modules"
              value={m.key}
              checked={m.key === "dashboard" || selected.includes(m.key)}
              disabled={m.key === "dashboard"}
              onChange={(e) => toggle(m.key, e.target.checked)}
              className="size-4 accent-[var(--color-accent,#0e7490)]"
            />
            {m.label}
            {m.key === "dashboard" && <span className="text-xs text-ink-mute">(sempre)</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function CreateEmployeeForm() {
  const [state, action, pending] = useActionState(createEmployee, undefined);
  const [department, setDepartment] = useState<Department>("Vendedor");
  const [modules, setModules] = useState<string[]>(DEPARTMENT_DEFAULTS.Vendedor);

  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nome do funcionário"><Input name="full_name" required placeholder="Ex.: Maria Silva" /></Field>
        <Field label="E-mail (será o login)"><Input name="email" type="email" required placeholder="maria@email.com" /></Field>
        <Field label="Senha temporária" hint="Mínimo 8 caracteres. O funcionário pode trocar depois em Meu perfil.">
          <Input name="password" type="text" required minLength={8} placeholder="Senha que você vai passar para ele" />
        </Field>
        <Field label="Função">
          <Select
            name="department"
            value={department}
            onChange={(e) => {
              const d = e.target.value as Department;
              setDepartment(d);
              setModules(DEPARTMENT_DEFAULTS[d]);
            }}
          >
            {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
        </Field>
      </div>
      <ModuleChecks selected={modules} onChange={setModules} />
      <Feedback state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Criando..." : "Criar usuário"}</Button>
    </form>
  );
}

export function EditEmployeeForm({ employee, isSelf }: { employee: EmployeeRow; isSelf: boolean }) {
  const [state, action, pending] = useActionState(updateEmployee.bind(null, employee.id), undefined);
  const initialDept = (DEPARTMENTS as readonly string[]).includes(employee.department ?? "")
    ? (employee.department as Department)
    : employee.role === "admin" ? "Administrador" : "Vendedor";
  const [department, setDepartment] = useState<Department>(initialDept);
  const [modules, setModules] = useState<string[]>(
    employee.allowed_modules ?? MODULES.map((m) => m.key),
  );

  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nome"><Input name="full_name" required defaultValue={employee.full_name} /></Field>
        <Field label="Função">
          <Select
            name="department"
            value={department}
            onChange={(e) => {
              const d = e.target.value as Department;
              setDepartment(d);
              setModules(DEPARTMENT_DEFAULTS[d]);
            }}
          >
            {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
        </Field>
      </div>
      <ModuleChecks selected={modules} onChange={setModules} />
      <Feedback state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar alterações"}</Button>
      {isSelf && <span className="ml-3 text-xs text-ink-mute">Este é você — não dá para se desativar nem tirar seu administrador.</span>}
    </form>
  );
}

export function ResetPasswordForm({ employeeId }: { employeeId: string }) {
  const [state, action, pending] = useActionState(resetEmployeePassword.bind(null, employeeId), undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <Field label="Nova senha" className="min-w-56 flex-1">
        <Input name="password" type="text" required minLength={8} placeholder="Mínimo 8 caracteres" />
      </Field>
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "Redefinindo..." : "Redefinir senha"}</Button>
      <div className="w-full"><Feedback state={state} /></div>
    </form>
  );
}

export function ToggleActiveButton({ employee, isSelf }: { employee: EmployeeRow; isSelf: boolean }) {
  const [state, action, pending] = useActionState(
    setEmployeeActive.bind(null, employee.id, !employee.active),
    undefined,
  );
  if (isSelf) return null;
  return (
    <form action={action} className="space-y-2">
      <Button type="submit" variant={employee.active ? "danger" : "primary"} disabled={pending}>
        {pending ? "Aguarde..." : employee.active ? "Desativar usuário" : "Reativar usuário"}
      </Button>
      <Feedback state={state} />
    </form>
  );
}
