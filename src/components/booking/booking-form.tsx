"use client";
import { useMemo, useState } from "react";
import { formatBRL } from "@/lib/utils";

type Service = { name: string; price: number | null; duration: number };
type Busy = { starts_at: string; duration: number; professional: string | null };
type Config = {
  openHour: number; closeHour: number;
  lunchStart: number | null; lunchEnd: number | null;
  professionals: string[]; clubPlans: string[];
};

export function BookingForm({ slug, business, services, busy, config }: {
  slug: string; business: string; services: Service[]; busy: Busy[]; config: Config;
}) {
  const [service, setService] = useState(services[0]?.name ?? "Atendimento");
  const [professional, setProfessional] = useState(config.professionals[0] ?? "");
  const [day, setDay] = useState(""); const [time, setTime] = useState("");
  const [name, setName] = useState(""); const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [recurrence, setRecurrence] = useState<"" | "semanal" | "mensal">("");
  const [consent, setConsent] = useState(false); const [hp, setHp] = useState("");
  const [loading, setLoading] = useState(false); const [error, setError] = useState("");
  const [done, setDone] = useState<{ wa: string | null; token: string | null; count: number } | null>(null);
  const [waitlistLoading, setWaitlistLoading] = useState(false);
  const [waitlistDone, setWaitlistDone] = useState(false);
  const [clubPlan, setClubPlan] = useState("");
  const [clubName, setClubName] = useState(""); const [clubPhone, setClubPhone] = useState("");
  const [clubConsent, setClubConsent] = useState(false);
  const [clubLoading, setClubLoading] = useState(false);
  const [clubError, setClubError] = useState(""); const [clubDone, setClubDone] = useState(false);

  const duration = services.find((s) => s.name === service)?.duration ?? 60;

  const days = useMemo(() => {
    const out: { value: string; label: string }[] = [];
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
    for (let i = 0; out.length < 14 && i < 21; i++) {
      const d = new Date(now); d.setDate(now.getDate() + i);
      if (d.getDay() === 0) continue;
      const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      out.push({ value, label: d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }) });
    } return out;
  }, []);

  const busyRanges = useMemo(() => busy.map((b) => {
    const start = new Date(b.starts_at).getTime();
    return { start, end: start + (b.duration || 60) * 60000, professional: b.professional?.trim().toLowerCase() || null };
  }), [busy]);

  const times = useMemo(() => {
    if (!day) return [];
    const out: { label: string; taken: boolean }[] = [];
    const open = config.openHour * 60, close = config.closeHour * 60;
    const lunchStart = config.lunchStart != null ? config.lunchStart * 60 : null;
    const lunchEnd = config.lunchEnd != null ? config.lunchEnd * 60 : null;
    const chosen = professional.trim().toLowerCase();
    for (let m = open; m + duration <= close; m += 30) {
      if (lunchStart != null && lunchEnd != null && m < lunchEnd && m + duration > lunchStart) continue;
      const label = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      const start = new Date(`${day}T${label}:00-03:00`).getTime();
      const end = start + duration * 60000;
      const taken = start <= Date.now() || busyRanges.some((b) =>
        start < b.end && b.start < end && (!chosen || !b.professional || b.professional === chosen));
      out.push({ label, taken });
    }
    return out;
  }, [day, duration, professional, busyRanges, config]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (loading) return;
    if (!day || !time) { setError("Escolha o dia e o horário."); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/agendamento", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, name, phone, service, starts_at: `${day}T${time}:00-03:00`, consent, contact_ref: hp,
          professional: professional || null, recurrence: recurrence || null, birth_date: birthDate || null }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "erro");
      setDone({ wa: data.wa ?? null, token: data.token ?? null, count: data.count ?? 1 });
    } catch (err) { setError(err instanceof Error && err.message !== "erro" ? err.message : "Não foi possível agendar agora."); }
    finally { setLoading(false); }
  }

  async function joinWaitlist() {
    if (waitlistLoading || waitlistDone) return;
    if (name.trim().length < 2 || phone.replace(/\D/g, "").length < 10) {
      setError("Para a lista de espera, preencha seu nome e WhatsApp com DDD nos seus dados abaixo."); return;
    }
    if (!consent) { setError("Autorize o contato para entrar na lista de espera."); return; }
    setWaitlistLoading(true); setError("");
    try {
      const res = await fetch("/api/agendamento/publico", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "waitlist", slug, name, phone, service,
          preferred_at: day && time ? `${day}T${time}:00-03:00` : day ? `${day}T${String(config.openHour).padStart(2, "0")}:00:00-03:00` : null,
          consent, contact_ref: hp }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "erro");
      setWaitlistDone(true);
    } catch (err) { setError(err instanceof Error && err.message !== "erro" ? err.message : "Não foi possível entrar na lista de espera agora."); }
    finally { setWaitlistLoading(false); }
  }

  async function joinClub(e: React.FormEvent) {
    e.preventDefault(); if (clubLoading || clubDone) return;
    setClubLoading(true); setClubError("");
    try {
      const res = await fetch("/api/agendamento/publico", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "club", slug, name: clubName, phone: clubPhone, plan: clubPlan, consent: clubConsent, contact_ref: hp }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "erro");
      setClubDone(true);
    } catch (err) { setClubError(err instanceof Error && err.message !== "erro" ? err.message : "Não foi possível enviar agora."); }
    finally { setClubLoading(false); }
  }

  if (done) return (
    <div className="rounded-xl border border-line bg-white p-6 text-center">
      <p className="text-lg font-semibold">Agendamento recebido! 🎉</p>
      <p className="mt-2 text-sm text-ink-soft">{service}{professional ? ` com ${professional}` : ""} · {day.split("-").reverse().join("/")} às {time}, com {business}.</p>
      {done.count > 1 && <p className="mt-1 text-sm text-ink-soft">Reservamos {done.count} vezes ({recurrence === "semanal" ? "toda semana" : "todo mês"}), no mesmo dia e horário.</p>}
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {done.wa && <a href={done.wa} className="inline-flex h-11 items-center rounded-md bg-[#25D366] px-6 text-sm font-semibold text-white">Confirmar no WhatsApp</a>}
        {done.token && <a href={`/agendar/gerenciar/${done.token}`} className="inline-flex h-11 items-center rounded-md border border-line bg-white px-6 text-sm font-semibold">Remarcar ou cancelar</a>}
      </div>
      {done.token && <p className="mt-3 text-xs text-ink-mute">Guarde o link de remarcar/cancelar: ele é a sua chave para mudar este agendamento.</p>}
    </div>);

  const chip = (active: boolean) => `rounded-full border px-4 py-2 text-sm font-medium ${active ? "bg-black text-white" : "bg-white hover:bg-paper"}`;
  const input = "h-11 w-full rounded-md border border-line px-3 text-sm";
  let step = 0;
  const nextStep = () => ++step;
  return (
    <div className="space-y-6">
    <form onSubmit={submit} className="space-y-6 rounded-xl border border-line bg-white p-5">
      <div><p className="mb-2 font-semibold">{nextStep()}. Serviço</p><div className="flex flex-wrap gap-2">
        {services.map((s) => <button type="button" key={s.name} onClick={() => { setService(s.name); setTime(""); }} className={chip(service === s.name)}>
          {s.name}{s.price ? ` · ${formatBRL(s.price)}` : ""} · {s.duration} min</button>)}
      </div></div>
      {config.professionals.length > 0 && (
        <div><p className="mb-2 font-semibold">{nextStep()}. Profissional</p><div className="flex flex-wrap gap-2">
          {config.professionals.map((p) => <button type="button" key={p} onClick={() => { setProfessional(p); setTime(""); }} className={chip(professional === p)}>{p}</button>)}
        </div></div>)}
      <div><p className="mb-2 font-semibold">{nextStep()}. Dia</p><div className="flex flex-wrap gap-2">
        {days.map((d) => <button type="button" key={d.value} onClick={() => { setDay(d.value); setTime(""); }} className={chip(day === d.value)}>{d.label}</button>)}
      </div></div>
      {day && <div><p className="mb-2 font-semibold">{nextStep()}. Horário livre</p>
        {times.length === 0
          ? <p className="text-sm text-ink-soft">Sem horários neste dia. Escolha outro dia ou entre na lista de espera abaixo.</p>
          : <div className="flex flex-wrap gap-2">
              {times.map((t) => <button type="button" key={t.label} disabled={t.taken} onClick={() => setTime(t.label)}
                className={chip(time === t.label) + (t.taken ? " line-through opacity-40" : "")}>{t.label}</button>)}
            </div>}
        {times.length > 0 && times.every((t) => t.taken) &&
          <p className="mt-2 text-sm text-ink-soft">Tudo cheio neste dia 😕 Preencha seus dados e entre na lista de espera abaixo.</p>}
      </div>}
      <div className="space-y-3">
        <p className="font-semibold">{nextStep()}. Seus dados</p>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" required className={input} />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="WhatsApp com DDD" required inputMode="tel" className={input} />
        <div><label className="text-xs text-ink-mute">Data de nascimento (opcional, para os parabéns 🎂)</label>
          <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className={input} /></div>
        <div><p className="mb-2 text-sm font-medium">Repetir este agendamento?</p><div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setRecurrence("")} className={chip(recurrence === "")}>Só desta vez</button>
          <button type="button" onClick={() => setRecurrence("semanal")} className={chip(recurrence === "semanal")}>Semanal (4 vezes)</button>
          <button type="button" onClick={() => setRecurrence("mensal")} className={chip(recurrence === "mensal")}>Mensal (3 vezes)</button>
        </div></div>
        <input value={hp} onChange={(e) => setHp(e.target.value)} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <label className="flex gap-2 text-sm text-ink-soft"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
          Autorizo {business} a entrar em contato sobre este agendamento.</label>
      </div>
      {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {waitlistDone && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">Você entrou na lista de espera! Se abrir um horário, {business} chama no seu WhatsApp. 🙌</p>}
      <button disabled={loading} className="h-12 w-full rounded-xl bg-black text-sm font-semibold text-white disabled:opacity-60">
        {loading ? "Agendando…" : "Confirmar agendamento"}</button>
      <button type="button" onClick={joinWaitlist} disabled={waitlistLoading || waitlistDone}
        className="h-11 w-full rounded-xl border border-line bg-white text-sm font-semibold disabled:opacity-60">
        {waitlistDone ? "Você está na lista de espera ✓" : waitlistLoading ? "Entrando…" : "Horário cheio? Entrar na lista de espera"}</button>
    </form>

    {config.clubPlans.length > 0 && (
      <section className="rounded-xl border border-line bg-white p-5">
        <h2 className="font-semibold">Clube de assinatura ⭐</h2>
        <p className="mt-1 text-sm text-ink-soft">Planos para quem vem sempre. Escolha um e {business} chama você no WhatsApp para fechar.</p>
        <div className="mt-4 space-y-3">
          {config.clubPlans.map((plan) => (
            <div key={plan} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line px-4 py-3">
              <p className="text-sm font-medium">{plan}</p>
              <button type="button" disabled={clubDone} onClick={() => { setClubPlan(plan); setClubError(""); }}
                className="h-10 rounded-md bg-black px-4 text-sm font-semibold text-white disabled:opacity-60">Quero participar</button>
            </div>))}
        </div>
        {clubDone
          ? <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">Interesse enviado! {business} chama você no WhatsApp para fechar o plano. 🎉</p>
          : clubPlan && (
            <form onSubmit={joinClub} className="mt-4 space-y-3">
              <p className="text-sm font-medium">Plano escolhido: {clubPlan}</p>
              <input value={clubName} onChange={(e) => setClubName(e.target.value)} placeholder="Seu nome" required className={input} />
              <input value={clubPhone} onChange={(e) => setClubPhone(e.target.value)} placeholder="WhatsApp com DDD" required inputMode="tel" className={input} />
              <label className="flex gap-2 text-sm text-ink-soft"><input type="checkbox" checked={clubConsent} onChange={(e) => setClubConsent(e.target.checked)} required />
                Autorizo {business} a entrar em contato sobre o clube de assinatura.</label>
              {clubError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{clubError}</p>}
              <button disabled={clubLoading} className="h-11 w-full rounded-xl bg-black text-sm font-semibold text-white disabled:opacity-60">
                {clubLoading ? "Enviando…" : "Quero participar"}</button>
            </form>)}
      </section>)}
    </div>);
}
