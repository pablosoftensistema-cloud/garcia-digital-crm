"use server";

// Lote 7 — Crescimento (itens 92, 97–100) + estruturas dependentes de
// material do Pablo (8–12, 14, 15). Tudo aqui é só do administrador
// (requireAdmin + RLS da migration 0017). Nada ativa gasto: o
// remarketing nasce desligado e o Meta Ads (97) não tem ação nenhuma
// neste arquivo — é só checklist de preparação na tela.

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { text, type FormState } from "@/lib/form";
import { isHttpsUrl, videoEmbedUrl } from "@/lib/growth";

const revalidateAll = () => {
  revalidatePath("/crescimento");
  revalidatePath("/apresentacao");
  revalidatePath("/dashboard");
};

const checked = (fd: FormData, key: string) => fd.get(key) === "on";

const httpsOrNull = (fd: FormData, key: string): string | null | undefined => {
  const v = text(fd, key);
  if (!v) return null;
  return isHttpsUrl(v) ? v.slice(0, 500) : undefined;
};

const intOrNull = (fd: FormData, key: string): number | null | undefined => {
  const v = text(fd, key);
  if (!v) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : undefined;
};

// ───────── Configurações: remarketing (98), avaliações (10),
// vídeo (12), promoção (14) e garantia (15) ─────────

