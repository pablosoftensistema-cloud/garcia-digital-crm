"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { text, type FormState } from "@/lib/form";
import { MAX_FILE_BYTES } from "./constants";

const safeName = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120);

export async function uploadDocument(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const client_id = text(fd, "client_id");
  const file = fd.get("file");
  if (!client_id) return { error: "Escolha o cliente." };
  if (!(file instanceof File) || file.size === 0) return { error: "Escolha um arquivo." };
  if (file.size > MAX_FILE_BYTES) return { error: "O arquivo passa de 10 MB." };

  const supabase = await createClient();
  // 68 · Arquivo do projeto: o projeto precisa ser do mesmo cliente.
  const project_id = text(fd, "project_id");
  if (project_id) {
    const { data: project } = await supabase.from("portal_projects")
      .select("id").eq("id", project_id).eq("client_id", client_id).maybeSingle();
    if (!project) return { error: "Esse projeto não é desse cliente." };
  }
  const path = `${client_id}/${crypto.randomUUID()}-${safeName(file.name)}`;
  const { error: upErr } = await supabase.storage
    .from("documents")
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type || "application/octet-stream" });
  if (upErr) return { error: "Falha ao enviar o arquivo. Tente novamente." };

  const { error } = await supabase.from("documents").insert({
    client_id,
    name: text(fd, "name") ?? file.name,
    category: text(fd, "category"),
    storage_path: path,
    mime_type: file.type || null,
    size_bytes: file.size,
    visible_to_client: fd.get("visible_to_client") === "on",
    project_id,
    uploaded_by: profile.id,
  });
  if (error) {
    await supabase.storage.from("documents").remove([path]);
    return { error: "Não foi possível registrar o documento." };
  }

  revalidatePath("/documents");
  revalidatePath("/portal/projeto");
  revalidatePath("/portal-clientes");
  return { ok: "Documento enviado." };
}

export async function toggleVisibility(id: string, current: boolean) {
  await requireStaff();
  const supabase = await createClient();
  await supabase.from("documents").update({ visible_to_client: !current }).eq("id", id);
  revalidatePath("/documents");
}

export async function deleteDocument(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("documents").select("storage_path").eq("id", id).single();
  if (data) await supabase.storage.from("documents").remove([data.storage_path]);
  await supabase.from("documents").delete().eq("id", id);
  revalidatePath("/documents");
}
