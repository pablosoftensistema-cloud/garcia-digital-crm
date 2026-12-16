"use client";
import { useActionState } from "react";
import { Card } from "@/components/ui/card";
import { CopyTextButton } from "@/components/copy-text-button";
import { saveBooking, type FormState } from "./actions";
export function BookingCard({ clientId, origin, slug, enabled, services, openHour, closeHour, lunchStart, lunchEnd, professionals, clubPlans }: {
  clientId: string; origin: string; slug: string | null; enabled: boolean; services: string | null;
  openHour: number; closeHour: number; lunchStart: number | null; lunchEnd: number | null;
  professionals: string | null; clubPlans: string | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBooking.bind(null, clientId), undefined);
  const link = slug ? `${origin}/agendar/${slug}` : null;
  const input = "h-10 w-full rounded-md border border-line px-3 text-sm";
  const textarea = "w-full rounded-md border border-line px-3 py-2 text-sm";
  return (
    <Card className="p-6">
      <h2 className="mb-1 font-semibold">Agendamento online</h2>
      <p className="mb-4 text-sm text-ink-soft">Página pública para o cliente final agendar. O agendamento cai na Agenda e vira lead.</p>
      <form action={action} className="space-y-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="booking_enabled" defaultChecked={enabled} /> Ativar página de agendamento</label>
        <div><label className="text-xs text-ink-mute">Endereço (ex.: barbearia-do-ze)</label>
          <input name="booking_slug" defaultValue={slug ?? ""} className={input} /></div>
        <div><label className="text-xs text-ink-mute">Serviços, um por linha: Nome|preço|duração em min</label>
          <textarea name="booking_services" rows={4} defaultValue={services ?? ""} placeholder={"Corte|50|45\nBarba|35|30"}
            className={textarea} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="text-xs text-ink-mute">Abre às (hora)</label>
            <input type="number" name="booking_open_hour" min={0} max={23} step={1} required defaultValue={openHour} className={input} /></div>
          <div><label className="text-xs text-ink-mute">Fecha às (hora)</label>
            <input type="number" name="booking_close_hour" min={1} max={24} step={1} required defaultValue={closeHour} className={input} /></div>
          <div><label className="text-xs text-ink-mute">Almoço começa (hora, opcional)</label>
            <input type="number" name="booking_lunch_start" min={0} max={23} step={1} defaultValue={lunchStart ?? ""} placeholder="12" className={input} /></div>
          <div><label className="text-xs text-ink-mute">Almoço termina (hora, opcional)</label>
            <input type="number" name="booking_lunch_end" min={1} max={24} step={1} defaultValue={lunchEnd ?? ""} placeholder="13" className={input} /></div>
        </div>
        <div><label className="text-xs text-ink-mute">Profissionais, um por linha (opcional)</label>
          <textarea name="booking_professionals" rows={3} defaultValue={professionals ?? ""} placeholder={"Zé\nMaria"}
            className={textarea} /></div>
        <div><label className="text-xs text-ink-mute">Planos do clube de assinatura, um por linha (opcional)</label>
          <textarea name="booking_club_plans" rows={3} defaultValue={clubPlans ?? ""} placeholder={"Plano mensal — R$ 99/mês\nPlano quinzenal — R$ 59/mês"}
            className={textarea} /></div>
        {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
        {state?.ok && <p className="text-sm text-green-700">{state.ok}</p>}
        <button disabled={pending} className="h-10 rounded-md bg-black px-4 text-sm font-semibold text-white disabled:opacity-60">Salvar agendamento</button>
      </form>
      {link && enabled && <div className="mt-4 flex items-center gap-2 text-sm"><span className="break-all">{link}</span><CopyTextButton text={link} /></div>}
    </Card>);
}
