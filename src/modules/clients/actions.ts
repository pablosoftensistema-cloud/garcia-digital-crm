"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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

/**
 * Tabelas com FK para clients(id) que guardam histórico/negócio do cliente.
 * Se qualquer uma tiver registro, a exclusão é bloqueada (o caminho é
 * inativar). Linhas só de configuração (client_ratings,
 * client_product_configs, client_loyalty_programs) não entram: são
 * apagadas em cascata junto com o cadastro e não têm tela própria de
 * exclusão, então bloquear nelas travaria o cliente para sempre.
 */
const CLIENT_LINKS: { table: string; column: string; label: string }[] = [
  { table: "contracts", column: "client_id", label: "contrato(s)" },
  { table: "payments", column: "client_id", label: "cobrança(s)" },
  { table: "quotes", column: "client_id", label: "orçamento(s)" },
  { table: "tickets", column: "client_id", label: "chamado(s)" },
  { table: "documents", column: "client_id", label: "documento(s)" },
  { table: "appointments", column: "client_id", label: "compromisso(s)/agendamento(s)" },
  { table: "interactions", column: "client_id", label: "interação(ões) registrada(s)" },
  { table: "leads", column: "client_id", label: "lead de origem" },
  { table: "profiles", column: "client_id", label: "acesso ao portal" },
  { table: "crm_tasks", column: "client_id", label: "tarefa(s)" },
  { table: "portal_projects", column: "client_id", label: "projeto(s) do portal" },
  { table: "portal_approvals", column: "client_id", label: "aprovação(ões) do portal" },
  { table: "portal_messages", column: "client_id", label: "mensagem(ns) do portal" },
  { table: "portal_referrals", column: "referrer_client_id", label: "indicação(ões) do portal" },
  { table: "portal_satisfaction", column: "client_id", label: "avaliação(ões) do portal" },
  { table: "portal_maintenance", column: "client_id", label: "manutenção(ões) do portal" },
  { table: "booking_waitlist", column: "client_id", label: "registro(s) em lista de espera" },
  { table: "booking_club_members", column: "client_id", label: "membro(s) do clube de agendamento" },
  { table: "satisfaction_surveys", column: "client_id", label: "pesquisa(s) de satisfação" },
  { table: "client_catalog_items", column: "client_id", label: "item(ns) de catálogo/loja" },
  { table: "client_orders", column: "client_id", label: "pedido(s) da loja" },
  { table: "client_service_orders", column: "client_id", label: "ordem(ns) de serviço" },
  { table: "client_customer_records", column: "client_id", label: "cadastro(s) de clientes dele" },
  { table: "client_inventory_items", column: "client_id", label: "item(ns) de estoque" },
  { table: "client_loyalty_cards", column: "client_id", label: "cartão(ões) de fidelidade" },
  { table: "client_polls", column: "client_id", label: "enquete(s)" },
  { table: "client_gift_lists", column: "client_id", label: "lista(s) de presentes" },
];

/**
 * Excluir cliente — somente administrador (requireAdmin no servidor).
 * Depois de confirmar o admin, a contagem de vínculos e a exclusão usam
 * o client de serviço (ignora RLS): nem toda tabela vinculada tem policy
 * de SELECT para admin, e com o client da sessão a conferência falhava
 * por permissão mesmo sem vínculo nenhum. Cliente com qualquer registro
 * vinculado não é excluído: a mensagem lista o que impede e sugere
 * inativar, para não perder histórico nem deixar órfão.
 */
