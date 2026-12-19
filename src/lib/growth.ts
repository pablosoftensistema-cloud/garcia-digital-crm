import { createClient } from "@/lib/supabase/server";

/**
 * Lote 7 — estruturas que dependem de material real do Pablo
 * (itens 8–12, 14, 15) e remarketing (98). A leitura pública passa
 * pelas funções da migration 0017, que só devolvem seção ligada e com
 * conteúdo real. Sem migration aplicada ou sem conteúdo, devolve
 * vazio e a apresentação fica exatamente como está.
 */
export type PublicGrowth = {
  remarketing?: { meta_pixel_id?: string; google_ads_id?: string };
  google_reviews?: { url: string; rating: number; count?: number };
  video?: { title?: string; url: string };
  promo?: { title: string; text?: string; ends_at: string };
  guarantee?: { title?: string; text: string };
};

export type PublicBlock = {
  id: string;
  kind: "depoimento" | "trabalho" | "antes_depois";
  title?: string;
  body?: string;
  author_name?: string;
  author_business?: string;
  rating?: number;
  image_url?: string;
  image_before_url?: string;
  image_after_url?: string;
  link_url?: string;
};

export async function getPublicGrowth(): Promise<{ growth: PublicGrowth; blocks: PublicBlock[] }> {
  try {
    const supabase = await createClient();
    const [{ data: growth }, { data: blocks }] = await Promise.all([
      supabase.rpc("public_growth"),
      supabase.rpc("public_presentation_blocks"),
    ]);
    return {
      growth: (growth && typeof growth === "object" ? growth : {}) as PublicGrowth,
      blocks: (Array.isArray(blocks) ? blocks : []) as PublicBlock[],
    };
  } catch {
    return { growth: {}, blocks: [] };
  }
}

/**
 * Só YouTube e Vimeo viram player embutido (domínio de privacidade do
 * YouTube). Qualquer outra URL devolve null e o vídeo não aparece —
 * nada de iframe de origem desconhecida na página pública.
 */
export function videoEmbedUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^www\./, "");
  if (host === "youtube.com" || host === "m.youtube.com") {
    const id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|embed)\/([\w-]{6,20})/)?.[1];
    return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "youtu.be") {
    const id = url.pathname.slice(1);
    return /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com") {
    const id = url.pathname.match(/^\/(\d{5,15})/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}

export const isHttpsUrl = (v: string | null | undefined) =>
  !!v && /^https:\/\/[^\s]+$/.test(v.trim());
