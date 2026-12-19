import { ExternalLink, PlayCircle } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { videoEmbedUrl } from "@/modules/portal/constants";
import { formatDate } from "@/lib/utils";

// 74 mural de novidades · 75 treinamento em vídeo (links do administrador).
export default async function PortalNewsPage() {
  await requireProfile();
  const supabase = await createClient();
  const [{ data: announcements }, { data: videos }] = await Promise.all([
    supabase.from("portal_announcements")
      .select("id, title, body, link_url, link_label, published_at, created_at")
      .order("published_at", { ascending: false, nullsFirst: false }).limit(50),
    supabase.from("portal_training_videos")
      .select("id, title, description, video_url, position")
      .order("position").order("created_at"),
  ]);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Novidades</h1>
        <p className="text-sm text-ink-soft">Avisos e novidades da Garcia Digital para você.</p>
      </div>

      <section className="space-y-4">
        {(announcements ?? []).length === 0 && (
          <Card className="p-6"><p className="text-sm text-ink-soft">Nenhuma novidade no mural por enquanto.</p></Card>
        )}
        {(announcements ?? []).map((a) => (
          <Card key={a.id} className="space-y-2 p-6">
            <p className="text-xs text-ink-mute">{formatDate(a.published_at ?? a.created_at)}</p>
            <h2 className="font-semibold">{a.title}</h2>
            <p className="whitespace-pre-wrap text-sm text-ink-soft">{a.body}</p>
            {a.link_url && (
              <a href={a.link_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-accent-dark hover:underline">
                <ExternalLink size={14} /> {a.link_label || "Saiba mais"}
              </a>
            )}
          </Card>
        ))}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Treinamento em vídeo</h2>
          <p className="text-sm text-ink-soft">Vídeos para você aproveitar melhor o que a Garcia Digital fez para sua empresa.</p>
        </div>
        {(videos ?? []).length === 0 && (
          <Card className="p-6"><p className="text-sm text-ink-soft">Nenhum treinamento publicado ainda.</p></Card>
        )}
        {(videos ?? []).map((v) => {
          const embed = videoEmbedUrl(v.video_url);
          return (
            <Card key={v.id} className="space-y-3 p-6">
              <h3 className="font-semibold">{v.title}</h3>
              {v.description && <p className="whitespace-pre-wrap text-sm text-ink-soft">{v.description}</p>}
              {embed ? (
                <div className="aspect-video overflow-hidden rounded-md bg-black">
                  <iframe
                    src={embed} title={v.title} className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              ) : (
                <a href={v.video_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-accent-dark hover:underline">
                  <PlayCircle size={16} /> Assistir ao treinamento
                </a>
              )}
            </Card>
          );
        })}
      </section>
    </div>
  );
}
