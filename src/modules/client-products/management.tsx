import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { CopyTextButton } from "@/components/copy-text-button";
import { waNumber } from "@/lib/contacts";
import { formatBRL, formatDate, formatDateTime } from "@/lib/utils";
import {
  deleteCatalogItem, deleteCustomerRecord, deleteGiftItem, deleteGiftList,
  deleteInventoryItem, deleteLoyaltyCard, deletePoll, deleteServiceOrder,
  toggleCatalogItem, toggleGiftList, togglePoll, updateGiftReservation,
  updateLoyaltyCard, updateOrderStatus, updateServiceOrderStatus,
} from "./actions";
import {
  CatalogItemForm, CustomerRecordForm, GiftItemForm, GiftListForm,
  InventoryAdjustForm, InventoryItemForm, LoyaltyProgramForm, PollForm,
  ProductConfigForm, QrLink, RecordEntryForm, ServiceOrderForm,
  type ClientOption,
} from "./components";
import {
  GIFT_RESERVATION_STATUS, ORDER_STATUS, SERVICE_ORDER_STATUS,
  catalogKindLabel, giftReservationStatusLabel, orderStatusLabel,
  recordKindLabel, serviceOrderStatusLabel,
} from "./constants";

// Lote 6 — tela de gestão dos produtos novos, compartilhada entre a
// equipe (/produtos-novos, escolhe o cliente) e o cliente do portal
// (/portal/produtos, só o próprio negócio). O RLS isola os dados.

const statusForm = (
  action: (fd: FormData) => Promise<void>,
  options: readonly { value: string; label: string }[],
  current: string,
) => (
  <form action={action} className="flex flex-wrap items-center gap-2">
    <Select name="status" defaultValue={current} className="max-w-52" aria-label="Situação">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
    <Button type="submit" variant="outline">Salvar</Button>
  </form>
);

const toggleForm = (action: (fd: FormData) => Promise<void>, name: string, on: boolean, label: string) => (
  <form action={action} className="flex items-center gap-2">
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={on} className="size-4 accent-accent" />
      {label}
    </label>
    <Button type="submit" variant="outline">Salvar</Button>
  </form>
);

const deleteForm = (action: () => Promise<void>, label: string) => (
  <form action={action}>
    <button className="text-sm text-danger hover:underline">{label}</button>
  </form>
);

const empty = (text: string) => (
  <Card className="p-6"><p className="text-sm text-ink-soft">{text}</p></Card>
);

