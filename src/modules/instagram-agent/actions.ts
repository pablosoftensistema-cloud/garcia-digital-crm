"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { AGENT_PLANS, ENTRY_FEE, type AgentPlan } from "@/lib/instagram-agent";
import {
  activateInstagramWebhookReceiving,
  deactivateInstagramWebhookReceiving,
} from "@/lib/instagram-agent-webhook";

export type AgentState = { error?: string; ok?: string } | undefined;
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function createAgent(_prev: AgentState, fd: FormData): Promise<AgentState> {
  await requireAdmin();
  const business = s(fd, "business_name");
  const handle = s(fd, "instagram_handle").replace(/^@/, "");
  const plan = s(fd, "plan") as AgentPlan;
  if (business.length < 2) return { error: "Informe o nome da empresa." };
  if (!handle) return { error: "Informe o Instagram do cliente (sem @)." };
  if (!(plan in AGENT_PLANS)) return { error: "Escolha o plano." };
  const fee = Number(s(fd, "monthly_fee").replace(",", ".")) || AGENT_PLANS[plan].fee;
  const supabase = await createClient();
  const { error } = await supabase.from("instagram_agents").insert({
    business_name: business, instagram_handle: handle,
    owner_name: s(fd, "owner_name") || null,
    owner_whatsapp: s(fd, "owner_whatsapp") || null,
    plan, monthly_fee: fee,
    entry_mode: s(fd, "entry_mode") === "sem_entrada" ? "sem_entrada" : "com_entrada",
    entry_fee: ENTRY_FEE,
    agent_name: s(fd, "agent_name") || null,
    voice: s(fd, "voice") === "homem" ? "homem" : "mulher",
    tone: s(fd, "tone") || null, post_times: s(fd, "post_times") || null,
    contract_start: s(fd, "contract_start") || null,
    notes: s(fd, "notes") || null,
  });
  if (error) return { error: "Não foi possível salvar. Confira se a migration 0021 já foi aplicada." };
  revalidatePath("/agente-instagram");
  return { ok: "Cliente do agente cadastrado." };
}

export async function setAgentStatus(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id"); const status = s(fd, "status");
  if (!id || !["aguardando_implantacao", "ativo", "pausado", "cancelado"].includes(status)) return;
  const supabase = await createClient();
  await supabase.from("instagram_agents").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/agente-instagram");
}

export async function registerUsage(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id"); const kind = s(fd, "kind");
  const supabase = await createClient();
  const { data } = await supabase.from("instagram_agents").select("*").eq("id", id).single();
  if (!data) return;
  const today = new Date().toISOString().slice(0, 10);
  const fresh = data.usage_date !== today;
  await supabase.from("instagram_agents").update({
    usage_date: today,
    posts_today: (fresh ? 0 : data.posts_today) + (kind === "post" ? 1 : 0),
    replies_today: (fresh ? 0 : data.replies_today) + (kind === "reply" ? 1 : 0),
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  revalidatePath("/agente-instagram");
}

export async function addReport(_prev: AgentState, fd: FormData): Promise<AgentState> {
  await requireAdmin();
  const agentId = s(fd, "agent_id");
  if (!agentId) return { error: "Escolha o cliente." };
  const supabase = await createClient();
  const { error } = await supabase.from("instagram_agent_reports").insert({
    agent_id: agentId,
    posts_published: Number(s(fd, "posts_published")) || 0,
    replies_done: Number(s(fd, "replies_done")) || 0,
    pending_negotiations: s(fd, "pending_negotiations") || null,
    summary: s(fd, "summary") || null,
  });
  if (error) return { error: "Não foi possível salvar o relatório." };
  revalidatePath("/agente-instagram");
  return { ok: "Relatório do dia registrado." };
}

/** Ativa comentários/mensagens (subscribed_apps) na conta já conectada. */
export async function activateAgentReceiving(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const result = id
    ? await activateInstagramWebhookReceiving(id).catch(() => ({ ok: false }))
    : { ok: false };
  revalidatePath("/agente-instagram");
  redirect(`/agente-instagram?recebimento=${result.ok ? "ativo" : "erro"}`);
}

/**
 * Retira o agente do CRM por completo: desativa o recebimento na Meta,
 * apaga eventos recebidos e o cadastro (com a conexão/token). Relatórios
 * caem por cascade. Não apaga o Instagram da pessoa nem o módulo/produto.
 * Se a Meta não confirmar a desativação, a retirada no CRM acontece mesmo
 * assim, com aviso — token não fica para trás por erro da Meta.
 */
export async function removeAgent(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  if (!id || s(fd, "confirm") !== "sim") {
    redirect("/agente-instagram?retirada=confirmacao");
  }

  const admin = createAdminClient();
  if (!admin) redirect("/agente-instagram?retirada=erro");

  const { data: agent, error: readError } = await admin
    .from("instagram_agents")
    .select("id, ig_user_id, access_token")
    .eq("id", id)
    .maybeSingle();
  if (readError || !agent) {
    if (readError) {
      console.error("agente instagram: falha ao localizar agente para retirar", {
        code: readError.code ?? null,
      });
    }
    redirect("/agente-instagram?retirada=erro");
  }

  const deactivation = await deactivateInstagramWebhookReceiving(
    agent.ig_user_id,
    agent.access_token,
  ).catch(() => ({
    ok: false,
    error: "Não foi possível falar com a Meta para desativar o recebimento agora.",
  }));

  // Eventos do agente, da conta conectada e órfãos de teste da Meta (id 0).
  // A FK de eventos é "set null", então precisam sair antes do cadastro.
  const eventDeletes = [
    admin.from("instagram_agent_events").delete().eq("agent_id", id),
    ...(agent.ig_user_id
      ? [
          admin
            .from("instagram_agent_events")
            .delete()
            .eq("ig_user_id", agent.ig_user_id),
        ]
      : []),
    admin.from("instagram_agent_events").delete().eq("ig_user_id", "0"),
  ];
  for (const deletion of eventDeletes) {
    const { error } = await deletion;
    if (error) {
      console.error("agente instagram: falha ao apagar eventos na retirada", {
        code: error.code ?? null,
      });
      revalidatePath("/agente-instagram");
      redirect("/agente-instagram?retirada=erro");
    }
  }

  const { data: removed, error: deleteError } = await admin
    .from("instagram_agents")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (deleteError || !removed) {
    console.error("agente instagram: falha ao retirar agente", {
      code: deleteError?.code ?? null,
    });
    revalidatePath("/agente-instagram");
    redirect("/agente-instagram?retirada=erro");
  }

  revalidatePath("/agente-instagram");
  redirect(
    `/agente-instagram?retirada=${deactivation.ok ? "ok" : "aviso_meta"}`,
  );
}
