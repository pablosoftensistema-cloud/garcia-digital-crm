"use client";

import { useActionState } from "react";
import { Lock, Star } from "lucide-react";
import { saveRating } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/card";
import type { ClientRating } from "@/types/database";

export function RatingCard({ clientId, rating }: { clientId: string; rating: ClientRating | null }) {
  const [state, action, pending] = useActionState(saveRating.bind(null, clientId), undefined);

  return (
    <Card className="border-accent/40 p-6">
      <div className="mb-1 flex items-center gap-2">
        <Lock size={15} className="text-accent" />
        <h2 className="font-semibold">Avaliação interna</h2>
      </div>
      <p className="mb-5 text-sm text-ink-soft">Visível somente para administradores.</p>

      {rating && (
        <div className="mb-5 flex items-center gap-4">
          <span className="text-3xl font-semibold">{rating.score}<span className="text-base text-ink-mute">/100</span></span>
          <span className="flex" aria-label={`${rating.stars} de 5 estrelas`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star key={n} size={18} className={n <= rating.stars ? "fill-accent text-accent" : "text-line"} />
            ))}
          </span>
        </div>
      )}

      <form action={action} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Pontuação (0 a 100)">
            <Input name="score" type="number" min={0} max={100} required defaultValue={rating?.score} />
          </Field>
          <Field label="Relacionamento">
            <Select name="stars" defaultValue={rating?.stars ?? 3}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} {n === 1 ? "estrela" : "estrelas"}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Anotações internas">
          <Textarea name="notes" defaultValue={rating?.notes ?? ""} />
        </Field>
        {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar avaliação"}</Button>
      </form>
    </Card>
  );
}
