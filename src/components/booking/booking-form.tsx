"use client";
import { useMemo, useState } from "react";
import { formatBRL } from "@/lib/utils";
type Service = { name: string; price: number | null; duration: number };
export function BookingForm({ slug, business, services, busy }: { slug: string; business: string; services: Service[]; busy: string[] }) {
  const [service, setService] = useState(services[0]?.name ?? "Atendimento");
  const [day, setDay] = useState(""); const [time, setTime] = useState("");
  const [name, setName] = useState(""); const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false); const [hp, setHp] = useState("");
  const [loading, setLoading] = useState(false); const [error, setError] = useState("");
  const [done, setDone] = useState<{ wa: string | null } | null>(null);
  const days = useMemo(() => {
    const out: { value: string; label: string }[] = [];
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
    for (let i = 0; out.length < 14 && i < 21; i++) {
      const d = new Date(now); d.setDate(now.getDate() + i);
      if (d.getDay() === 0) continue;
      const value = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
      out.push({ value, label: d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }) });
    } return out;
  }, []);
  const busySet = useMemo(() => new Set(busy.map((b) => new Date(b).getTime())), [busy]);
  const times = useMemo(() => {
    if (!day) return [];
    return Array.from({ length: 10 }, (_, i) => 8 + i).map((h) => {
      const label = `${String(h).padStart(2,"0")}:00`;
      const iso = `${day}T${label}:00-03:00`;
      return { label, iso, taken: busySet.has(new Date(iso).getTime()) || new Date(iso) <= new Date() };
    });
  }, [day, busySet]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (loading) return;
    if (!day || !time) { setError("Escolha o dia e o horário."); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/agendamento", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, name, phone, service, starts_at: `${day}T${time}:00-03:00`, consent, contact_ref: hp }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "erro");
      setDone({ wa: data.wa ?? null });
    } catch (err) { setError(err instanceof Error && err.message !== "erro" ? err.message : "Não foi possível agendar agora."); }
    finally { setLoading(false); }
  }
  if (done) return (
    <div className="rounded-xl border border-line bg-white p-6 text-center">
      <p className="text-lg font-semibold">Agendamento recebido! 🎉</p>
      <p className="mt-2 text-sm text-ink-soft">{service} · {day.split("-").reverse().join("/")} às {time}, com {business}.</p>
      {done.wa && <a href={done.wa} className="mt-5 inline-flex h-11 items-center rounded-md bg-[#25D366] px-6 text-sm font-semibold text-white">Confirmar no WhatsApp</a>}
    </div>);
  const chip = (active: boolean) => `rounded-full border px-4 py-2 text-sm font-medium ${active ? "bg-black text-white" : "bg-white hover:bg-paper"}`;
  return (
    <form onSubmit={submit} className="space-y-6 rounded-xl border border-line bg-white p-5">
      <div><p className="mb-2 font-semibold">1. Serviço</p><div className="flex flex-wrap gap-2">
        {services.map((s) => <button type="button" key={s.name} onClick={() => setService(s.name)} className={chip(service===s.name)}>
          {s.name}{s.price ? ` · ${formatBRL(s.price)}` : ""} · {s.duration} min</button>)}
      </div></div>
      <div><p className="mb-2 font-semibold">2. Dia</p><div className="flex flex-wrap gap-2">
        {days.map((d) => <button type="button" key={d.value} onClick={() => { setDay(d.value); setTime(""); }} className={chip(day===d.value)}>{d.label}</button>)}
      </div></div>
      {day && <div><p className="mb-2 font-semibold">3. Horário livre</p><div className="flex flex-wrap gap-2">
        {times.map((t) => <button type="button" key={t.label} disabled={t.taken} onClick={() => setTime(t.label)}
          className={chip(time===t.label) + (t.taken ? " line-through opacity-40" : "")}>{t.label}</button>)}
      </div></div>}
      <div className="space-y-3">
        <p className="font-semibold">4. Seus dados</p>
        <input value={name} onChange={(e)=>setName(e.target.value)} placeholder="Seu nome" required className="h-11 w-full rounded-md border border-line px-3 text-sm" />
        <input value={phone} onChange={(e)=>setPhone(e.target.value)} placeholder="WhatsApp com DDD" required inputMode="tel" className="h-11 w-full rounded-md border border-line px-3 text-sm" />
        <input value={hp} onChange={(e)=>setHp(e.target.value)} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <label className="flex gap-2 text-sm text-ink-soft"><input type="checkbox" checked={consent} onChange={(e)=>setConsent(e.target.checked)} required />
          Autorizo {business} a entrar em contato sobre este agendamento.</label>
      </div>
      {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button disabled={loading} className="h-12 w-full rounded-xl bg-black text-sm font-semibold text-white disabled:opacity-60">
        {loading ? "Agendando…" : "Confirmar agendamento"}</button>
    </form>);
}
