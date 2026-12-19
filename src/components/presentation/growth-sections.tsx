import { BadgeCheck, PlayCircle, ShieldCheck, Star } from "lucide-react";
import { videoEmbedUrl, type PublicBlock, type PublicGrowth } from "@/lib/growth";
import { PromoCountdown } from "./promo-countdown";

/**
 * Seções da apresentação que dependem de material real do Pablo
 * (itens 8–12, 14 e 15). Cada seção só existe se houver conteúdo
 * cadastrado e ativado pelo administrador — sem conteúdo, nada é
 * renderizado e a página fica como está. Nenhum depoimento, foto,
 * avaliação, vídeo, promoção ou garantia é inventado aqui.
 */
export function GrowthSections({ growth, blocks }: { growth: PublicGrowth; blocks: PublicBlock[] }) {
  const depoimentos = blocks.filter((b) => b.kind === "depoimento");
  const trabalhos = blocks.filter((b) => b.kind === "trabalho");
  const antesDepois = blocks.filter((b) => b.kind === "antes_depois");
  const reviews = growth.google_reviews;
  const embed = videoEmbedUrl(growth.video?.url);
  const promo = growth.promo;
  const guarantee = growth.guarantee;

  if (!depoimentos.length && !trabalhos.length && !antesDepois.length
      && !reviews && !embed && !promo && !guarantee) {
    return null;
  }

  return (
    <>
      {promo && (
        <section aria-label="Promoção" className="bg-accent px-6 py-12 text-center text-white">
          <h2 className="mx-auto max-w-2xl text-2xl font-semibold">{promo.title}</h2>
          {promo.text && <p className="mx-auto mt-3 max-w-xl text-sm text-white/85">{promo.text}</p>}
          <div className="mt-6">
            <PromoCountdown endsAt={promo.ends_at} />
          </div>
          <p className="mt-4 text-xs text-white/70">
            Válida até{" "}
            {new Date(promo.ends_at).toLocaleString("pt-BR", {
              timeZone: "America/Sao_Paulo",
              day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
            })}
            .
          </p>
        </section>
      )}

      {reviews && (
        <section aria-label="Avaliações no Google" className="mx-auto max-w-3xl px-6 pt-14 text-center">
          <div className="flex items-center justify-center gap-1" aria-label={`Nota ${reviews.rating} de 5 no Google`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                size={22}
                className={n <= Math.round(reviews.rating) ? "fill-amber-400 text-amber-400" : "text-line"}
              />
            ))}
          </div>
          <p className="mt-2 font-semibold">
            {String(reviews.rating).replace(".", ",")} no Google
            {reviews.count != null && (
              <span className="font-normal text-ink-soft">
                {" "}· {reviews.count} avaliaç{reviews.count === 1 ? "ão" : "ões"}
              </span>
            )}
          </p>
          <a
            href={reviews.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-sm font-semibold text-accent-dark underline"
          >
            Ver avaliações no Google
          </a>
        </section>
      )}

      {depoimentos.length > 0 && (
        <section aria-label="Depoimentos de clientes" className="mx-auto max-w-5xl px-6 py-14">
          <h2 className="mb-10 text-center text-2xl font-semibold">Quem já fez com a Garcia Digital</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {depoimentos.map((d) => (
              <figure key={d.id} className="flex flex-col rounded-lg border border-line bg-white p-6">
                {d.rating != null && (
                  <div className="mb-3 flex gap-0.5" aria-label={`Nota ${d.rating} de 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} size={15} className={n <= (d.rating ?? 0) ? "fill-amber-400 text-amber-400" : "text-line"} />
                    ))}
                  </div>
                )}
                <blockquote className="flex-1 text-sm text-ink-soft">“{d.body}”</blockquote>
                <figcaption className="mt-4 text-sm">
                  <span className="font-semibold">{d.author_name}</span>
                  {d.author_business && <span className="text-ink-soft"> · {d.author_business}</span>}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {trabalhos.length > 0 && (
        <section aria-label="Trabalhos realizados" className="mx-auto max-w-5xl px-6 pb-14">
          <h2 className="mb-10 text-center text-2xl font-semibold">Trabalhos recentes</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {trabalhos.map((t) => {
              const inner = (
                <>
                  {/* Foto real cadastrada pelo admin (URL https) */}
                  <img src={t.image_url} alt={t.title ?? "Trabalho da Garcia Digital"} loading="lazy"
                    className="aspect-[4/3] w-full object-cover" />
                  <div className="p-4">
                    <h3 className="text-sm font-semibold">{t.title}</h3>
                    {t.body && <p className="mt-1 text-sm text-ink-soft">{t.body}</p>}
                  </div>
                </>
              );
              const cls = "block overflow-hidden rounded-lg border border-line bg-white";
              return t.link_url ? (
                <a key={t.id} href={t.link_url} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>
              ) : (
                <div key={t.id} className={cls}>{inner}</div>
              );
            })}
          </div>
        </section>
      )}

      {antesDepois.length > 0 && (
        <section aria-label="Antes e depois" className="mx-auto max-w-5xl px-6 pb-14">
          <h2 className="mb-10 text-center text-2xl font-semibold">Antes e depois</h2>
          <div className="space-y-6">
            {antesDepois.map((b) => (
              <div key={b.id} className="rounded-lg border border-line bg-white p-4">
                {b.title && <h3 className="mb-3 text-center font-semibold">{b.title}</h3>}
                <div className="grid gap-3 sm:grid-cols-2">
                  <figure>
                    <img src={b.image_before_url} alt={`Antes${b.title ? `: ${b.title}` : ""}`} loading="lazy"
                      className="aspect-[4/3] w-full rounded-md object-cover" />
                    <figcaption className="mt-1 text-center text-xs font-semibold uppercase tracking-widest text-ink-mute">Antes</figcaption>
                  </figure>
                  <figure>
                    <img src={b.image_after_url} alt={`Depois${b.title ? `: ${b.title}` : ""}`} loading="lazy"
                      className="aspect-[4/3] w-full rounded-md object-cover" />
                    <figcaption className="mt-1 text-center text-xs font-semibold uppercase tracking-widest text-accent-dark">Depois</figcaption>
                  </figure>
                </div>
                {b.body && <p className="mt-3 text-center text-sm text-ink-soft">{b.body}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {embed && (
        <section aria-label="Vídeo de apresentação" className="mx-auto max-w-3xl px-6 pb-14">
          <h2 className="mb-6 flex items-center justify-center gap-2 text-center text-2xl font-semibold">
            <PlayCircle size={24} className="text-accent-dark" />
            {growth.video?.title ?? "Conheça a Garcia Digital"}
          </h2>
          <div className="aspect-video overflow-hidden rounded-2xl bg-black">
            <iframe
              src={embed}
              title={growth.video?.title ?? "Vídeo de apresentação da Garcia Digital"}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          </div>
        </section>
      )}

      {guarantee && (
        <section aria-label="Garantia e condições" className="mx-auto max-w-3xl px-6 pb-14">
          <div className="rounded-2xl border border-line bg-white px-6 py-8 text-center">
            <ShieldCheck size={28} className="mx-auto text-accent-dark" />
            <h2 className="mt-2 flex items-center justify-center gap-2 text-xl font-semibold">
              <BadgeCheck size={20} className="text-accent-dark" />
              {guarantee.title ?? "Garantia e condições"}
            </h2>
            <p className="mx-auto mt-3 max-w-xl whitespace-pre-wrap text-sm text-ink-soft">{guarantee.text}</p>
          </div>
        </section>
      )}
    </>
  );
}
