"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { text, type FormState } from "@/lib/form";
import { APPT_KINDS } from "./constants";

export async function createAppointment(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const title = text(fd, "title");
  const when = text(fd, "starts_at"); // AAAA-MM-DDTHH:MM, horário de Brasília
  if (!title) return { error: "Informe o título do compromisso." };
  if (!when || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when)) return { error: "Informe a data e a hora." };

  const kind = String(fd.get("kind"));
  const supabase = await createClient();
  const { error } = await supabase.from("appointments").insert({
    title,
    kind: APPT_KINDS.some((k) => k.value === kind) ? kind : "meeting",
    starts_at: new Date(`${when}:00-03:00`).toISOString(),
    notes: text(fd, "notes"),
    client_id: text(fd, "client_id"),
    owner_id: text(fd, "owner_id") ?? profile.id,
    created_by: profile.id,
  });
  if (error) return { error: "Não foi possível salvar o compromisso." };

  revalidatePath("/agenda");
  return { ok: "Compromisso salvo." };
}

export async function toggleDone(id: string, done: boolean) {
  await requireStaff();
  const supabase = await createClient();
  await supabase.from("appointments").update({ done: !done }).eq("id", id);
  revalidatePath("/agenda");
}

export async function deleteAppointment(id: string) {
  await requireStaff();
  const supabase = await createClient();
  await supabase.from("appointments").delete().eq("id", id);
  revalidatePath("/agenda");
}

export async function setBookingStatus(id: string, status: string) {
  await requireStaff();
  if (!["scheduled", "confirmed", "cancelled", "done", "no_show"].includes(status)) return;
  const supabase = await createClient();
  await supabase.from("appointments")
    .update({ booking_status: status, done: status === "done" || status === "cancelled" || status === "no_show" })
    .eq("id", id);
  revalidatePath("/agenda");
}
