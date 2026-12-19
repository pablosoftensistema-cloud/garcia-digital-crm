"use client";

// Lote 7 — tela interna de Crescimento (só administrador).
// 92 links por canal prontos (Google, QR impresso etc.) · 95/96 Google
// já feito fora do sistema, aqui só atalho sem duplicar · 97 Meta Ads
// só preparação/checklist, sem conectar conta nem gastar · 98
// remarketing desligado por padrão · 99 parceiros · 8–12/14/15
// estruturas ocultas até o Pablo cadastrar conteúdo real e ativar.

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { CopyButton } from "@/modules/marketing/copy-button";
import { qrMatrix, qrSvgPath } from "@/lib/qr";
import { formatBRL } from "@/lib/utils";
import type { FormState } from "@/lib/form";
import type { GrowthSettings, Partner, PresentationBlock } from "@/types/database";
import { deleteBlock, deletePartner, saveBlock, saveGrowthSettings, savePartner } from "./actions";

export type PartnerStats = Partner & { visits: number; leads: number; sales: number; salesValue: number };

function Feedback({ state }: { state: FormState }) {
  if (state?.error) return <p role="alert" className="text-sm text-danger">{state.error}</p>;
  if (state?.ok) return <p role="status" className="text-sm text-accent-dark">{state.ok}</p>;
  return null;
}

function Toggle({ name, label, hint, defaultChecked }: {
  name: string; label: string; hint?: string; defaultChecked?: boolean;
}) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked}
        className="mt-0.5 size-4 accent-emerald-600" />
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-xs text-ink-mute">{hint}</span>}
      </span>
    </label>
  );
}

function Qr({ url, label }: { url: string; label: string }) {
  const matrix = useMemo(() => qrMatrix(url), [url]);
  if (!matrix) return null;
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <svg width={132} height={132} viewBox={`-4 -4 ${matrix.length + 8} ${matrix.length + 8}`}
        role="img" aria-label={`QR Code: ${label}`} className="rounded-md border border-line bg-white">
        <rect x={-4} y={-4} width={matrix.length + 8} height={matrix.length + 8} fill="#ffffff" />
        <path d={qrSvgPath(matrix)} fill="#111111" />
      </svg>
      <p className="text-xs font-medium">{label}</p>
    </div>
  );
}

const CHANNEL_LINKS = [
  { channel: "google", label: "Google (perfil da empresa / postagens)", hint: "Use nas postagens e no link do Perfil da Empresa no Google. Quem chegar vira lead com origem Google." },
  { channel: "qr", label: "QR Code impresso (panfleto, balcão, feira)", hint: "Imprima o QR abaixo. Quem escanear entra com origem QR Code impresso." },
  { channel: "status", label: "Status do WhatsApp", hint: "Link para colar no status e nas mensagens de divulgação." },
  { channel: "grupo", label: "Grupos locais (WhatsApp/Facebook)", hint: "Link para os posts dos grupos da cidade e região." },
  { channel: "instagram", label: "Instagram (bio e stories)", hint: "Link da bio e dos stories." },
  { channel: "facebook", label: "Facebook (página e posts)", hint: "Link para a página e publicações do Facebook." },
  { channel: "whatsapp", label: "WhatsApp (mensagens diretas)", hint: "Link para mandar direto nas conversas." },
  { channel: "cartao", label: "Cartão digital", hint: "Quem vier do cartão digital já entra com essa origem." },
] as const;

