"use client";

import { useActionState } from "react";
import { changePassword, updateProfile } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

export function ProfileForm({
  profile, email, roleLabel,
}: { profile: { full_name: string; job_title: string | null; phone: string | null }; email: string; roleLabel: string }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  return (
    <Card className="p-6">
      <h2 className="mb-4 font-semibold">Informações pessoais</h2>
      <form action={action} className="grid gap-4 md:grid-cols-2">
        <Field label="Nome"><Input name="full_name" required defaultValue={profile.full_name} /></Field>
        <Field label="Cargo" hint="Aparece como “[cargo] da Garcia Digital”.">
          <Input name="job_title" defaultValue={profile.job_title ?? ""} placeholder="Ex.: Administrador" />
        </Field>
        <Field label="Telefone"><Input name="phone" defaultValue={profile.phone ?? ""} /></Field>
        <Field label="E-mail de acesso" hint="Usado para entrar no sistema."><Input value={email} disabled readOnly /></Field>
        <Field label="Perfil de acesso"><Input value={roleLabel} disabled readOnly /></Field>
        <div className="md:col-span-2">
          {state?.error && <p role="alert" className="mb-2 text-sm text-danger">{state.error}</p>}
          {state?.ok && <p role="status" className="mb-2 text-sm text-accent-dark">{state.ok}</p>}
          <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar informações"}</Button>
        </div>
      </form>
    </Card>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <Card className="p-6">
      <h2 className="mb-4 font-semibold">Alterar senha</h2>
      <form action={action} className="grid gap-4 md:grid-cols-2">
        <Field label="Nova senha" hint="Mínimo de 8 caracteres.">
          <Input name="password" type="password" minLength={8} required autoComplete="new-password" />
        </Field>
        <Field label="Confirmar nova senha">
          <Input name="confirm" type="password" minLength={8} required autoComplete="new-password" />
        </Field>
        <div className="md:col-span-2">
          {state?.error && <p role="alert" className="mb-2 text-sm text-danger">{state.error}</p>}
          {state?.ok && <p role="status" className="mb-2 text-sm text-accent-dark">{state.ok}</p>}
          <Button type="submit" variant="outline" disabled={pending}>{pending ? "Alterando..." : "Alterar senha"}</Button>
        </div>
      </form>
    </Card>
  );
}
