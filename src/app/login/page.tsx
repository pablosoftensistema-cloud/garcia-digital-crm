"use client";

import { useActionState } from "react";
import { signIn } from "@/lib/auth-actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export default function LoginPage() {
  const [state, action, pending] = useActionState(signIn, undefined);
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col items-center justify-center bg-black px-12 lg:flex">
        <img src="/logo-dark.png" alt="Garcia Digital" className="w-72" />
        <p className="mt-6 text-center text-sm text-white/60">Gestão, relacionamento e tecnologia em um só lugar.</p>
      </section>
      <section className="grid place-items-center px-4 py-10">
        <div className="w-full max-w-sm">
          <img src="/logo-dark.png" alt="Garcia Digital" className="mx-auto mb-8 w-32 rounded-lg lg:hidden" />
          <h1 className="text-2xl font-semibold">Entrar</h1>
          <p className="mb-8 mt-1 text-sm text-ink-soft">Acesse o sistema da Garcia Digital.</p>
          <form action={action} className="space-y-4">
            <Field label="E-mail ou CPF/CNPJ" hint="Clientes entram com CPF ou CNPJ."><Input name="email" type="text" required autoComplete="username" /></Field>
            <Field label="Senha"><Input name="password" type="password" required autoComplete="current-password" /></Field>
            {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
            <Button type="submit" disabled={pending} className="w-full">{pending ? "Entrando..." : "Entrar"}</Button>
          </form>
        </div>
      </section>
    </main>
  );
}
