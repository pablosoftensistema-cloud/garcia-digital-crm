"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ManageBooking({ token, status }: { token: string; status: string }) {
  const router = useRouter();
  const [newWhen, setNewWhen] = useState("");
  const [loading, setLoading] = useState<"" | "reschedule" | "cancel">("");
  const [error, setError] = useState(""); const [message, setMessage] = useState("");
  const cancelled = status === "cancelled";

  async function manage(manage_action: "cancel" | "reschedule") {
    if (loading) return;
    if (manage_action === "reschedule" && !newWhen) { setError("Escolha o novo dia e horário."); return; }
    if (manage_action === "cancel" && !window.confirm("Cancelar este agendamento?")) return;
    setLoading(manage_action); setError(""); setMessage("");
    try {
      const res = await fetch("/api/agendamento/publico", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "manage", token, manage_action,
          new_starts_at: manage_action === "reschedule" ? `${newWhen}:00-03:00` : null }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "erro");
      setMessage(manage_action === "cancel"
        ? "Agendamento cancelado. Se mudar de ideia, é só agendar de novo. 🙂"
        : "Agendamento remarcado! O novo horário já está reservado para você. 🎉");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error && err.message !== "erro" ? err.message : "Não foi possível agora. Tente de novo.");
    } finally { setLoading(""); }
  }

  return (
    <div className="space-y-4">
      {!cancelled && (
        <>
          <div className="space-y-3 rounded-xl border border-line bg-white p-5">
            <p className="font-semibold">Remarcar</p>
            <label className="block text-xs text-ink-mute">Novo dia e horário
              <input type="datetime-local" value={newWhen} onChange={(e) => setNewWhen(e.target.value)}
                className="mt-1 h-11 w-full rounded-md border border-line px-3 text-sm" /></label>
            <button type="button" onClick={() => manage("reschedule")} disabled={!!loading}
              className="h-11 w-full rounded-xl bg-black text-sm font-semibold text-white disabled:opacity-60">
              {loading === "reschedule" ? "Remarcando…" : "Remarcar para este horário"}</button>
          </div>
          <button type="button" onClick={() => manage("cancel")} disabled={!!loading}
            className="h-11 w-full rounded-xl border border-red-200 bg-white text-sm font-semibold text-red-700 disabled:opacity-60">
            {loading === "cancel" ? "Cancelando…" : "Cancelar agendamento"}</button>
        </>)}
      {message && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>}
      {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <a href={`/avaliar/${token}`}
        className="flex h-11 items-center justify-center rounded-xl border border-line bg-white text-sm font-semibold">
        ⭐ Avaliar o atendimento</a>
    </div>);
}