export async function ClientProductsManagement({ clients, selected, isStaff, origin, basePath }: {
  clients: ClientOption[];       // vazio no portal (cliente fixo)
  selected: string;              // client_id em foco ("" = nenhum, só equipe)
  isStaff: boolean;
  origin: string;
  basePath: string;              // /produtos-novos ou /portal/produtos
}) {
  const supabase = await createClient();
  const formClients = isStaff ? clients : undefined;
  const defaultClient = selected || undefined;

  const { data: config } = selected
    ? await supabase.from("client_product_configs").select("*").eq("client_id", selected).maybeSingle()
    : { data: null };

  const q = <T,>(p: PromiseLike<{ data: T | null }>) => (selected ? p : Promise.resolve({ data: null }));
  const [
    items, orders, serviceOrders, records, inventory, movements,
    loyaltyProgram, loyaltyCards, polls, giftLists,
  ] = await Promise.all([
    q(supabase.from("client_catalog_items").select("*").eq("client_id", selected)
      .order("kind").order("position").order("created_at").limit(300)),
    q(supabase.from("client_orders").select("*").eq("client_id", selected)
      .order("created_at", { ascending: false }).limit(50)),
    q(supabase.from("client_service_orders").select("*").eq("client_id", selected)
      .order("created_at", { ascending: false }).limit(100)),
    q(supabase.from("client_customer_records").select("*").eq("client_id", selected)
      .order("customer_name").limit(200)),
    q(supabase.from("client_inventory_items").select("*").eq("client_id", selected)
      .order("name").limit(300)),
    q(supabase.from("client_inventory_movements")
      .select("id, item_id, delta, reason, created_at, client_inventory_items!inner(client_id)")
      .eq("client_inventory_items.client_id", selected)
      .order("created_at", { ascending: false }).limit(30)),
    q(supabase.from("client_loyalty_programs").select("*").eq("client_id", selected).maybeSingle()),
    q(supabase.from("client_loyalty_cards").select("*").eq("client_id", selected)
      .order("created_at", { ascending: false }).limit(200)),
    q(supabase.from("client_polls").select("*").eq("client_id", selected)
      .order("created_at", { ascending: false }).limit(50)),
    q(supabase.from("client_gift_lists").select("*").eq("client_id", selected)
      .order("created_at", { ascending: false }).limit(50)),
  ]);

  const recordIds = (records.data ?? []).map((r) => r.id);
  const pollIds = (polls.data ?? []).map((p) => p.id);
  const listIds = (giftLists.data ?? []).map((l) => l.id);
  const [{ data: entries }, { data: pollOptions }, { data: pollVotes }, { data: giftItems }] =
    await Promise.all([
      recordIds.length
        ? supabase.from("client_record_entries").select("*").in("record_id", recordIds)
            .order("entry_date", { ascending: false }).limit(500)
        : Promise.resolve({ data: [] }),
      pollIds.length
        ? supabase.from("client_poll_options").select("*").in("poll_id", pollIds).order("position")
        : Promise.resolve({ data: [] }),
      pollIds.length
        ? supabase.from("client_poll_votes").select("id, poll_id, option_id, voter_name, created_at")
            .in("poll_id", pollIds).order("created_at", { ascending: false }).limit(500)
        : Promise.resolve({ data: [] }),
      listIds.length
        ? supabase.from("client_gift_items").select("*").in("list_id", listIds).order("position")
        : Promise.resolve({ data: [] }),
    ]);
  const giftItemIds = (giftItems ?? []).map((i) => i.id);
  const { data: giftReservations } = giftItemIds.length
    ? await supabase.from("client_gift_reservations").select("*").in("item_id", giftItemIds)
        .order("created_at", { ascending: false }).limit(300)
    : { data: [] };

  const publicBase = config ? `${origin}/negocio/${config.slug}` : null;
  const qrLinks = config && publicBase ? [
    { url: publicBase, label: "Página do negócio", on: true },
    { url: `${publicBase}/cardapio`, label: "Cardápio (77)", on: config.menu_enabled },
    { url: `${publicBase}/catalogo`, label: "Catálogo (78)", on: config.catalog_enabled },
    { url: `${publicBase}/promocoes`, label: "Promoções (82)", on: config.promo_enabled },
    { url: `${publicBase}/fidelidade`, label: "Fidelidade (84)", on: config.loyalty_enabled },
    { url: `${publicBase}/enquetes`, label: "Enquetes (86)", on: config.polls_enabled },
    { url: `${publicBase}/presentes`, label: "Presentes (88)", on: config.gifts_enabled },
  ].filter((l) => l.on) : [];

  return (
    <div className="max-w-5xl space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Produtos novos para vender</h1>
        <p className="text-sm text-ink-soft">
          Fabrisia do cliente (76), cardápio (77), catálogo (78), ordem de serviço (79),
          ficha/prontuário (80), estoque (81), promoções (82), fidelidade (84), enquetes (86)
          e lista de presentes (88). Página pública só do que estiver ativo; dados internos
          protegidos por login e isolados por cliente.
        </p>
      </div>

      {isStaff && (
        <form className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Cliente</span>
            <Select name="cliente" defaultValue={selected} className="max-w-72">
              <option value="">Escolha o cliente</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </label>
          <Button type="submit" variant="outline">Abrir produtos</Button>
          {selected && (
            <Link href={`/clients/${selected}`} className="text-sm font-medium text-accent-dark hover:underline">
              Ficha do cliente →
            </Link>
          )}
        </form>
      )}

      {/* 76 · Configuração e Fabrisia do cliente */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">76 · Fabrisia e página pública do cliente</h2>
        {!isStaff && !config && empty("A Garcia Digital ainda não configurou os produtos do seu negócio. Assim que configurar, você edita aqui os textos, o cardápio e os demais produtos.")}
        <Card className="p-6">
          <ProductConfigForm clients={formClients} defaultClient={defaultClient}
            config={config} isStaff={isStaff} />
        </Card>
        {config && publicBase && (
          <Card className="space-y-4 p-6">
            <p className="text-sm">
              Página pública:{" "}
              <a href={publicBase} target="_blank" rel="noreferrer" className="font-medium text-accent-dark hover:underline">{publicBase}</a>
              {isStaff && config.assistant_monthly_fee != null && (
                <> · Mensalidade da Fabrisia (configuração, sem cobrança automática): {formatBRL(config.assistant_monthly_fee)}</>
              )}
            </p>
            <div className="flex flex-wrap gap-6">
              {qrLinks.map((l) => <QrLink key={l.url} url={l.url} label={l.label} />)}
            </div>
            <p className="text-xs text-ink-mute">
              QR Codes gerados aqui dentro, sem serviço externo — imprima para mesa, balcão e vitrine.
              A Fabrisia do cliente usa a mesma voz e o mesmo tom da Fabrisia da Garcia Digital,
              respondendo só com a base pública e os itens publicados deste negócio.
            </p>
          </Card>
        )}
      </section>

      {!selected && isStaff && empty("Escolha um cliente acima para ver e cadastrar cardápio, catálogo, ordens de serviço, fichas, estoque, fidelidade, enquetes e listas de presentes dele.")}

      {selected && (
        <>
          {/* 77/78/82 · Itens públicos + pedidos */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">77 · Cardápio, 78 · Catálogo e 82 · Promoções</h2>
            <Card className="p-6"><CatalogItemForm clients={formClients} defaultClient={defaultClient} /></Card>
            {(items.data ?? []).length === 0 && empty("Nenhum item cadastrado ainda.")}
            {(items.data ?? []).map((i) => (
              <Card key={i.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {i.name}
                    <Badge>{catalogKindLabel(i.kind)}</Badge>
                    {i.category && <Badge tone="neutral">{i.category}</Badge>}
                    <Badge tone={i.available ? "accent" : "warn"}>{i.available ? "Na página" : "Oculto"}</Badge>
                  </p>
                  <p className="text-xs text-ink-mute">
                    {i.price != null ? formatBRL(i.price) : "Preço a consultar"}
                    {i.promo_price != null ? ` · promocional ${formatBRL(i.promo_price)}` : ""}
                    {i.stock_quantity != null ? ` · estoque ${i.stock_quantity}` : ""}
                    {i.ends_at ? ` · termina ${formatDateTime(i.ends_at)}` : ""}
                    {i.description ? ` · ${i.description}` : ""}
                  </p>
                </div>
                {toggleForm(toggleCatalogItem.bind(null, i.id), "available", i.available, "Disponível")}
                {deleteForm(deleteCatalogItem.bind(null, i.id), "Excluir")}
              </Card>
            ))}

            <h3 className="pt-2 font-semibold">Pedidos recebidos (cardápio/catálogo/promoção)</h3>
            {(orders.data ?? []).length === 0 && empty("Nenhum pedido ainda. O visitante monta o pedido na página pública, autoriza o contato e confirma no WhatsApp do negócio.")}
            {(orders.data ?? []).map((o) => {
              const wa = waNumber(o.customer_phone);
              const lines = (Array.isArray(o.items) ? o.items : []) as { name: string; qty: number; unit_price: number | null }[];
              return (
                <Card key={o.id} className="space-y-2 p-4">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {o.customer_name} <Badge>{catalogKindLabel(o.kind)}</Badge>
                    <Badge tone={o.status === "new" ? "warn" : "accent"}>{orderStatusLabel(o.status)}</Badge>
                    <span className="font-normal text-ink-soft">{formatDateTime(o.created_at)}</span>
                  </p>
                  <ul className="text-sm text-ink-soft">
                    {lines.map((l, idx) => (
                      <li key={idx}>{l.qty}× {l.name}{l.unit_price != null ? ` — ${formatBRL(l.unit_price * l.qty)}` : " — a consultar"}</li>
                    ))}
                  </ul>
                  <p className="text-sm">
                    {o.total != null ? <>Total: <strong>{formatBRL(o.total)}</strong></> : "Total a confirmar (item sem preço)."}
                    {o.notes ? ` · Obs.: ${o.notes}` : ""}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {statusForm(updateOrderStatus.bind(null, o.id), ORDER_STATUS, o.status)}
                    {wa && (
                      <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"
                        className="flex items-center gap-1 text-sm font-medium text-accent-dark hover:underline">
                        <MessageCircle size={14} /> WhatsApp do cliente
                      </a>
                    )}
                  </div>
                </Card>
              );
            })}
          </section>

          {/* 79 · Ordem de serviço */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">79 · Ordem de serviço (oficinas)</h2>
            <Card className="p-6"><ServiceOrderForm clients={formClients} defaultClient={defaultClient} /></Card>
            {(serviceOrders.data ?? []).length === 0 && empty("Nenhuma ordem de serviço aberta.")}
            {(serviceOrders.data ?? []).map((o) => {
              const trackUrl = `${origin}/os/${o.public_token}`;
              const wa = waNumber(o.customer_phone);
              return (
                <Card key={o.id} className="space-y-2 p-4">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {o.customer_name}
                    <Badge tone={o.status === "ready" ? "accent" : "neutral"}>{serviceOrderStatusLabel(o.status)}</Badge>
                    <span className="font-normal text-ink-soft">
                      {[o.equipment, o.plate_or_serial].filter(Boolean).join(" · ")}
                      {o.promised_date ? ` · prometido ${formatDate(o.promised_date)}` : ""}
                      {o.budget_amount != null ? ` · ${formatBRL(o.budget_amount)}` : ""}
                    </span>
                  </p>
                  {o.problem && <p className="text-sm text-ink-soft">Problema: {o.problem}</p>}
                  {o.diagnosis && <p className="text-sm text-ink-soft">Diagnóstico: {o.diagnosis}</p>}
                  <div className="flex flex-wrap items-center gap-3">
                    {statusForm(updateServiceOrderStatus.bind(null, o.id), SERVICE_ORDER_STATUS, o.status)}
                    <CopyTextButton text={trackUrl} label="Copiar link do cliente" />
                    {wa && (
                      <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`Olá, ${o.customer_name}! Acompanhe sua ordem de serviço aqui: ${trackUrl}`)}`}
                        target="_blank" rel="noreferrer"
                        className="flex items-center gap-1 text-sm font-medium text-accent-dark hover:underline">
                        <MessageCircle size={14} /> Enviar acompanhamento
                      </a>
                    )}
                    {deleteForm(deleteServiceOrder.bind(null, o.id), "Excluir")}
                  </div>
                </Card>
              );
            })}
          </section>

          {/* 80 · Ficha/prontuário */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">80 · Ficha/prontuário simples (clínicas e salões)</h2>
            <p className="text-sm text-ink-soft">Uso interno do negócio: não tem página pública e só quem tem login deste cliente (ou a equipe Garcia Digital) enxerga.</p>
            <Card className="p-6"><CustomerRecordForm clients={formClients} defaultClient={defaultClient} /></Card>
            {(records.data ?? []).length === 0 && empty("Nenhuma ficha cadastrada.")}
            {(records.data ?? []).map((r) => {
              const own = (entries ?? []).filter((e) => e.record_id === r.id);
              return (
                <Card key={r.id} className="space-y-3 p-4">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {r.customer_name} <Badge>{recordKindLabel(r.kind)}</Badge>
                    <span className="font-normal text-ink-soft">
                      {r.customer_phone ?? ""}
                      {r.last_visit_at ? ` · última visita ${formatDate(r.last_visit_at)}` : ""}
                      {r.next_return_at ? ` · retorno ${formatDate(r.next_return_at)}` : ""}
                    </span>
                  </p>
                  {r.alerts && <p className="rounded-md bg-warn-tint px-3 py-2 text-sm text-warn">Alertas: {r.alerts}</p>}
                  {r.preferences && <p className="text-sm text-ink-soft">Preferências: {r.preferences}</p>}
                  {r.notes && <p className="whitespace-pre-wrap text-sm text-ink-soft">{r.notes}</p>}
                  {own.length > 0 && (
                    <ul className="space-y-1 border-t border-line pt-2 text-sm text-ink-soft">
                      {own.map((e) => (
                        <li key={e.id}>
                          <strong className="text-ink">{formatDate(e.entry_date)}</strong>
                          {e.professional ? ` · ${e.professional}` : ""} — {e.summary}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="border-t border-line pt-3"><RecordEntryForm recordId={r.id} /></div>
                  {deleteForm(deleteCustomerRecord.bind(null, r.id), "Excluir ficha")}
                </Card>
              );
            })}
          </section>

          {/* 81 · Estoque */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">81 · Controle de estoque simples</h2>
            <Card className="p-6"><InventoryItemForm clients={formClients} defaultClient={defaultClient} /></Card>
            {(inventory.data ?? []).length === 0 && empty("Nenhum item em estoque.")}
            {(inventory.data ?? []).map((i) => {
              const low = Number(i.quantity) <= Number(i.min_quantity);
              return (
                <Card key={i.id} className="space-y-3 p-4">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {i.name}
                    {i.sku && <Badge>{i.sku}</Badge>}
                    <Badge tone={low ? "danger" : "accent"}>
                      {Number(i.quantity)} {i.unit}{low ? " · estoque baixo" : ""}
                    </Badge>
                    <span className="font-normal text-ink-soft">
                      mínimo {Number(i.min_quantity)} {i.unit}
                      {i.cost_amount != null ? ` · custo ${formatBRL(i.cost_amount)}` : ""}
                      {i.supplier ? ` · ${i.supplier}` : ""}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-start gap-4">
                    <InventoryAdjustForm itemId={i.id} />
                    {deleteForm(deleteInventoryItem.bind(null, i.id), "Excluir item")}
                  </div>
                </Card>
              );
            })}
            {(movements.data ?? []).length > 0 && (
              <Card className="p-4">
                <h3 className="mb-2 text-sm font-semibold">Movimentos recentes</h3>
                <ul className="space-y-1 text-sm text-ink-soft">
                  {(movements.data ?? []).map((m) => {
                    const itemName = (inventory.data ?? []).find((i) => i.id === m.item_id)?.name ?? "Item";
                    return (
                      <li key={m.id}>
                        {formatDateTime(m.created_at)} · {itemName}:{" "}
                        <strong className={Number(m.delta) > 0 ? "text-accent-dark" : "text-danger"}>
                          {Number(m.delta) > 0 ? "+" : ""}{Number(m.delta)}
                        </strong>
                        {m.reason ? ` · ${m.reason}` : ""}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
          </section>

          {/* 84 · Fidelidade */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">84 · Programa de fidelidade digital</h2>
            <Card className="p-6">
              <LoyaltyProgramForm clients={formClients} defaultClient={defaultClient} program={loyaltyProgram.data} />
            </Card>
            {(loyaltyCards.data ?? []).length === 0 && empty("Nenhum cartão ainda. O cliente final se cadastra na página pública de fidelidade (com consentimento) e guarda o cartão no celular.")}
            {(loyaltyCards.data ?? []).map((c) => {
              const required = (loyaltyProgram.data as { stamps_required: number } | null)?.stamps_required ?? 10;
              const cardUrl = `${origin}/fidelidade/${c.public_token}`;
              const wa = waNumber(c.customer_phone);
              return (
                <Card key={c.id} className="space-y-2 p-4">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {c.customer_name}
                    <Badge tone={c.stamps >= required ? "accent" : "neutral"}>
                      {c.stamps}/{required} carimbos{c.stamps >= required ? " · recompensa liberada" : ""}
                    </Badge>
                    <span className="font-normal text-ink-soft">
                      {c.customer_phone} · {c.rewards_redeemed} recompensa(s) resgatada(s)
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {(["stamp", "unstamp", "redeem"] as const).map((action) => (
                      <form key={action} action={updateLoyaltyCard.bind(null, c.id)}>
                        <input type="hidden" name="action" value={action} />
                        <Button type="submit" variant={action === "stamp" ? "primary" : "outline"}>
                          {action === "stamp" ? "Carimbar +1" : action === "unstamp" ? "Tirar carimbo" : "Resgatar recompensa"}
                        </Button>
                      </form>
                    ))}
                    <CopyTextButton text={cardUrl} label="Copiar cartão do cliente" />
                    {wa && (
                      <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`Olá, ${c.customer_name}! Seu cartão fidelidade está aqui: ${cardUrl}`)}`}
                        target="_blank" rel="noreferrer"
                        className="flex items-center gap-1 text-sm font-medium text-accent-dark hover:underline">
                        <MessageCircle size={14} /> Enviar cartão
                      </a>
                    )}
                    {deleteForm(deleteLoyaltyCard.bind(null, c.id), "Excluir cartão")}
                  </div>
                </Card>
              );
            })}
          </section>

          {/* 86 · Enquetes */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">86 · Enquete/votação</h2>
            <Card className="p-6"><PollForm clients={formClients} defaultClient={defaultClient} /></Card>
            {(polls.data ?? []).length === 0 && empty("Nenhuma enquete criada.")}
            {(polls.data ?? []).map((p) => {
              const options = (pollOptions ?? []).filter((o) => o.poll_id === p.id);
              const votes = (pollVotes ?? []).filter((v) => v.poll_id === p.id);
              return (
                <Card key={p.id} className="space-y-2 p-4">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {p.question}
                    <Badge tone={p.enabled ? "accent" : "warn"}>{p.enabled ? "Publicada" : "Oculta"}</Badge>
                    <span className="font-normal text-ink-soft">
                      {votes.length} voto(s){p.ends_at ? ` · encerra ${formatDateTime(p.ends_at)}` : ""}
                      {p.show_results ? " · resultado público" : " · resultado só interno"}
                    </span>
                  </p>
                  <ul className="text-sm text-ink-soft">
                    {options.map((o) => {
                      const n = votes.filter((v) => v.option_id === o.id).length;
                      const pct = votes.length ? Math.round((n / votes.length) * 100) : 0;
                      return <li key={o.id}>{o.label}: <strong className="text-ink">{n}</strong> ({pct}%)</li>;
                    })}
                  </ul>
                  <div className="flex flex-wrap items-center gap-3">
                    {toggleForm(togglePoll.bind(null, p.id), "enabled", p.enabled, "Publicada")}
                    {deleteForm(deletePoll.bind(null, p.id), "Excluir enquete")}
                  </div>
                </Card>
              );
            })}
          </section>

          {/* 88 · Lista de presentes */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">88 · Lista de presentes/eventos</h2>
            <Card className="p-6"><GiftListForm clients={formClients} defaultClient={defaultClient} /></Card>
            {(giftLists.data ?? []).length === 0 && empty("Nenhuma lista criada.")}
            {(giftLists.data ?? []).map((l) => {
              const listItems = (giftItems ?? []).filter((i) => i.list_id === l.id);
              return (
                <Card key={l.id} className="space-y-3 p-4">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {l.title}
                    <Badge tone={l.enabled ? "accent" : "warn"}>{l.enabled ? "Publicada" : "Oculta"}</Badge>
                    <span className="font-normal text-ink-soft">
                      {l.event_date ? `evento ${formatDate(l.event_date)}` : ""}
                    </span>
                  </p>
                  {l.message && <p className="text-sm text-ink-soft">{l.message}</p>}
                  <ul className="space-y-2">
                    {listItems.map((i) => {
                      const reservations = (giftReservations ?? []).filter((r) => r.item_id === i.id);
                      const active = reservations.filter((r) => r.status !== "cancelled").length;
                      return (
                        <li key={i.id} className="border-t border-line pt-2 text-sm">
                          <p className="flex flex-wrap items-center gap-2 font-medium">
                            {i.name}
                            <Badge tone={active >= i.desired_quantity ? "accent" : "neutral"}>
                              {active}/{i.desired_quantity} reservado(s)
                            </Badge>
                            <span className="font-normal text-ink-soft">
                              {i.price != null ? formatBRL(i.price) : ""}
                              {i.description ? ` · ${i.description}` : ""}
                            </span>
                            {deleteForm(deleteGiftItem.bind(null, i.id), "Excluir")}
                          </p>
                          {reservations.map((r) => (
                            <div key={r.id} className="mt-1 flex flex-wrap items-center gap-3 pl-2 text-ink-soft">
                              <span>
                                {r.guest_name} · {r.guest_phone}
                                {r.message ? ` · “${r.message}”` : ""} · {giftReservationStatusLabel(r.status)}
                              </span>
                              {statusForm(updateGiftReservation.bind(null, r.id), GIFT_RESERVATION_STATUS, r.status)}
                            </div>
                          ))}
                        </li>
                      );
                    })}
                  </ul>
                  <div className="border-t border-line pt-3"><GiftItemForm listId={l.id} /></div>
                  <div className="flex flex-wrap items-center gap-3">
                    {toggleForm(toggleGiftList.bind(null, l.id), "enabled", l.enabled, "Publicada")}
                    {deleteForm(deleteGiftList.bind(null, l.id), "Excluir lista")}
                  </div>
                </Card>
              );
            })}
          </section>

          <p className="text-xs text-ink-mute">
            Tela: {basePath}. Itens 83, 85, 87 e 89 ficaram fora deste lote por decisão do Pablo
            e não foram implementados.
          </p>
        </>
      )}
    </div>
  );
}
