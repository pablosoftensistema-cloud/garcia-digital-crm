"use client";

// Formulários do Lote 6 (produtos novos). A equipe usa em /produtos-novos
// escolhendo o cliente; o cliente do portal usa em /portal/produtos sem
// escolher (o servidor força o próprio client_id).

import { useActionState, useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import type { FormState } from "@/lib/form";
import { qrMatrix, qrSvgPath } from "@/lib/qr";
import {
  adjustInventory, saveCatalogItem, saveCustomerRecord, saveGiftItem,
  saveGiftList, saveInventoryItem, saveLoyaltyProgram, savePoll,
  saveProductConfig, saveRecordEntry, saveServiceOrder,
} from "./actions";
import { CATALOG_KINDS, PRODUCT_FLAGS, RECORD_KINDS, SERVICE_ORDER_STATUS } from "./constants";

export type ClientOption = { id: string; name: string };

function Feedback({ state }: { state: FormState }) {
  return (
    <>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
    </>
  );
}

function useResetOnOk(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return ref;
}

function ClientSelect({ clients, defaultClient }: { clients?: ClientOption[]; defaultClient?: string }) {
  if (!clients) return null; // portal: cliente é o próprio, sem seletor
  return (
    <Field label="Cliente">
      <Select name="client_id" required defaultValue={defaultClient ?? ""}>
        <option value="" disabled>Escolha o cliente</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
    </Field>
  );
}

const Check = ({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) => (
  <label className="flex items-center gap-2 text-sm">
    <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-accent" />
    {label}
  </label>
);

/** QR Code local (mesma geração do QR Pix/cartão) para imprimir/compartilhar. */
export function QrLink({ url, label, size = 148 }: { url: string; label: string; size?: number }) {
  const matrix = useMemo(() => qrMatrix(url), [url]);
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      {matrix ? (
        <svg width={size} height={size} viewBox={`-4 -4 ${matrix.length + 8} ${matrix.length + 8}`}
          role="img" aria-label={`QR Code: ${label}`} className="rounded-md border border-line bg-white">
          <rect x={-4} y={-4} width={matrix.length + 8} height={matrix.length + 8} fill="#ffffff" />
          <path d={qrSvgPath(matrix)} fill="#111111" />
        </svg>
      ) : (
        <p className="max-w-44 text-xs text-ink-soft">Link longo demais para o QR local; compartilhe o endereço abaixo.</p>
      )}
      <p className="text-xs font-medium">{label}</p>
      <a href={url} target="_blank" rel="noreferrer" className="max-w-56 break-all text-xs text-accent-dark hover:underline">{url}</a>
    </div>
  );
}

// ───────── Configuração + Fabrisia do cliente (76) ─────────

export type ProductConfig = {
  slug: string; business_name: string; whatsapp_phone: string | null;
  greeting: string | null; services_text: string | null;
  knowledge_text: string | null; hours_text: string | null;
  assistant_enabled: boolean; menu_enabled: boolean; catalog_enabled: boolean;
  promo_enabled: boolean; loyalty_enabled: boolean; polls_enabled: boolean;
  gifts_enabled: boolean; assistant_monthly_fee: number | null;
};

export function ProductConfigForm({ clients, defaultClient, config, isStaff }: {
  clients?: ClientOption[]; defaultClient?: string;
  config?: ProductConfig | null; isStaff: boolean;
}) {
  const [state, action, pending] = useActionState(saveProductConfig, undefined);
  return (
    <form action={action} className="grid gap-4 md:grid-cols-2">
      <ClientSelect clients={clients} defaultClient={defaultClient} />
      <Field label="Nome do negócio (público)">
        <Input name="business_name" required defaultValue={config?.business_name ?? ""} placeholder="Ex.: Padaria do Zé" />
      </Field>
      {isStaff && (
        <>
          <Field label="Endereço público (/negocio/...)" hint="Letras minúsculas, números e hífens. Em branco, gera pelo nome.">
            <Input name="slug" defaultValue={config?.slug ?? ""} placeholder="padaria-do-ze" />
          </Field>
          <Field label="Mensalidade da Fabrisia do cliente (só configuração)"
            hint="Valor combinado registrado aqui. Nada é cobrado automaticamente.">
            <Input name="assistant_monthly_fee" inputMode="decimal"
              defaultValue={config?.assistant_monthly_fee ?? ""} placeholder="Ex.: 99,00" />
          </Field>
        </>
      )}
      <Field label="WhatsApp do negócio (pedidos e contato)">
        <Input name="whatsapp_phone" defaultValue={config?.whatsapp_phone ?? ""} placeholder="(17) 99999-9999" />
      </Field>
      <Field label="Horário de atendimento (público)">
        <Input name="hours_text" defaultValue={config?.hours_text ?? ""} placeholder="Ex.: Seg a sáb, 8h às 18h" />
      </Field>
      <Field label="Saudação da página pública" className="md:col-span-2">
        <Input name="greeting" defaultValue={config?.greeting ?? ""} placeholder="Ex.: Bem-vindo! Peça pelo cardápio ou fale com a Fabrisia." />
      </Field>
      <Field label="Serviços do negócio (público, um por linha)" className="md:col-span-2">
        <Textarea name="services_text" defaultValue={config?.services_text ?? ""}
          placeholder={"Ex.:\nCorte de cabelo\nBarba\nColoração"} />
      </Field>
      <Field label="Base da Fabrisia do cliente (76) — só informação pública"
        hint="A Fabrisia responde aos visitantes usando este texto + cardápio/catálogo/promoções publicados. Não coloque senha, custo ou dado interno."
        className="md:col-span-2">
        <Textarea name="knowledge_text" defaultValue={config?.knowledge_text ?? ""} className="min-h-36"
          placeholder="Ex.: Fazemos entregas no bairro... Aceitamos Pix e cartão... Estacionamento na porta..." />
      </Field>
      {isStaff && (
        <fieldset className="grid gap-2 sm:grid-cols-2 md:col-span-2">
          <legend className="mb-1 text-sm font-medium">Produtos ativos para este cliente</legend>
          {PRODUCT_FLAGS.map(({ field, item, label }) => (
            <Check key={field} name={field} label={`${item} · ${label}`}
              defaultChecked={config ? Boolean(config[field as keyof ProductConfig]) : false} />
          ))}
          <p className="text-xs text-ink-mute sm:col-span-2">
            Ordem de serviço (79), ficha (80) e estoque (81) são internos: funcionam sem ligar
            página pública, sempre protegidos por login e isolados por cliente.
          </p>
        </fieldset>
      )}
      <div className="space-y-2 md:col-span-2">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar configuração"}</Button>
      </div>
    </form>
  );
}

// ───────── Itens públicos (77, 78, 82) ─────────

export function CatalogItemForm({ clients, defaultClient }: { clients?: ClientOption[]; defaultClient?: string }) {
  const [state, action, pending] = useActionState(saveCatalogItem, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 md:grid-cols-3">
      <ClientSelect clients={clients} defaultClient={defaultClient} />
      <Field label="Onde aparece">
        <Select name="kind" defaultValue="menu">
          {CATALOG_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </Select>
      </Field>
      <Field label="Categoria"><Input name="category" placeholder="Ex.: Lanches, Bebidas, Calçados" /></Field>
      <Field label="Nome do item"><Input name="name" required placeholder="Ex.: X-salada" /></Field>
      <Field label="Preço (vazio = consultar)"><Input name="price" inputMode="decimal" placeholder="Ex.: 25,00" /></Field>
      <Field label="Preço promocional (só promoção)"><Input name="promo_price" inputMode="decimal" placeholder="Ex.: 19,90" /></Field>
      <Field label="Foto (link https, opcional)"><Input name="image_url" type="url" placeholder="https://..." /></Field>
      <Field label="Estoque do item (opcional)" hint="Se preencher, o pedido público baixa o estoque e bloqueia quando acabar.">
        <Input name="stock_quantity" type="number" min={0} step={1} />
      </Field>
      <Field label="Ordem de exibição"><Input name="position" type="number" step={1} defaultValue={0} /></Field>
      <Field label="Descrição" className="md:col-span-3">
        <Textarea name="description" placeholder="Ingredientes, tamanhos, detalhes..." />
      </Field>
      <Field label="Promoção começa (opcional)"><Input name="starts_at" type="datetime-local" /></Field>
      <Field label="Promoção termina (contagem regressiva)"><Input name="ends_at" type="datetime-local" /></Field>
      <div className="flex items-end"><Check name="available" label="Disponível na página pública" defaultChecked /></div>
      <div className="space-y-2 md:col-span-3">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Adicionar item"}</Button>
      </div>
    </form>
  );
}

// ───────── 79 · Ordem de serviço ─────────

export function ServiceOrderForm({ clients, defaultClient }: { clients?: ClientOption[]; defaultClient?: string }) {
  const [state, action, pending] = useActionState(saveServiceOrder, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 md:grid-cols-3">
      <ClientSelect clients={clients} defaultClient={defaultClient} />
      <Field label="Cliente final"><Input name="customer_name" required /></Field>
      <Field label="WhatsApp do cliente final"><Input name="customer_phone" placeholder="(17) 99999-9999" /></Field>
      <Field label="Veículo/equipamento"><Input name="equipment" placeholder="Ex.: Gol 2015" /></Field>
      <Field label="Placa ou nº de série"><Input name="plate_or_serial" /></Field>
      <Field label="Situação">
        <Select name="status" defaultValue="received">
          {SERVICE_ORDER_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </Field>
      <Field label="Problema relatado" className="md:col-span-3"><Textarea name="problem" /></Field>
      <Field label="Diagnóstico (aparece no link do cliente)"><Textarea name="diagnosis" /></Field>
      <Field label="Orçamento (R$)"><Input name="budget_amount" inputMode="decimal" placeholder="Ex.: 450,00" /></Field>
      <Field label="Data prometida"><Input name="promised_date" type="date" /></Field>
      <Field label="Observação interna (nunca pública)" className="md:col-span-3"><Textarea name="internal_notes" /></Field>
      <div className="space-y-2 md:col-span-3">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Abrindo..." : "Abrir ordem de serviço"}</Button>
      </div>
    </form>
  );
}

// ───────── 80 · Ficha/prontuário ─────────

export function CustomerRecordForm({ clients, defaultClient }: { clients?: ClientOption[]; defaultClient?: string }) {
  const [state, action, pending] = useActionState(saveCustomerRecord, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 md:grid-cols-3">
      <ClientSelect clients={clients} defaultClient={defaultClient} />
      <Field label="Nome da pessoa"><Input name="customer_name" required /></Field>
      <Field label="WhatsApp"><Input name="customer_phone" placeholder="(17) 99999-9999" /></Field>
      <Field label="Tipo de ficha">
        <Select name="kind" defaultValue="other">
          {RECORD_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </Select>
      </Field>
      <Field label="Data de nascimento"><Input name="birth_date" type="date" /></Field>
      <Field label="Próximo retorno"><Input name="next_return_at" type="date" /></Field>
      <Field label="Alertas (alergias, cuidados)" className="md:col-span-3"><Textarea name="alerts" /></Field>
      <Field label="Preferências" className="md:col-span-3"><Textarea name="preferences" placeholder="Ex.: prefere horário da manhã, profissional X..." /></Field>
      <Field label="Observações" className="md:col-span-3"><Textarea name="notes" /></Field>
      <div className="space-y-2 md:col-span-3">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar ficha"}</Button>
      </div>
    </form>
  );
}

export function RecordEntryForm({ recordId }: { recordId: string }) {
  const [state, action, pending] = useActionState(saveRecordEntry.bind(null, recordId), undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-3 sm:grid-cols-3">
      <Field label="Data do atendimento"><Input name="entry_date" type="date" /></Field>
      <Field label="Profissional"><Input name="professional" /></Field>
      <Field label="O que foi feito" className="sm:col-span-3">
        <Textarea name="summary" required placeholder="Procedimento, produtos usados, resultado, orientação..." />
      </Field>
      <div className="space-y-2 sm:col-span-3">
        <Feedback state={state} />
        <Button type="submit" variant="outline" disabled={pending}>{pending ? "Registrando..." : "Registrar atendimento"}</Button>
      </div>
    </form>
  );
}

// ───────── 81 · Estoque ─────────

export function InventoryItemForm({ clients, defaultClient }: { clients?: ClientOption[]; defaultClient?: string }) {
  const [state, action, pending] = useActionState(saveInventoryItem, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 md:grid-cols-3">
      <ClientSelect clients={clients} defaultClient={defaultClient} />
      <Field label="Produto"><Input name="name" required /></Field>
      <Field label="Código (SKU, opcional)"><Input name="sku" /></Field>
      <Field label="Quantidade inicial"><Input name="quantity" inputMode="decimal" defaultValue={0} /></Field>
      <Field label="Estoque mínimo (alerta)"><Input name="min_quantity" inputMode="decimal" defaultValue={0} /></Field>
      <Field label="Unidade"><Input name="unit" defaultValue="un" placeholder="un, kg, cx, L..." /></Field>
      <Field label="Custo (R$, opcional)"><Input name="cost_amount" inputMode="decimal" /></Field>
      <Field label="Fornecedor"><Input name="supplier" /></Field>
      <div className="space-y-2 md:col-span-3">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Adicionar ao estoque"}</Button>
      </div>
    </form>
  );
}

export function InventoryAdjustForm({ itemId }: { itemId: string }) {
  const [state, action, pending] = useActionState(adjustInventory.bind(null, itemId), undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="flex flex-wrap items-end gap-2">
      <Field label="Entrada (+) / saída (−)">
        <Input name="delta" required inputMode="decimal" placeholder="Ex.: 10 ou -2" className="max-w-32" />
      </Field>
      <Field label="Motivo"><Input name="reason" placeholder="Compra, venda, perda..." className="max-w-48" /></Field>
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "..." : "Ajustar"}</Button>
      <div className="w-full"><Feedback state={state} /></div>
    </form>
  );
}

// ───────── 84 · Fidelidade ─────────

export function LoyaltyProgramForm({ clients, defaultClient, program }: {
  clients?: ClientOption[]; defaultClient?: string;
  program?: { title: string; stamps_required: number; reward_text: string | null } | null;
}) {
  const [state, action, pending] = useActionState(saveLoyaltyProgram, undefined);
  return (
    <form action={action} className="grid gap-4 md:grid-cols-3">
      <ClientSelect clients={clients} defaultClient={defaultClient} />
      <Field label="Título do cartão">
        <Input name="title" defaultValue={program?.title ?? "Cartão fidelidade"} />
      </Field>
      <Field label="Carimbos para a recompensa">
        <Input name="stamps_required" type="number" min={2} max={60} required
          defaultValue={program?.stamps_required ?? 10} />
      </Field>
      <Field label="Recompensa (escrita pelo negócio)" className="md:col-span-3">
        <Input name="reward_text" defaultValue={program?.reward_text ?? ""}
          placeholder="Ex.: o 11º corte é por nossa conta" />
      </Field>
      <div className="space-y-2 md:col-span-3">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar programa"}</Button>
      </div>
    </form>
  );
}

// ───────── 86 · Enquete ─────────

export function PollForm({ clients, defaultClient }: { clients?: ClientOption[]; defaultClient?: string }) {
  const [state, action, pending] = useActionState(savePoll, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 md:grid-cols-2">
      <ClientSelect clients={clients} defaultClient={defaultClient} />
      <Field label="Pergunta"><Input name="question" required placeholder="Ex.: Qual sabor novo você quer no cardápio?" /></Field>
      <Field label="Opções (uma por linha)" className="md:col-span-2">
        <Textarea name="options" required placeholder={"Opção 1\nOpção 2\nOpção 3"} />
      </Field>
      <Field label="Encerra em (opcional)"><Input name="ends_at" type="datetime-local" /></Field>
      <div className="flex flex-wrap items-end gap-4">
        <Check name="enabled" label="Publicada" defaultChecked />
        <Check name="show_results" label="Mostrar resultado ao público" defaultChecked />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Criando..." : "Criar enquete"}</Button>
      </div>
    </form>
  );
}

// ───────── 88 · Lista de presentes ─────────

export function GiftListForm({ clients, defaultClient }: { clients?: ClientOption[]; defaultClient?: string }) {
  const [state, action, pending] = useActionState(saveGiftList, undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 md:grid-cols-2">
      <ClientSelect clients={clients} defaultClient={defaultClient} />
      <Field label="Título da lista"><Input name="title" required placeholder="Ex.: Chá de bebê, casamento, aniversário..." /></Field>
      <Field label="Data do evento"><Input name="event_date" type="date" /></Field>
      <div className="flex items-end"><Check name="enabled" label="Publicada" defaultChecked /></div>
      <Field label="Mensagem para os convidados" className="md:col-span-2"><Textarea name="message" /></Field>
      <div className="space-y-2 md:col-span-2">
        <Feedback state={state} />
        <Button type="submit" disabled={pending}>{pending ? "Criando..." : "Criar lista"}</Button>
      </div>
    </form>
  );
}

export function GiftItemForm({ listId }: { listId: string }) {
  const [state, action, pending] = useActionState(saveGiftItem.bind(null, listId), undefined);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="grid gap-3 sm:grid-cols-3">
      <Field label="Presente"><Input name="name" required /></Field>
      <Field label="Preço de referência (opcional)"><Input name="price" inputMode="decimal" /></Field>
      <Field label="Quantidade desejada"><Input name="desired_quantity" type="number" min={1} max={999} defaultValue={1} /></Field>
      <Field label="Detalhe (cor, tamanho, modelo)" className="sm:col-span-3"><Input name="description" /></Field>
      <div className="space-y-2 sm:col-span-3">
        <Feedback state={state} />
        <Button type="submit" variant="outline" disabled={pending}>{pending ? "Adicionando..." : "Adicionar presente"}</Button>
      </div>
    </form>
  );
}