function ChannelLinks({ origin }: { origin: string }) {
  return (
    <Card className="p-5">
      <h2 className="font-semibold">Links por canal · origem automática (item 92)</h2>
      <p className="mb-4 mt-1 text-sm text-ink-soft">
        Cada link carrega o canal de origem: visita, conversa com a Fabrisia e lead ficam
        registrados com o canal certo, e o painel mostra o ranking do mês (item 100).
      </p>
      <div className="space-y-3">
        {CHANNEL_LINKS.map((c) => {
          const url = `${origin}/apresentacao?o=${c.channel}`;
          return (
            <div key={c.channel} className="flex flex-wrap items-center gap-3 rounded-md border border-line p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{c.label}</p>
                <p className="truncate text-sm text-accent-dark">{url}</p>
                <p className="text-xs text-ink-mute">{c.hint}</p>
              </div>
              <CopyButton text={url} label="Copiar link" />
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap gap-6">
        <Qr url={`${origin}/apresentacao?o=qr`} label="QR impresso → apresentação" />
        <Qr url={`${origin}/demonstracao?o=qr`} label="QR impresso → demonstração" />
        <Qr url={`${origin}/cartao?o=qr`} label="QR impresso → cartão digital" />
      </div>
      <p className="mt-3 text-xs text-ink-mute">
        Para imprimir: tire uma captura do QR ou use o QR do cartão em{" "}
        <Link href="/cartao" className="text-accent-dark underline">/cartao</Link>.
        Postagens e calendário do Google (itens 95/96) continuam fora do sistema, como já
        combinado — aqui ficam só os links com origem para colar nelas. Artes e legendas
        prontas estão em <Link href="/marketing" className="text-accent-dark underline">Marketing</Link>.
      </p>
    </Card>
  );
}

function SettingsForm({ settings }: { settings: GrowthSettings | null }) {
  const [state, action, pending] = useActionState(saveGrowthSettings, undefined);
  const s = settings;
  const promoLocal = s?.promo_ends_at
    ? new Date(s.promo_ends_at).toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 16).replace(" ", "T")
    : "";
  return (
    <form action={action} className="space-y-6">
      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Remarketing (item 98) · desligado por padrão</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Estrutura pronta, sem gasto: o pixel só carrega na apresentação se você ligar
            aqui, cadastrar o ID <strong>e</strong> o visitante aceitar o aviso de cookies.
            Sem ID ou desligado, nada carrega e nenhum aviso aparece.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ID do Meta Pixel" hint="Só números, do Gerenciador de Eventos da Meta.">
            <Input name="meta_pixel_id" inputMode="numeric" defaultValue={s?.meta_pixel_id ?? ""} placeholder="Ex.: 123456789012345" />
          </Field>
          <Field label="ID do Google Ads" hint="Formato AW- seguido de números.">
            <Input name="google_ads_id" defaultValue={s?.google_ads_id ?? ""} placeholder="Ex.: AW-123456789" />
          </Field>
        </div>
        <Toggle name="remarketing_enabled" label="Ligar o remarketing"
          hint="Só ligue quando decidir anunciar. Ligar aqui não cria campanha nem gasta nada."
          defaultChecked={s?.remarketing_enabled} />
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Avaliações do Google (item 10)</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Informe o link e a nota <strong>reais</strong> do perfil. Sem os dois, nada
            aparece na apresentação.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Link das avaliações" className="sm:col-span-1">
            <Input name="google_reviews_url" type="url" defaultValue={s?.google_reviews_url ?? ""} placeholder="https://…" />
          </Field>
          <Field label="Nota real (0 a 5)">
            <Input name="google_rating" inputMode="decimal" defaultValue={s?.google_rating != null ? String(s.google_rating).replace(".", ",") : ""} placeholder="Ex.: 5,0" />
          </Field>
          <Field label="Quantidade de avaliações">
            <Input name="google_reviews_count" inputMode="numeric" defaultValue={s?.google_reviews_count ?? ""} placeholder="Ex.: 12" />
          </Field>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Vídeo de apresentação (item 12)</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Cole o link do seu vídeo no YouTube ou Vimeo e ative. Sem vídeo real, a seção não aparece.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Título do vídeo">
            <Input name="video_title" defaultValue={s?.video_title ?? ""} placeholder="Ex.: Conheça a Garcia Digital" />
          </Field>
          <Field label="Link do vídeo (YouTube/Vimeo)">
            <Input name="video_url" type="url" defaultValue={s?.video_url ?? ""} placeholder="https://www.youtube.com/watch?v=…" />
          </Field>
        </div>
        <Toggle name="video_enabled" label="Mostrar o vídeo na apresentação" defaultChecked={s?.video_enabled} />
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Promoção com contagem regressiva (item 14)</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Só aparece com título, prazo real no futuro e ativada por você. Ao vencer o
            prazo, some sozinha da apresentação.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Título da promoção">
            <Input name="promo_title" defaultValue={s?.promo_title ?? ""} placeholder="Ex.: Condição especial de lançamento" />
          </Field>
          <Field label="Termina em">
            <Input name="promo_ends_at" type="datetime-local" defaultValue={promoLocal} />
          </Field>
          <Field label="Texto da promoção" className="sm:col-span-2">
            <Textarea name="promo_text" defaultValue={s?.promo_text ?? ""} placeholder="Descreva a condição real, sem inventar desconto." />
          </Field>
        </div>
        <Toggle name="promo_enabled" label="Mostrar a promoção na apresentação" defaultChecked={s?.promo_enabled} />
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Garantia e condições (item 15)</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Escreva a garantia/condições reais que você oferece e ative. Sem texto seu, nada aparece.
          </p>
        </div>
        <Field label="Título">
          <Input name="guarantee_title" defaultValue={s?.guarantee_title ?? ""} placeholder="Ex.: Garantia Garcia Digital" />
        </Field>
        <Field label="Texto da garantia/condições">
          <Textarea name="guarantee_text" defaultValue={s?.guarantee_text ?? ""} placeholder="Ex.: ajustes de texto e fotos inclusos por 30 dias após a entrega…" />
        </Field>
        <Toggle name="guarantee_enabled" label="Mostrar na apresentação" defaultChecked={s?.guarantee_enabled} />
      </Card>

      <Feedback state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar configurações"}</Button>
    </form>
  );
}

const BLOCK_LABEL: Record<PresentationBlock["kind"], string> = {
  depoimento: "Depoimento (item 8)",
  trabalho: "Trabalho/foto (item 9)",
  antes_depois: "Antes/depois (item 11)",
};

function BlockForm({ block }: { block?: PresentationBlock }) {
  const [state, action, pending] = useActionState(saveBlock, undefined);
  const [kind, setKind] = useState<PresentationBlock["kind"]>(block?.kind ?? "depoimento");
  return (
    <form action={action} className="space-y-3 rounded-md border border-line p-4">
      {block && <input type="hidden" name="id" value={block.id} />}
      <div className="flex flex-wrap items-center gap-2">
        <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value as PresentationBlock["kind"])}
          className="w-auto" aria-label="Tipo de bloco">
          {(Object.keys(BLOCK_LABEL) as PresentationBlock["kind"][]).map((k) => (
            <option key={k} value={k}>{BLOCK_LABEL[k]}</option>
          ))}
        </Select>
        {block && <Badge>{block.enabled ? "Visível na apresentação" : "Oculto"}</Badge>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {kind !== "depoimento" && (
          <Field label="Título">
            <Input name="title" defaultValue={block?.title ?? ""} placeholder={kind === "trabalho" ? "Ex.: Site da Loja Exemplo" : "Ex.: Nova página da clínica"} />
          </Field>
        )}
        {kind === "depoimento" && (
          <>
            <Field label="Nome de quem falou">
              <Input name="author_name" defaultValue={block?.author_name ?? ""} />
            </Field>
            <Field label="Empresa da pessoa (opcional)">
              <Input name="author_business" defaultValue={block?.author_business ?? ""} />
            </Field>
            <Field label="Nota (1 a 5, opcional)">
              <Input name="rating" inputMode="numeric" defaultValue={block?.rating ?? ""} />
            </Field>
          </>
        )}
        {kind === "trabalho" && (
          <>
            <Field label="Foto real (link https)">
              <Input name="image_url" type="url" defaultValue={block?.image_url ?? ""} placeholder="https://…" />
            </Field>
            <Field label="Link do trabalho (opcional)">
              <Input name="link_url" type="url" defaultValue={block?.link_url ?? ""} placeholder="https://…" />
            </Field>
          </>
        )}
        {kind === "antes_depois" && (
          <>
            <Field label="Foto do antes (link https)">
              <Input name="image_before_url" type="url" defaultValue={block?.image_before_url ?? ""} placeholder="https://…" />
            </Field>
            <Field label="Foto do depois (link https)">
              <Input name="image_after_url" type="url" defaultValue={block?.image_after_url ?? ""} placeholder="https://…" />
            </Field>
          </>
        )}
        <Field label="Ordem (menor aparece antes)">
          <Input name="position" inputMode="numeric" defaultValue={block?.position ?? 0} />
        </Field>
      </div>
      <Field label={kind === "depoimento" ? "Texto real do depoimento" : "Descrição (opcional)"}>
        <Textarea name="body" defaultValue={block?.body ?? ""}
          placeholder={kind === "depoimento" ? "Cole aqui o que o cliente falou de verdade." : ""} />
      </Field>
      <Toggle name="enabled" label="Mostrar na apresentação"
        hint="Só ative com conteúdo real e autorização do cliente."
        defaultChecked={block?.enabled} />
      <Feedback state={state} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : block ? "Salvar bloco" : "Adicionar bloco"}</Button>
        {block && (
          <Button type="submit" variant="danger" formAction={deleteBlock}
            onClick={(e) => { if (!confirm("Excluir este bloco?")) e.preventDefault(); }}>
            Excluir
          </Button>
        )}
      </div>
    </form>
  );
}

function PartnerForm({ partner, origin }: { partner?: PartnerStats; origin: string }) {
  const [state, action, pending] = useActionState(savePartner, undefined);
  const url = partner ? `${origin}/parceiro/${partner.code}` : null;
  return (
    <form action={action} className="space-y-3 rounded-md border border-line p-4">
      {partner && <input type="hidden" name="id" value={partner.id} />}
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">{partner ? (partner.business_name ?? partner.name) : "Novo parceiro"}</p>
        {partner && <Badge>{partner.active ? "Ativo" : "Desativado"}</Badge>}
        {partner && (
          <span className="text-xs text-ink-mute">
            {partner.visits} visita{partner.visits === 1 ? "" : "s"} · {partner.leads} lead{partner.leads === 1 ? "" : "s"} ·{" "}
            {partner.sales} venda{partner.sales === 1 ? "" : "s"}
            {partner.salesValue > 0 ? ` (${formatBRL(partner.salesValue)})` : ""}
          </span>
        )}
      </div>
      {url && (
        <div className="flex flex-wrap items-center gap-3">
          <a href={url} target="_blank" rel="noreferrer" className="break-all text-sm text-accent-dark hover:underline">{url}</a>
          <CopyButton text={url} label="Copiar link do parceiro" />
          <Qr url={url} label="QR do parceiro" />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome do parceiro">
          <Input name="name" required defaultValue={partner?.name ?? ""} />
        </Field>
        <Field label="Nome do negócio">
          <Input name="business_name" defaultValue={partner?.business_name ?? ""} placeholder="Ex.: Papelaria Central" />
        </Field>
        <Field label="Código do link" hint="Vira o endereço /parceiro/codigo. Vazio = gerado do nome.">
          <Input name="code" defaultValue={partner?.code ?? ""} placeholder="Ex.: papelaria-central" />
        </Field>
        <Field label="WhatsApp do parceiro">
          <Input name="phone" inputMode="tel" defaultValue={partner?.phone ?? ""} />
        </Field>
        <Field label="E-mail do parceiro">
          <Input name="email" type="email" defaultValue={partner?.email ?? ""} />
        </Field>
        <Field label="Combinado/comissão (interno)" hint="Só registro em texto: o sistema não paga nem cobra nada.">
          <Input name="commission_note" defaultValue={partner?.commission_note ?? ""} placeholder="Ex.: 10% da primeira venda" />
        </Field>
        <Field label="Observações internas" className="sm:col-span-2">
          <Textarea name="notes" defaultValue={partner?.notes ?? ""} />
        </Field>
      </div>
      <Toggle name="active" label="Parceiro ativo (página pública no ar)"
        hint="Desativado, o link cai numa página genérica e não gera lead."
        defaultChecked={partner ? partner.active : true} />
      <Feedback state={state} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : partner ? "Salvar parceiro" : "Adicionar parceiro"}</Button>
        {partner && (
          <Button type="submit" variant="danger" formAction={deletePartner}
            onClick={(e) => { if (!confirm("Excluir este parceiro? Os leads dele ficam sem parceiro vinculado.")) e.preventDefault(); }}>
            Excluir
          </Button>
        )}
      </div>
    </form>
  );
}

const META_CHECKLIST = [
  "Conta de anúncios da Meta criada no nome da Garcia Digital (ainda não criada).",
  "Página do Facebook e Instagram da Garcia Digital conectados à conta.",
  "Meta Pixel criado no Gerenciador de Eventos e ID colado no remarketing acima (desligado até decidir).",
  "Público de remarketing: visitantes da apresentação nos últimos 30/60 dias (só depois do pixel ligado com consentimento).",
  "Orçamento diário teto definido por você antes de qualquer campanha (ex.: começar pequeno e medir).",
  "Anúncio com link da apresentação usando ?o=facebook para o ranking mostrar o retorno.",
  "Critério de parada: custo por lead acima do combinado por X dias = pausar e revisar.",
];

export function GrowthManagement({ origin, settings, blocks, partners, migrationPending }: {
  origin: string;
  settings: GrowthSettings | null;
  blocks: PresentationBlock[];
  partners: PartnerStats[];
  migrationPending: boolean;
}) {
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Crescimento</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Canais de origem, parceiros, remarketing e as seções da apresentação que dependem
          do seu material real. Tudo nasce desligado/oculto: só aparece para o cliente o que
          você cadastrar e ativar. O ranking mensal de canal fica no{" "}
          <Link href="/dashboard" className="text-accent-dark underline">painel</Link>.
        </p>
      </div>

      {migrationPending && (
        <p className="rounded-md bg-warn-tint p-3 text-sm text-warn">
          A migration 0017 ainda não foi aplicada no banco: as telas abaixo já estão prontas,
          mas salvar só funciona depois da publicação. Nada foi alterado nos dados.
        </p>
      )}

      <ChannelLinks origin={origin} />
      <SettingsForm settings={settings} />

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Depoimentos, trabalhos e antes/depois (itens 8, 9 e 11)</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Cadastre só conteúdo real, com autorização do cliente, e ative para aparecer na
            apresentação. Sem cadastro, nenhuma dessas seções existe para o visitante.
          </p>
        </div>
        {blocks.map((b) => <BlockForm key={b.id} block={b} />)}
        <BlockForm />
      </Card>

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Parceiros locais (item 99)</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Cada parceiro ganha uma página própria para indicar a Garcia Digital. Visitas e
            leads ficam registrados aqui e no ranking de canal do painel.
          </p>
        </div>
        {partners.map((p) => <PartnerForm key={p.id} partner={p} origin={origin} />)}
        <PartnerForm origin={origin} />
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold">Meta Ads (item 97) · só preparação, sem gastar</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Nenhuma conta conectada, nenhuma campanha criada. Checklist para quando você
          decidir anunciar:
        </p>
        <ul className="mt-3 space-y-2 text-sm text-ink-soft">
          {META_CHECKLIST.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span aria-hidden className="mt-0.5 inline-block size-4 shrink-0 rounded border border-line bg-white" />
              {item}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
