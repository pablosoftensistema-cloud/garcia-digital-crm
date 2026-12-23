import Link from "next/link";
import { Download, Send } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { SectionTabs } from "@/components/section-tabs";
import { SECTION_TABS } from "@/components/nav-items";
import { getOrigin, isLocalOrigin } from "@/lib/origin";
import { Card, Badge } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { CopyButton } from "@/modules/marketing/copy-button";
import posts from "@/modules/marketing/posts.json";

export default async function MarketingPage() {
  const profile = await requireModule("marketing");
  const origin = await getOrigin();
  const links = [
    { label: "Link para a bio (formulário de contato)", url: `${origin}/contato?o=instagram`, hint: "Quem preencher vira lead automaticamente, com origem Instagram." },
    { label: "Apresentação dos serviços", url: `${origin}/apresentacao?o=instagram`, hint: "Apresentação com Fabrisia, calculador e valores a partir do catálogo; origem Instagram registrada no painel." },
    // Itens 92/95/96: link com origem para as postagens do Google
    // (calendário continua fora do sistema, sem duplicar aqui).
    { label: "Postagens do Google (apresentação)", url: `${origin}/apresentacao?o=google`, hint: "Cole nas postagens do Perfil da Empresa no Google: quem chegar vira lead com origem Google e entra no ranking do painel." },
    { label: "QR Code impresso (apresentação)", url: `${origin}/apresentacao?o=qr`, hint: "Endereço do QR para panfleto/balcão; o QR pronto para imprimir fica em Crescimento." },
  ];

  return (
    <div className="max-w-6xl">
      <SectionTabs tabs={SECTION_TABS.crescimento} activeHref="/marketing" profile={profile} />
      <h1 className="text-2xl font-semibold">Marketing</h1>
      <p className="mb-6 text-sm text-ink-soft">Campanha de 30 dias para redes sociais, com arte, legenda e hashtags prontas para postar e para enviar pelo WhatsApp.</p>

      {isLocalOrigin(origin) && (
        <p className="mb-4 rounded-md bg-warn-tint p-3 text-sm text-warn">
          Os links abaixo só funcionam para outras pessoas depois que o CRM estiver publicado na Vercel. Enquanto isso, as artes e as legendas já podem ser baixadas e postadas normalmente.
        </p>
      )}

      <Card className="mb-8 divide-y divide-line">
        {links.map((l) => (
          <div key={l.url} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-sm font-medium">{l.label}</p>
              <p className="truncate text-sm text-accent-dark">{l.url}</p>
              <p className="text-xs text-ink-mute">{l.hint}</p>
            </div>
            <CopyButton text={l.url} label="Copiar link" />
          </div>
        ))}
      </Card>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {posts.map((p) => {
          const file = `dia-${String(p.day).padStart(2, "0")}.png`;
          const caption = `${p.caption}\n\n${p.hashtags}`;
          const whats = `Olá, {nome}! ${p.headline}\n${p.sub}\n\nConheça a Garcia Digital: ${origin}/apresentacao`;
          return (
            <Card key={p.day} className="flex flex-col overflow-hidden">
              <img src={`/marketing/${file}`} alt={`Arte do dia ${p.day}: ${p.headline}`} loading="lazy" className="aspect-[4/5] w-full bg-black object-cover" />
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">Dia {p.day} · {p.theme}</p>
                  <Badge>{p.format}</Badge>
                </div>
                <p className="whitespace-pre-wrap text-sm text-ink-soft">{p.caption}</p>
                <p className="text-xs text-accent-dark">{p.hashtags}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <CopyButton text={caption} label="Copiar legenda" />
                  <a href={`/marketing/${file}`} download={`garcia-digital-${file}`} className={linkButtonClass("outline")}><Download size={15} /> Imagem</a>
                  <Link href={`/messages?texto=${encodeURIComponent(whats)}`} className={linkButtonClass()}><Send size={15} /> Enviar</Link>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