export async function saveGrowthSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();

  const metaPixelId = text(fd, "meta_pixel_id");
  if (metaPixelId && !/^[0-9]{5,20}$/.test(metaPixelId)) {
    return { error: "ID do Meta Pixel inválido: são só números (5 a 20 dígitos), sem espaços." };
  }
  const googleAdsId = text(fd, "google_ads_id")?.toUpperCase() ?? null;
  if (googleAdsId && !/^AW-[0-9]{5,20}$/.test(googleAdsId)) {
    return { error: "ID do Google Ads inválido: formato AW- seguido de números." };
  }
  const remarketingEnabled = checked(fd, "remarketing_enabled");
  if (remarketingEnabled && !metaPixelId && !googleAdsId) {
    return { error: "Para ligar o remarketing, cadastre antes o ID do Meta Pixel ou do Google Ads." };
  }

  const reviewsUrl = httpsOrNull(fd, "google_reviews_url");
  if (reviewsUrl === undefined) return { error: "Link das avaliações do Google precisa começar com https://" };
  const ratingRaw = text(fd, "google_rating");
  let rating: number | null = null;
  if (ratingRaw) {
    rating = Number(ratingRaw.replace(",", "."));
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
      return { error: "Nota do Google inválida: informe a nota real, de 0 a 5 (ex.: 5,0)." };
    }
  }
  const reviewsCount = intOrNull(fd, "google_reviews_count");
  if (reviewsCount === undefined) return { error: "Quantidade de avaliações inválida." };
  if ((reviewsUrl && rating === null) || (!reviewsUrl && rating !== null)) {
    return { error: "Avaliações do Google: informe o link E a nota real juntos, ou deixe os dois vazios." };
  }

  const videoUrl = httpsOrNull(fd, "video_url");
  if (videoUrl === undefined) return { error: "Link do vídeo precisa começar com https://" };
  const videoEnabled = checked(fd, "video_enabled");
  if (videoEnabled && !videoEmbedUrl(videoUrl)) {
    return { error: "Para mostrar o vídeo, cole um link válido do YouTube ou do Vimeo." };
  }

  const promoEnabled = checked(fd, "promo_enabled");
  const promoTitle = text(fd, "promo_title")?.slice(0, 160) ?? null;
  const promoEndsRaw = text(fd, "promo_ends_at");
  let promoEndsAt: string | null = null;
  if (promoEndsRaw) {
    const d = new Date(promoEndsRaw);
    if (Number.isNaN(d.getTime())) return { error: "Data/hora de término da promoção inválida." };
    promoEndsAt = d.toISOString();
  }
  if (promoEnabled && (!promoTitle || !promoEndsAt || new Date(promoEndsAt) <= new Date())) {
    return { error: "Para mostrar a promoção, informe o título e um prazo real no futuro." };
  }

  const guaranteeEnabled = checked(fd, "guarantee_enabled");
  const guaranteeText = text(fd, "guarantee_text")?.slice(0, 2000) ?? null;
  if (guaranteeEnabled && !guaranteeText) {
    return { error: "Para mostrar a garantia, escreva o texto real das condições." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("growth_settings")
    .update({
      remarketing_enabled: remarketingEnabled,
      meta_pixel_id: metaPixelId,
      google_ads_id: googleAdsId,
      google_reviews_url: reviewsUrl,
      google_rating: rating,
      google_reviews_count: reviewsCount,
      video_enabled: videoEnabled,
      video_title: text(fd, "video_title")?.slice(0, 160) ?? null,
      video_url: videoUrl,
      promo_enabled: promoEnabled,
      promo_title: promoTitle,
      promo_text: text(fd, "promo_text")?.slice(0, 600) ?? null,
      promo_ends_at: promoEndsAt,
      guarantee_enabled: guaranteeEnabled,
      guarantee_title: text(fd, "guarantee_title")?.slice(0, 160) ?? null,
      guarantee_text: guaranteeText,
    })
    .eq("id", true);
  if (error) {
    return { error: "Não foi possível salvar. Confira se a migration 0017 já foi aplicada." };
  }
  revalidateAll();
  return { ok: "Configurações de crescimento salvas." };
}

// ───────── Blocos da apresentação: depoimentos (8), trabalhos (9),
// antes/depois (11) ─────────

const BLOCK_KINDS = ["depoimento", "trabalho", "antes_depois"] as const;

export async function saveBlock(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = text(fd, "id");
  const kind = text(fd, "kind");
  if (!kind || !(BLOCK_KINDS as readonly string[]).includes(kind)) {
    return { error: "Tipo de bloco inválido." };
  }

  const imageUrl = httpsOrNull(fd, "image_url");
  const beforeUrl = httpsOrNull(fd, "image_before_url");
  const afterUrl = httpsOrNull(fd, "image_after_url");
  const linkUrl = httpsOrNull(fd, "link_url");
  if ([imageUrl, beforeUrl, afterUrl, linkUrl].includes(undefined)) {
    return { error: "Links de foto/página precisam começar com https://" };
  }
  const rating = intOrNull(fd, "rating");
  if (rating === undefined || (rating !== null && (rating < 1 || rating > 5))) {
    return { error: "Nota do depoimento: de 1 a 5, ou deixe vazio." };
  }
  const position = intOrNull(fd, "position");
  if (position === undefined) return { error: "Ordem inválida." };

  const payload = {
    kind,
    title: text(fd, "title")?.slice(0, 160) ?? null,
    body: text(fd, "body")?.slice(0, 1000) ?? null,
    author_name: text(fd, "author_name")?.slice(0, 120) ?? null,
    author_business: text(fd, "author_business")?.slice(0, 120) ?? null,
    rating,
    image_url: imageUrl ?? null,
    image_before_url: beforeUrl ?? null,
    image_after_url: afterUrl ?? null,
    link_url: linkUrl ?? null,
    enabled: checked(fd, "enabled"),
    position: position ?? 0,
  };

  // Ativar exige conteúdo real completo — bloco incompleto fica oculto.
  if (payload.enabled) {
    if (kind === "depoimento" && (!payload.body || !payload.author_name)) {
      return { error: "Depoimento para mostrar precisa do texto real e do nome de quem falou." };
    }
    if (kind === "trabalho" && (!payload.title || !payload.image_url)) {
      return { error: "Trabalho para mostrar precisa de título e foto real (link https)." };
    }
    if (kind === "antes_depois" && (!payload.image_before_url || !payload.image_after_url)) {
      return { error: "Antes/depois para mostrar precisa das duas fotos reais (links https)." };
    }
  }

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("presentation_blocks").update(payload).eq("id", id)
    : await supabase.from("presentation_blocks").insert(payload);
  if (error) return { error: "Não foi possível salvar. Confira se a migration 0017 já foi aplicada." };
  revalidateAll();
  return { ok: payload.enabled ? "Bloco salvo e visível na apresentação." : "Bloco salvo (oculto na apresentação)." };
}

export async function deleteBlock(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = text(fd, "id");
  if (!id) return;
  const supabase = await createClient();
  await supabase.from("presentation_blocks").delete().eq("id", id);
  revalidateAll();
}

// ───────── Parceiros locais (99) ─────────

function slugifyCode(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export async function savePartner(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = text(fd, "id");
  const name = text(fd, "name")?.slice(0, 120) ?? null;
  if (!name || name.length < 2) return { error: "Informe o nome do parceiro." };
  const businessName = text(fd, "business_name")?.slice(0, 120) ?? null;
  const code = slugifyCode(text(fd, "code") ?? businessName ?? name);
  if (code.length < 3) return { error: "Código do parceiro muito curto: use pelo menos 3 letras/números." };

  const payload = {
    name,
    business_name: businessName,
    phone: text(fd, "phone")?.slice(0, 40) ?? null,
    email: text(fd, "email")?.slice(0, 120) ?? null,
    code,
    commission_note: text(fd, "commission_note")?.slice(0, 500) ?? null,
    notes: text(fd, "notes")?.slice(0, 1000) ?? null,
    active: checked(fd, "active"),
  };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("partners").update(payload).eq("id", id)
    : await supabase.from("partners").insert(payload);
  if (error) {
    return {
      error: error.code === "23505"
        ? `O código "${code}" já está em uso por outro parceiro. Escolha outro.`
        : "Não foi possível salvar. Confira se a migration 0017 já foi aplicada.",
    };
  }
  revalidateAll();
  revalidatePath(`/parceiro/${code}`);
  return { ok: `Parceiro salvo. Página dele: /parceiro/${code}` };
}

export async function deletePartner(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = text(fd, "id");
  if (!id) return;
  const supabase = await createClient();
  await supabase.from("partners").delete().eq("id", id);
  revalidateAll();
}
