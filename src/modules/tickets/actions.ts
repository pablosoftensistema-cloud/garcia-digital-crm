"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireProfile, requireStaff } from "@/lib/auth";
import { text, type FormState } from "@/lib/form";
import { TICKET_PRIORITY, TICKET_STATUS } from "./constants";

export async function createTicket(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireProfile();
  const isClient = profile.role === "client";

  const client_id = isClient ? profile.client_id : text(fd, "client_id");
  const title = text(fd, "title");
  if (!client_id) return { error: "Escolha o cliente." };
  if (!title) return { error: "Informe o assunto do chamado." };

  const priority = String(fd.get("priority"));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .insert({
      client_id, title,
      description: text(fd, "description"),
      category: text(fd, "category"),
      priority: !isClient && TICKET_PRIORITY.some((p) => p.value === priority) ? priority : "medium",
      opened_by: profile.id,
    })
    .select("id")
    .single();
  if (error || !data) return { error: "Não foi possível abrir o chamado. Tente novamente." };

  revalidatePath("/tickets");
  revalidatePath("/portal");
  redirect(isClient ? `/portal/tickets/${data.id}` : `/tickets/${data.id}`);
}

export async function addMessage(ticketId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireProfile();
  const body = text(fd, "body");
  if (!body) return { error: "Escreva a mensagem." };

  const supabase = await createClient();
  const { error } = await supabase.from("ticket_messages").insert({
    ticket_id: ticketId,
    author_id: profile.id,
    body,
    internal: profile.role !== "client" && fd.get("internal") === "on",
  });
  if (error) return { error: "Não foi possível enviar. Tente novamente." };

  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath(`/portal/tickets/${ticketId}`);
  return { ok: "Enviado." };
}

export async function updateTicket(ticketId: string, fd: FormData) {
  await requireStaff();
  const status = String(fd.get("status"));
  const priority = String(fd.get("priority"));
  if (!TICKET_STATUS.some((s) => s.value === status) || !TICKET_PRIORITY.some((p) => p.value === priority)) return;

  const supabase = await createClient();
  await supabase.from("tickets").update({
    status, priority,
    assignee_id: text(fd, "assignee_id"),
    closed_at: status === "resolved" || status === "closed" ? new Date().toISOString() : null,
  }).eq("id", ticketId);

  revalidatePath("/tickets");
  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath(`/portal/tickets/${ticketId}`);
  revalidatePath("/dashboard");
}
