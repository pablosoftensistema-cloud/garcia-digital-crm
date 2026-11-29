"use client";

import { useActionState } from "react";
import { signIn } from "@/lib/auth-actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export default function LoginPage() {
  const [state, action, pending] = useActionState(signIn, undefined);
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold">Garcia Digital</h1>
        <p className="mb-8 mt-1 text-sm text-ink-soft">Entre para acessar o CRM.</p>
        <form action={action} className="space-y-4">
          <Field label="E-mail">
            <Input name="email" type="email" required autoComplete="email" />
          </Field>
          <Field label="Senha">
            <Input name="password" type="password" required autoComplete="current-password" />
          </Field>
          {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Entrando..." : "Entrar"}
          </Button>
        </form>
      </div>
    </main>
  );
}
