"use client";
import { useState } from "react";

const LABELS = ["", "Ruim 😞", "Regular 😐", "Bom 🙂", "Muito bom 😊", "Excelente 🤩"];

export function SatisfactionForm({ token }: { token: string }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState(""); const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(""); const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (loading || done) return;
    if (rating < 1) { setError("Escolha uma nota de 1 a 5 estrelas."); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/agendamento/publico", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "satisfaction", token, rating, comment, name }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "erro");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error && err.message !== "erro" ? err.message : "Não foi possível enviar agora.");
    } finally { setLoading(false); }
  }

  if (done) return (
    <div className="rounded-xl border border-line bg-white p-6 text-center">
      <p className="text-lg font-semibold">Obrigado pela avaliação! 💛</p>
      <p className="mt-2 text-sm text-ink-soft">Sua opinião ajuda a melhorar o atendimento.</p>
    </div>);

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border border-line bg-white p-5">
      <div className="text-center">
        <p className="mb-2 font-semibold">Que nota você dá?</p>
        <div className="flex justify-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" aria-label={`${n} de 5`} onClick={() => setRating(n)}
              className={`text-4xl leading-none ${n <= rating ? "text-amber-400" : "text-line"}`}>★</button>))}
        </div>
        {rating > 0 && <p className="mt-2 text-sm text-ink-soft">{LABELS[rating]}</p>}
      </div>
      <div><label className="text-xs text-ink-mute">Comentário (opcional)</label>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={4} maxLength={600}
          placeholder="Conta pra gente como foi…" className="w-full rounded-md border border-line px-3 py-2 text-sm" /></div>
      <div><label className="text-xs text-ink-mute">Seu nome (opcional)</label>
        <input value={name} onChange={(e) => setName(e.target.value)}
          className="h-11 w-full rounded-md border border-line px-3 text-sm" /></div>
      {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button disabled={loading} className="h-12 w-full rounded-xl bg-black text-sm font-semibold text-white disabled:opacity-60">
        {loading ? "Enviando…" : "Enviar avaliação"}</button>
    </form>);
}