export async function deleteClient(clientId: string, _prev: FormState, _fd: FormData): Promise<FormState> {
  await requireAdmin();

  const supabase = createAdminClient();
  if (!supabase) return { error: "Falta configurar a chave SUPABASE_SERVICE_ROLE_KEY no servidor." };

  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("id, name")
    .eq("id", clientId)
    .maybeSingle();
  if (clientError) {
    // Só administrador chega aqui (requireAdmin acima), então incluir o
    // código do erro na mensagem ajuda a diagnosticar sem expor dado pessoal.
    console.error(`[deleteClient] falha ao ler o cliente: ${clientError.code ?? "?"} ${clientError.message}`);
    return {
      error: `Não foi possível conferir este cliente (tabela clients, código ${clientError.code ?? "sem código"}). Nada foi excluído.`,
    };
  }
  if (!client) return { error: "Cliente não encontrado. Ele pode já ter sido excluído." };

  // Contagem por consulta comum (GET) da coluna FK com limite, contando
  // as linhas retornadas. A forma anterior — HEAD com count exato, 27
  // consultas em paralelo — falhou em produção em crm_tasks com erro
  // sem código, mesmo com a tabela existindo e sendo usada nas telas.
  // Buscar 1001 linhas permite exibir "1000+" quando passa de 1000.
  const COUNT_LIMIT = 1000;
  const countLink = async (link: (typeof CLIENT_LINKS)[number]) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { data, error } = await supabase
          .from(link.table)
          .select(link.column)
          .eq(link.column, clientId)
          .limit(COUNT_LIMIT + 1);
        if (!error) {
          const rows = data?.length ?? 0;
          return {
            ...link,
            count: Math.min(rows, COUNT_LIMIT),
            capped: rows > COUNT_LIMIT,
            errorCode: null as string | null,
          };
        }
        // Log só com tabela/coluna/código/mensagem, sem dados do cliente.
        console.error(
          `[deleteClient] falha ao conferir vínculos em ${link.table}.${link.column} (tentativa ${attempt + 1}): ${error.code ?? "?"} ${error.message}`,
        );
        // Erro sem código é falha de rede/requisição: tenta mais uma vez
        // antes de bloquear. Erro com código não se resolve repetindo.
        if (!error.code && attempt === 0) continue;
        // Tabela/coluna inexistente no banco (migration não aplicada ou
        // schema cache desatualizado) não pode guardar vínculo nenhum,
        // então não bloqueia a exclusão; qualquer outro erro bloqueia.
        const missingSchema = ["42P01", "42703", "PGRST204", "PGRST205"].includes(error.code ?? "");
        return { ...link, count: missingSchema ? 0 : -1, capped: false, errorCode: error.code ?? "sem código" };
      } catch (err) {
        // Exceção (rede) também ganha um retry antes de bloquear.
        console.error(
          `[deleteClient] exceção ao conferir vínculos em ${link.table}.${link.column} (tentativa ${attempt + 1}): ${err instanceof Error ? err.message : String(err)}`,
        );
        if (attempt === 0) continue;
        return { ...link, count: -1, capped: false, errorCode: "sem código" };
      }
    }
    return { ...link, count: -1, capped: false, errorCode: "sem código" };
  };

  // Lotes pequenos em vez de 27 consultas em paralelo.
  const counts: Awaited<ReturnType<typeof countLink>>[] = [];
  for (let i = 0; i < CLIENT_LINKS.length; i += 5) {
    counts.push(...(await Promise.all(CLIENT_LINKS.slice(i, i + 5).map(countLink))));
  }
  const failures = counts.filter((c) => c.count < 0);
  if (failures.length > 0) {
    // Só administrador chega aqui (requireAdmin acima). Incluir tabela,
    // coluna e código de cada falha na mensagem para diagnosticar sem
    // acesso aos logs do servidor; sem dado pessoal nem mensagem crua.
    const detail = failures.map((f) => `tabela ${f.table}.${f.column}, código ${f.errorCode}`).join("; ");
    return {
      error: `Não foi possível conferir os vínculos deste cliente (${detail}). Nada foi excluído.`,
    };
  }
  const blockers = counts.filter((c) => c.count > 0);
  if (blockers.length > 0) {
    const list = blockers.map((b) => `${b.count}${b.capped ? "+" : ""} ${b.label}`).join(", ");
    return {
      error: `Não dá para excluir ${client.name}: existem registros vinculados (${list}). Para tirar o cliente da frente sem perder o histórico, inative o cadastro em Editar → Situação: Inativo.`,
    };
  }

  const { error } = await supabase.from("clients").delete().eq("id", clientId);
  if (error) {
    console.error(`[deleteClient] falha ao excluir o cliente: ${error.code ?? "?"} ${error.message}`);
    return {
      error:
        error.code === "23503"
          ? `Não dá para excluir ${client.name}: ainda existem registros vinculados a ele. Inative o cadastro em Editar → Situação: Inativo.`
          : `Não foi possível excluir o cliente (tabela clients, código ${error.code ?? "sem código"}). Nada foi excluído.`,
    };
  }

  revalidatePath("/clients");
  redirect("/clients?excluido=1");
}
