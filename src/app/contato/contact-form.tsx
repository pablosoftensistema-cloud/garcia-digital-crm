"use client";

import { useActionState } from "react";
import { MessageCircle } from "lucide-react";
import { submitContact } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";

export function ContactForm({ origin, channel }: { origin: string; channel?: string | null }) {
  const [state, action, pending] = useActionState(submitContact, undefined);
  if (state?.ok) {
    return (
      <div role="status" className="space-y-4">
        <p className="rounded-md bg-accent-tint p-4 text-sm text-accent-dark">{state.ok}</p>
        {state.wa && (
          <>
            <p className="text-sm text-ink-soft">Quer ser atendido mais rápido? Chame a gente agora no WhatsApp:</p>
            <a
              href={state.wa}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[#25D366] text-sm font-semibold text-white active:opacity-90"
            >
              <MessageCircle size={18} /> Falar no WhatsApp
            </a>
          </>
        )}
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="origin" value={origin} />
      <input type="hidden" name="channel" value={channel ?? ""} />
      {/* Campo-armadilha contra robôs: pessoas não o veem nem preenchem */}
      <input name="contact_ref" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <Field label="Seu nome"><Input name="name" required autoComplete="name" /></Field>
      <Field label="WhatsApp (com DDD)"><Input name="phone" required inputMode="tel" autoComplete="tel" placeholder="(17) 99999-9999" /></Field>
      <Field label="E-mail (opcional)"><Input name="email" type="email" autoComplete="email" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome da empresa"><Input name="company" autoComplete="organization" /></Field>
        <Field label="Ramo de atuação"><Input name="segment" placeholder="Ex.: clínica, loja, restaurante" /></Field>
      </div>
      <Field label="Como podemos ajudar?"><Textarea name="message" placeholder="Conte rapidamente o que você precisa." /></Field>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending} className="w-full">{pending ? "Enviando..." : "Quero um orçamento"}</Button>
      <p className="text-center text-xs text-ink-mute">Usamos seus dados apenas para retornar o seu contato.</p>
    </form>
  );
}
