"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireProfile } from "@/lib/auth";
import { onlyDigits } from "@/lib/utils";

export type FormState = { error?: string; ok?: string } | undefined;

const text = (fd: FormData, key: string) => {
  const v = String(fd.get(key) ?? "").trim();
  return v === "" ? null : v;
};

export async function saveClient(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireProfile();
  if (profile.role === "client") return { error: "Sem permissão." };

  const name = text(fd, "name");
  if (!name) return { error: "Informe o nome ou a razão social." };

  const document = text(fd, "document") ? onlyDigits(text(fd, "document")!) : null;
  if (document && document.length !== 11 && document.length !== 14) {
    return { error: "CPF deve ter 11 dígitos e CNPJ, 14." };
  }

  const birthDate = text(fd, "birth_date");
  if (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return { error: "Data de nascimento inválida." };
  }

  const payload = {
    type: fd.get("type") === "pf" ? "pf" : "pj",
    name,
    document,
    email: text(fd, "email"),
    phone: text(fd, "phone"),
    zip: text(fd, "zip"),
    street: text(fd, "street"),
    number: text(fd, "number"),
    complement: text(fd, "complement"),
    district: text(fd, "district"),
    city: text(fd, "city"),
    state: text(fd, "state")?.toUpperCase() ?? null,
    notes: text(fd, "notes"),
    status: fd.get("status") === "inactive" ? "inactive" : "active",
    birth_date: birthDate,
    birthday_opt_in: fd.get("birthday_opt_in") === "on" && !!birthDate,
  };

  const supabase = await createClient();
  let clientId = id;

  if (id) {
    const { error } = await supabase.from("clients").update(payload).eq("id", id);
    if (error) return { error: friendly(error.code) };
  } else {
    const { data, error } = await supabase
      .from("clients")
      .insert({ ...payload, created_by: profile.id })
      .select("id")
      .single();
    if (error) return { error: friendly(error.code) };
    clientId = data.id;
  }

  revalidatePath("/clients");
  redirect(`/clients/${clientId}`);
}

function friendly(code?: string) {
  if (code === "23505") return "Já existe um cliente com este CPF/CNPJ.";
  return "Não foi possível salvar. Tente novamente.";
}

/** Avaliação interna — somente administradores (e também bloqueada pelo RLS no banco). */
export async function saveRating(clientId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();

  const score = Number(fd.get("score"));
  const stars = Number(fd.get("stars"));
  if (!Number.isInteger(score) || score < 0 || score > 100) return { error: "A pontuação deve ficar entre 0 e 100." };
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return { error: "Escolha de 1 a 5 estrelas." };

  const supabase = await createClient();
  const { error } = await supabase.from("client_ratings").upsert(
    { client_id: clientId, score, stars, notes: text(fd, "notes"), updated_by: admin.id },
    { onConflict: "client_id" },
  );
  if (error) return { error: "Não foi possível salvar a avaliação." };

  revalidatePath(`/clients/${clientId}`);
  return { ok: "Avaliação salva." };
}

/** Página pública de agendamento do cliente (/agendar/<slug>). */
export async function saveBooking(clientId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireProfile();
  if (profile.role === "client") return { error: "Sem permissão." };
  const enabled = fd.get("booking_enabled") === "on";
  const slug = (text(fd, "booking_slug") ?? "").toLowerCase();
  const services = text(fd, "booking_services");
  if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return { error: "Use só letras minúsculas, números e hífen no endereço." };
  if (slug === "garcia-digital") return { error: "Esse endereço é da própria Garcia Digital." };
  if (enabled && !slug) return { error: "Defina o endereço da página para ativar." };
  const hour = (key: string) => {
    const v = text(fd, key);
    if (v === null) return null;
    const n = Number(v);
    return Number.isInteger(n) ? n : NaN;
  };
  const openHour = hour("booking_open_hour") ?? 8;
  const closeHour = hour("booking_close_hour") ?? 18;
  const lunchStart = hour("booking_lunch_start");
  const lunchEnd = hour("booking_lunch_end");
  if (!(openHour >= 0 && openHour <= 23) || !(closeHour >= 1 && closeHour <= 24) || openHour >= closeHour)
    return { error: "Confira os horários: a abertura precisa ser antes do fechamento (horas de 0 a 24)." };
  if ((lunchStart === null) !== (lunchEnd === null))
    return { error: "Preencha o começo e o fim do almoço, ou deixe os dois em branco." };
  if (lunchStart !== null && lunchEnd !== null &&
      (!(lunchStart >= openHour) || !(lunchEnd <= closeHour) || lunchStart >= lunchEnd))
    return { error: "O almoço precisa ficar dentro do horário de funcionamento, com começo antes do fim." };
  const lines = (key: string) => {
    const v = text(fd, key);
    if (!v) return null;
    const cleaned = v.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 30).join("\n");
    return cleaned || null;
  };
  const supabase = await createClient();
  const { error } = await supabase.from("clients").update({
    booking_enabled: enabled, booking_slug: slug || null, booking_services: services,
    booking_open_hour: openHour, booking_close_hour: closeHour,
    booking_lunch_start: lunchStart, booking_lunch_end: lunchEnd,
    booking_professionals: lines("booking_professionals"),
    booking_club_plans: lines("booking_club_plans"),
  }).eq("id", clientId);
  if (error) return { error: error.code === "23505" ? "Esse endereço já está em uso." : "Não foi possível salvar o agendamento." };
  revalidatePath(`/clients/${clientId}`);
  return { ok: "Agendamento salvo." };
}
