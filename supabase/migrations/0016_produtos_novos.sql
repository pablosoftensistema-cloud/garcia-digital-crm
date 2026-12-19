-- Lote 6 — Produtos novos para vender (itens 76–82, 84, 86, 88 e 90).
-- 76 Fabrisia por cliente · 77 cardápio digital · 78 catálogo digital ·
-- 79 ordem de serviço · 80 ficha/prontuário simples · 81 estoque simples ·
-- 82 promoções relâmpago · 84 fidelidade digital · 86 enquetes ·
-- 88 lista de presentes/eventos · 90 multilíngue (estrutura na aplicação).
-- Fora deste lote, por decisão do Pablo: 83, 85, 87 e 89.
--
-- Regra central: cada produto pertence a UM cliente da Garcia Digital
-- (client_id). A equipe gerencia tudo; o cliente logado no portal só
-- enxerga/altera os próprios dados (my_client_id()). As páginas públicas
-- leem apenas pelas funções security definer no fim deste arquivo, que
-- devolvem somente o que foi publicado (flags *_enabled + itens ativos)
-- e nunca expõem ficha, estoque interno, votos ou dados de outro cliente.
-- A mensalidade da Fabrisia do cliente (76) é só configuração: nada aqui
-- cobra, gera cobrança ou movimenta o financeiro.

-- ───────── Configuração pública por cliente (76–78, 82, 84, 86, 88) ─────────
-- Um endereço público por negócio: /negocio/<slug> (+ subpáginas).
create table if not exists client_product_configs (
  client_id          uuid primary key references clients(id) on delete cascade,
  slug               text not null
                     check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 60
                            and slug not in ('garcia-digital','apresentacao','demonstracao','cartao',
                                             'agendar','portal','login','dashboard','contato','checklist','feira')),
  business_name      text not null check (length(trim(business_name)) between 2 and 120),
  whatsapp_phone     text,
  greeting           text,   -- saudação pública da página/Fabrisia do cliente
  services_text      text,   -- serviços do negócio (texto público, um por linha)
  knowledge_text     text,   -- base pública da Fabrisia do cliente (só informação pública!)
  hours_text         text,   -- horário de atendimento (texto público)
  assistant_enabled  boolean not null default false,  -- 76
  menu_enabled       boolean not null default false,  -- 77
  catalog_enabled    boolean not null default false,  -- 78
  promo_enabled      boolean not null default false,  -- 82
  loyalty_enabled    boolean not null default false,  -- 84
  polls_enabled      boolean not null default false,  -- 86
  gifts_enabled      boolean not null default false,  -- 88
  -- 76: mensalidade combinada, apenas registrada como configuração.
  assistant_monthly_fee numeric(12,2) check (assistant_monthly_fee is null or assistant_monthly_fee >= 0),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create unique index if not exists client_product_configs_slug_key
  on client_product_configs (lower(slug));
drop trigger if exists client_product_configs_updated on client_product_configs;
create trigger client_product_configs_updated before update on client_product_configs
  for each row execute function set_updated_at();

-- O cliente do portal pode editar os textos do próprio negócio, mas não
-- troca o endereço, não liga/desliga produto vendido e não mexe na
-- mensalidade configurada — isso é da equipe Garcia Digital.
create or replace function protect_client_product_config() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() then
    if new.client_id is distinct from old.client_id
       or new.slug is distinct from old.slug
       or new.assistant_monthly_fee is distinct from old.assistant_monthly_fee
       or new.assistant_enabled is distinct from old.assistant_enabled
       or new.menu_enabled is distinct from old.menu_enabled
       or new.catalog_enabled is distinct from old.catalog_enabled
       or new.promo_enabled is distinct from old.promo_enabled
       or new.loyalty_enabled is distinct from old.loyalty_enabled
       or new.polls_enabled is distinct from old.polls_enabled
       or new.gifts_enabled is distinct from old.gifts_enabled then
      raise exception 'Endereço, produtos ativos e mensalidade são configurados pela Garcia Digital.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists client_product_configs_protect on client_product_configs;
create trigger client_product_configs_protect before update on client_product_configs
  for each row execute function protect_client_product_config();

-- ───────── Itens públicos: cardápio (77), catálogo (78), promoção (82) ─────────
-- Preço nulo = "consultar" (nunca inventar preço). Promoção tem janela
-- starts_at/ends_at e preço promocional opcional.
create table if not exists client_catalog_items (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references clients(id) on delete cascade,
  kind           text not null check (kind in ('menu', 'catalog', 'promo')),
  category       text,
  name           text not null check (length(trim(name)) between 1 and 160),
  description    text,
  price          numeric(12,2) check (price is null or price >= 0),
  promo_price    numeric(12,2) check (promo_price is null or promo_price >= 0),
  image_url      text check (image_url is null or image_url like 'https://%'),
  available      boolean not null default true,
  stock_quantity int check (stock_quantity is null or stock_quantity >= 0),
  starts_at      timestamptz,
  ends_at        timestamptz,
  position       int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create index if not exists client_catalog_items_idx
  on client_catalog_items (client_id, kind, available, position);
drop trigger if exists client_catalog_items_updated on client_catalog_items;
create trigger client_catalog_items_updated before update on client_catalog_items
  for each row execute function set_updated_at();

-- Pedidos do cardápio/catálogo/promoção: registrados com consentimento e
-- confirmados no WhatsApp do negócio (o envio é do visitante, sem custo).
create table if not exists client_orders (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references clients(id) on delete cascade,
  kind           text not null check (kind in ('menu', 'catalog', 'promo')),
  customer_name  text not null,
  customer_phone text not null,
  items          jsonb not null,  -- [{id,name,qty,unit_price}] com preço do banco
  total          numeric(12,2),   -- null quando algum item é "consultar"
  notes          text,
  consent        boolean not null check (consent),
  status         text not null default 'new'
                 check (status in ('new', 'confirmed', 'done', 'cancelled')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists client_orders_idx on client_orders (client_id, status, created_at desc);
drop trigger if exists client_orders_updated on client_orders;
create trigger client_orders_updated before update on client_orders
  for each row execute function set_updated_at();

-- ───────── 79 · Ordem de serviço (oficinas e assistências) ─────────
-- public_token: link de acompanhamento sem login para o cliente final,
-- mostrando só a situação da própria ordem.
create table if not exists client_service_orders (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references clients(id) on delete cascade,
  customer_name  text not null,
  customer_phone text,
  equipment      text,  -- veículo/equipamento
  plate_or_serial text,
  problem        text,
  diagnosis      text,
  budget_amount  numeric(12,2) check (budget_amount is null or budget_amount >= 0),
  status         text not null default 'received'
                 check (status in ('received', 'diagnosing', 'waiting_approval',
                                   'in_progress', 'ready', 'delivered', 'cancelled')),
  promised_date  date,
  internal_notes text,  -- nunca aparece no link público
  public_token   uuid not null unique default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists client_service_orders_idx
  on client_service_orders (client_id, status, created_at desc);
drop trigger if exists client_service_orders_updated on client_service_orders;
create trigger client_service_orders_updated before update on client_service_orders
  for each row execute function set_updated_at();

-- ───────── 80 · Ficha/prontuário simples (clínicas e salões) ─────────
-- Dado interno e sensível do negócio: nunca tem página pública.
create table if not exists client_customer_records (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references clients(id) on delete cascade,
  customer_name  text not null,
  customer_phone text,
  birth_date     date,
  kind           text not null default 'other' check (kind in ('clinic', 'salon', 'other')),
  alerts         text,  -- alergias, cuidados, contraindicações
  preferences    text,
  notes          text,
  last_visit_at  date,
  next_return_at date,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists client_customer_records_idx
  on client_customer_records (client_id, lower(customer_name));
drop trigger if exists client_customer_records_updated on client_customer_records;
create trigger client_customer_records_updated before update on client_customer_records
  for each row execute function set_updated_at();

create table if not exists client_record_entries (
  id           uuid primary key default gen_random_uuid(),
  record_id    uuid not null references client_customer_records(id) on delete cascade,
  entry_date   date not null default current_date,
  professional text,
  summary      text not null check (length(trim(summary)) between 1 and 2000),
  created_at   timestamptz not null default now()
);
create index if not exists client_record_entries_idx
  on client_record_entries (record_id, entry_date desc, created_at desc);

-- ───────── 81 · Controle de estoque simples ─────────
create table if not exists client_inventory_items (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references clients(id) on delete cascade,
  sku           text,
  name          text not null check (length(trim(name)) between 1 and 160),
  unit          text not null default 'un',
  quantity      numeric(12,3) not null default 0 check (quantity >= 0),
  min_quantity  numeric(12,3) not null default 0 check (min_quantity >= 0),
  cost_amount   numeric(12,2) check (cost_amount is null or cost_amount >= 0),
  supplier      text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists client_inventory_items_idx
  on client_inventory_items (client_id, lower(name));
create unique index if not exists client_inventory_sku_key
  on client_inventory_items (client_id, lower(sku)) where sku is not null and trim(sku) <> '';
drop trigger if exists client_inventory_items_updated on client_inventory_items;
create trigger client_inventory_items_updated before update on client_inventory_items
  for each row execute function set_updated_at();

create table if not exists client_inventory_movements (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references client_inventory_items(id) on delete cascade,
  delta      numeric(12,3) not null check (delta <> 0),
  reason     text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists client_inventory_movements_idx
  on client_inventory_movements (item_id, created_at desc);

-- Quantidade só muda pela função de ajuste (que registra o movimento),
-- nunca por edição direta da linha.
create or replace function protect_inventory_quantity() returns trigger
language plpgsql as $$
begin
  if new.quantity is distinct from old.quantity
     and coalesce(current_setting('app.inventory_adjust', true), '') <> '1' then
    raise exception 'Use o ajuste de estoque para mudar a quantidade (fica registrado).';
  end if;
  return new;
end $$;
drop trigger if exists client_inventory_protect_qty on client_inventory_items;
create trigger client_inventory_protect_qty before update on client_inventory_items
  for each row execute function protect_inventory_quantity();

-- ───────── 84 · Programa de fidelidade digital (carimbo no celular) ─────────
create table if not exists client_loyalty_programs (
  client_id       uuid primary key references clients(id) on delete cascade,
  title           text not null default 'Cartão fidelidade',
  stamps_required int not null default 10 check (stamps_required between 2 and 60),
  reward_text     text,  -- recompensa escrita pelo negócio; nada é prometido sem cadastro
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
drop trigger if exists client_loyalty_programs_updated on client_loyalty_programs;
create trigger client_loyalty_programs_updated before update on client_loyalty_programs
  for each row execute function set_updated_at();

create table if not exists client_loyalty_cards (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null references clients(id) on delete cascade,
  customer_name   text not null,
  customer_phone  text not null,
  phone_digits    text not null,
  stamps          int not null default 0 check (stamps >= 0),
  rewards_redeemed int not null default 0 check (rewards_redeemed >= 0),
  consent         boolean not null check (consent),
  public_token    uuid not null unique default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (client_id, phone_digits)
);
create index if not exists client_loyalty_cards_idx on client_loyalty_cards (client_id, created_at desc);
drop trigger if exists client_loyalty_cards_updated on client_loyalty_cards;
create trigger client_loyalty_cards_updated before update on client_loyalty_cards
  for each row execute function set_updated_at();

-- ───────── 86 · Enquete/votação para os clientes do cliente ─────────
create table if not exists client_polls (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references clients(id) on delete cascade,
  question     text not null check (length(trim(question)) between 3 and 300),
  enabled      boolean not null default true,
  show_results boolean not null default true,
  ends_at      timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists client_polls_idx on client_polls (client_id, enabled, created_at desc);
drop trigger if exists client_polls_updated on client_polls;
create trigger client_polls_updated before update on client_polls
  for each row execute function set_updated_at();

create table if not exists client_poll_options (
  id        uuid primary key default gen_random_uuid(),
  poll_id   uuid not null references client_polls(id) on delete cascade,
  label     text not null check (length(trim(label)) between 1 and 160),
  position  int not null default 0
);
create index if not exists client_poll_options_idx on client_poll_options (poll_id, position);

create table if not exists client_poll_votes (
  id           uuid primary key default gen_random_uuid(),
  poll_id      uuid not null references client_polls(id) on delete cascade,
  option_id    uuid not null references client_poll_options(id) on delete cascade,
  voter_name   text not null,
  voter_phone  text not null,
  phone_digits text not null,
  consent      boolean not null check (consent),
  created_at   timestamptz not null default now(),
  unique (poll_id, phone_digits)  -- um voto por telefone em cada enquete
);
create index if not exists client_poll_votes_idx on client_poll_votes (poll_id, option_id);

-- ───────── 88 · Lista de presentes/eventos ─────────
create table if not exists client_gift_lists (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references clients(id) on delete cascade,
  title       text not null check (length(trim(title)) between 2 and 160),
  event_date  date,
  message     text,
  enabled     boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists client_gift_lists_idx on client_gift_lists (client_id, enabled, created_at desc);
drop trigger if exists client_gift_lists_updated on client_gift_lists;
create trigger client_gift_lists_updated before update on client_gift_lists
  for each row execute function set_updated_at();

create table if not exists client_gift_items (
  id               uuid primary key default gen_random_uuid(),
  list_id          uuid not null references client_gift_lists(id) on delete cascade,
  name             text not null check (length(trim(name)) between 1 and 160),
  description      text,
  price            numeric(12,2) check (price is null or price >= 0),
  desired_quantity int not null default 1 check (desired_quantity between 1 and 999),
  available        boolean not null default true,
  position         int not null default 0,
  created_at       timestamptz not null default now()
);
create index if not exists client_gift_items_idx on client_gift_items (list_id, position);

create table if not exists client_gift_reservations (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null references client_gift_items(id) on delete cascade,
  guest_name   text not null,
  guest_phone  text not null,
  phone_digits text not null,
  message      text,
  consent      boolean not null check (consent),
  status       text not null default 'reserved'
               check (status in ('reserved', 'delivered', 'cancelled')),
  created_at   timestamptz not null default now(),
  unique (item_id, phone_digits)
);
create index if not exists client_gift_reservations_idx on client_gift_reservations (item_id, status);


-- Pedido/reserva públicos: o dono só muda a situação; itens, total e
-- dados de quem pediu/reservou não são editáveis pelo portal.
create or replace function protect_client_order() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() then
    if new.client_id is distinct from old.client_id or new.kind is distinct from old.kind
       or new.customer_name is distinct from old.customer_name
       or new.customer_phone is distinct from old.customer_phone
       or new.items is distinct from old.items or new.total is distinct from old.total
       or new.notes is distinct from old.notes or new.consent is distinct from old.consent then
      raise exception 'Pedido público: só a situação pode ser alterada.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists client_orders_protect on client_orders;
create trigger client_orders_protect before update on client_orders
  for each row execute function protect_client_order();

create or replace function protect_gift_reservation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() then
    if new.item_id is distinct from old.item_id
       or new.guest_name is distinct from old.guest_name
       or new.guest_phone is distinct from old.guest_phone
       or new.phone_digits is distinct from old.phone_digits
       or new.message is distinct from old.message
       or new.consent is distinct from old.consent then
      raise exception 'Reserva de presente: só a situação pode ser alterada.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists client_gift_reservations_protect on client_gift_reservations;
create trigger client_gift_reservations_protect before update on client_gift_reservations
  for each row execute function protect_gift_reservation();

-- ═════════ Segurança (RLS): equipe ou o próprio cliente, nunca outro ═════════
alter table client_product_configs     enable row level security;
alter table client_catalog_items       enable row level security;
alter table client_orders              enable row level security;
alter table client_service_orders      enable row level security;
alter table client_customer_records    enable row level security;
alter table client_record_entries      enable row level security;
alter table client_inventory_items     enable row level security;
alter table client_inventory_movements enable row level security;
alter table client_loyalty_programs    enable row level security;
alter table client_loyalty_cards       enable row level security;
alter table client_polls               enable row level security;
alter table client_poll_options        enable row level security;
alter table client_poll_votes          enable row level security;
alter table client_gift_lists          enable row level security;
alter table client_gift_items          enable row level security;
alter table client_gift_reservations   enable row level security;

-- Configuração: equipe tudo; cliente lê e edita os textos do próprio
-- negócio (trigger acima protege slug, flags e mensalidade).
drop policy if exists cp_config_staff on client_product_configs;
create policy cp_config_staff on client_product_configs for all
  using (is_staff()) with check (is_staff());
drop policy if exists cp_config_client_select on client_product_configs;
create policy cp_config_client_select on client_product_configs for select
  using (client_id = my_client_id());
drop policy if exists cp_config_client_update on client_product_configs;
create policy cp_config_client_update on client_product_configs for update
  using (client_id = my_client_id()) with check (client_id = my_client_id());

-- Tabelas internas diretas (client_id): equipe ou dono.
do $$
declare t text;
begin
  foreach t in array array[
    'client_catalog_items','client_service_orders','client_customer_records',
    'client_inventory_items','client_loyalty_programs','client_loyalty_cards',
    'client_polls','client_gift_lists'
  ] loop
    execute format('drop policy if exists %I on %I', t || '_owner', t);
    execute format(
      'create policy %I on %I for all using (is_staff() or client_id = my_client_id()) '
      'with check (is_staff() or client_id = my_client_id())', t || '_owner', t);
  end loop;
end $$;

-- Pedidos: nascem só pela função pública; equipe/dono leem e atualizam a
-- situação. Sem insert direto (preço/total vêm do banco na função).
drop policy if exists cp_orders_select on client_orders;
create policy cp_orders_select on client_orders for select
  using (is_staff() or client_id = my_client_id());
drop policy if exists cp_orders_update on client_orders;
create policy cp_orders_update on client_orders for update
  using (is_staff() or client_id = my_client_id())
  with check (is_staff() or client_id = my_client_id());
drop policy if exists cp_orders_delete on client_orders;
create policy cp_orders_delete on client_orders for delete using (is_admin());

-- Tabelas filhas: acesso pelo dono do registro pai.
drop policy if exists cp_record_entries_owner on client_record_entries;
create policy cp_record_entries_owner on client_record_entries for all
  using (is_staff() or exists (select 1 from client_customer_records r
         where r.id = record_id and r.client_id = my_client_id()))
  with check (is_staff() or exists (select 1 from client_customer_records r
         where r.id = record_id and r.client_id = my_client_id()));

drop policy if exists cp_inventory_movements_select on client_inventory_movements;
create policy cp_inventory_movements_select on client_inventory_movements for select
  using (is_staff() or exists (select 1 from client_inventory_items i
         where i.id = item_id and i.client_id = my_client_id()));

drop policy if exists cp_poll_options_owner on client_poll_options;
create policy cp_poll_options_owner on client_poll_options for all
  using (is_staff() or exists (select 1 from client_polls p
         where p.id = poll_id and p.client_id = my_client_id()))
  with check (is_staff() or exists (select 1 from client_polls p
         where p.id = poll_id and p.client_id = my_client_id()));

-- Votos: só leitura interna (equipe/dono); voto nasce pela função pública.
drop policy if exists cp_poll_votes_select on client_poll_votes;
create policy cp_poll_votes_select on client_poll_votes for select
  using (is_staff() or exists (select 1 from client_polls p
         where p.id = poll_id and p.client_id = my_client_id()));

drop policy if exists cp_gift_items_owner on client_gift_items;
create policy cp_gift_items_owner on client_gift_items for all
  using (is_staff() or exists (select 1 from client_gift_lists l
         where l.id = list_id and l.client_id = my_client_id()))
  with check (is_staff() or exists (select 1 from client_gift_lists l
         where l.id = list_id and l.client_id = my_client_id()));

drop policy if exists cp_gift_reservations_select on client_gift_reservations;
create policy cp_gift_reservations_select on client_gift_reservations for select
  using (is_staff() or exists (select 1 from client_gift_items i
         join client_gift_lists l on l.id = i.list_id
         where i.id = item_id and l.client_id = my_client_id()));
drop policy if exists cp_gift_reservations_update on client_gift_reservations;
create policy cp_gift_reservations_update on client_gift_reservations for update
  using (is_staff() or exists (select 1 from client_gift_items i
         join client_gift_lists l on l.id = i.list_id
         where i.id = item_id and l.client_id = my_client_id()))
  with check (is_staff() or exists (select 1 from client_gift_items i
         join client_gift_lists l on l.id = i.list_id
         where i.id = item_id and l.client_id = my_client_id()));

-- ═════════ Funções públicas (security definer, escopo fechado) ═════════
-- Ajudante interno: configuração publicada de um slug, ou null.
create or replace function cp_public_config(p_slug text)
returns client_product_configs
language plpgsql stable security definer set search_path = public as $$
declare cfg client_product_configs;
begin
  select c.* into cfg
    from client_product_configs c
    join clients cl on cl.id = c.client_id and cl.status = 'active'
   where lower(c.slug) = lower(trim(coalesce(p_slug, '')));
  if not found then return null; end if;
  return cfg;
end $$;
revoke execute on function cp_public_config(text) from public;

-- Itens públicos de um tipo (promoção respeita a janela).
create or replace function cp_public_items(p_client uuid, p_kind text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', i.id, 'category', i.category, 'name', i.name,
           'description', i.description, 'price', i.price,
           'promo_price', i.promo_price, 'image_url', i.image_url,
           'stock_quantity', i.stock_quantity,
           'starts_at', i.starts_at, 'ends_at', i.ends_at)
           order by i.position, i.created_at), '[]'::jsonb)
    from client_catalog_items i
   where i.client_id = p_client and i.kind = p_kind and i.available
     and (p_kind <> 'promo' or (
           (i.starts_at is null or i.starts_at <= now())
       and (i.ends_at is null or i.ends_at > now())));
$$;
revoke execute on function cp_public_items(uuid, text) from public;

-- Página pública do negócio: só as seções ligadas para aquele cliente.
create or replace function public_business_page(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cfg client_product_configs;
begin
  cfg := cp_public_config(p_slug);
  if cfg is null then return null; end if;
  if not (cfg.assistant_enabled or cfg.menu_enabled or cfg.catalog_enabled
          or cfg.promo_enabled or cfg.loyalty_enabled or cfg.polls_enabled
          or cfg.gifts_enabled) then
    return null;
  end if;
  return jsonb_build_object(
    'slug', cfg.slug,
    'business_name', cfg.business_name,
    'whatsapp_phone', cfg.whatsapp_phone,
    'greeting', cfg.greeting,
    'services_text', cfg.services_text,
    'hours_text', cfg.hours_text,
    'assistant_enabled', cfg.assistant_enabled,
    'menu_enabled', cfg.menu_enabled,
    'catalog_enabled', cfg.catalog_enabled,
    'promo_enabled', cfg.promo_enabled,
    'loyalty_enabled', cfg.loyalty_enabled,
    'polls_enabled', cfg.polls_enabled,
    'gifts_enabled', cfg.gifts_enabled,
    'menu_items', case when cfg.menu_enabled then cp_public_items(cfg.client_id, 'menu') else '[]'::jsonb end,
    'catalog_items', case when cfg.catalog_enabled then cp_public_items(cfg.client_id, 'catalog') else '[]'::jsonb end,
    'promo_items', case when cfg.promo_enabled then cp_public_items(cfg.client_id, 'promo') else '[]'::jsonb end,
    'loyalty', case when cfg.loyalty_enabled then (
        select jsonb_build_object('title', title, 'stamps_required', stamps_required,
                                  'reward_text', reward_text)
          from client_loyalty_programs where client_id = cfg.client_id)
      else null end,
    'polls', case when cfg.polls_enabled then coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id', p.id, 'question', p.question, 'ends_at', p.ends_at,
                 'show_results', p.show_results,
                 'options', coalesce((
                   select jsonb_agg(jsonb_build_object(
                            'id', o.id, 'label', o.label,
                            'votes', case when p.show_results then
                              (select count(*) from client_poll_votes v where v.option_id = o.id)
                            else null end)
                            order by o.position, o.label)
                     from client_poll_options o where o.poll_id = p.id), '[]'::jsonb))
                 order by p.created_at desc)
          from client_polls p
         where p.client_id = cfg.client_id and p.enabled
           and (p.ends_at is null or p.ends_at > now())), '[]'::jsonb)
      else '[]'::jsonb end,
    'gift_lists', case when cfg.gifts_enabled then coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id', l.id, 'title', l.title, 'event_date', l.event_date,
                 'message', l.message,
                 'items', coalesce((
                   select jsonb_agg(jsonb_build_object(
                            'id', i.id, 'name', i.name, 'description', i.description,
                            'price', i.price, 'desired_quantity', i.desired_quantity,
                            'reserved_quantity', (select count(*) from client_gift_reservations r
                                                   where r.item_id = i.id and r.status <> 'cancelled'))
                            order by i.position, i.created_at)
                     from client_gift_items i where i.list_id = l.id and i.available), '[]'::jsonb))
                 order by l.created_at desc)
          from client_gift_lists l
         where l.client_id = cfg.client_id and l.enabled), '[]'::jsonb)
      else '[]'::jsonb end
  );
end $$;

-- Base da Fabrisia do cliente (76): textos públicos + itens publicados.
-- A mensalidade NUNCA entra aqui.
create or replace function public_business_assistant(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cfg client_product_configs;
begin
  cfg := cp_public_config(p_slug);
  if cfg is null or not cfg.assistant_enabled then return null; end if;
  return jsonb_build_object(
    'business_name', cfg.business_name,
    'whatsapp_phone', cfg.whatsapp_phone,
    'greeting', cfg.greeting,
    'services_text', cfg.services_text,
    'knowledge_text', cfg.knowledge_text,
    'hours_text', cfg.hours_text,
    'menu_items', case when cfg.menu_enabled then cp_public_items(cfg.client_id, 'menu') else '[]'::jsonb end,
    'catalog_items', case when cfg.catalog_enabled then cp_public_items(cfg.client_id, 'catalog') else '[]'::jsonb end,
    'promo_items', case when cfg.promo_enabled then cp_public_items(cfg.client_id, 'promo') else '[]'::jsonb end
  );
end $$;

-- Pedido público (77/78/82): preço e estoque conferidos no banco.
create or replace function submit_business_order(
  p_slug text, p_kind text, p_name text, p_phone text,
  p_items jsonb, p_notes text, p_consent boolean, p_hp text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cfg client_product_configs; v_items jsonb := '[]'::jsonb;
  v_total numeric := 0; v_unpriced boolean := false; v_order uuid;
  rec record; v_item client_catalog_items; v_price numeric;
begin
  if coalesce(p_hp, '') <> '' then return jsonb_build_object('ok', true); end if;
  cfg := cp_public_config(p_slug);
  if cfg is null or p_consent is not true then return null; end if;
  if p_kind not in ('menu', 'catalog', 'promo') then return null; end if;
  if (p_kind = 'menu' and not cfg.menu_enabled)
     or (p_kind = 'catalog' and not cfg.catalog_enabled)
     or (p_kind = 'promo' and not cfg.promo_enabled) then return null; end if;
  if length(trim(coalesce(p_name, ''))) < 2
     or length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 10 then return null; end if;
  if jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then return null; end if;

  for rec in
    select (e->>'id')::uuid as id,
           least(greatest(coalesce((e->>'qty')::int, 0), 0), 99) as qty
      from jsonb_array_elements(p_items) e
  loop
    if rec.qty < 1 then return null; end if;
    select * into v_item from client_catalog_items
     where id = rec.id and client_id = cfg.client_id and kind = p_kind and available
       and (p_kind <> 'promo' or ((starts_at is null or starts_at <= now())
                                  and (ends_at is null or ends_at > now())))
     for update;
    if not found then return null; end if;
    if v_item.stock_quantity is not null and v_item.stock_quantity < rec.qty then return null; end if;
    v_price := coalesce(v_item.promo_price, v_item.price);
    if v_price is null then v_unpriced := true;
    else v_total := v_total + v_price * rec.qty; end if;
    v_items := v_items || jsonb_build_object(
      'id', v_item.id, 'name', v_item.name, 'qty', rec.qty, 'unit_price', v_price);
    if v_item.stock_quantity is not null then
      update client_catalog_items set stock_quantity = stock_quantity - rec.qty
       where id = v_item.id;
    end if;
  end loop;

  insert into client_orders (client_id, kind, customer_name, customer_phone,
                             items, total, notes, consent)
  values (cfg.client_id, p_kind, left(trim(p_name), 120), left(trim(p_phone), 40),
          v_items, case when v_unpriced then null else v_total end,
          nullif(left(trim(coalesce(p_notes, '')), 600), ''), true)
  returning id into v_order;

  return jsonb_build_object(
    'ok', true, 'order_id', v_order, 'items', v_items,
    'total', case when v_unpriced then null else v_total end,
    'business_name', cfg.business_name, 'whatsapp_phone', cfg.whatsapp_phone);
exception when others then
  return null;
end $$;

-- Voto público (86): um por telefone, com consentimento.
create or replace function submit_poll_vote(
  p_slug text, p_poll uuid, p_option uuid, p_name text, p_phone text,
  p_consent boolean, p_hp text
) returns boolean
language plpgsql security definer set search_path = public as $$
declare cfg client_product_configs; v_digits text;
begin
  if coalesce(p_hp, '') <> '' then return true; end if;
  cfg := cp_public_config(p_slug);
  if cfg is null or not cfg.polls_enabled or p_consent is not true then return false; end if;
  v_digits := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(trim(coalesce(p_name, ''))) < 2 or length(v_digits) < 10 then return false; end if;
  if not exists (select 1 from client_polls p
                  join client_poll_options o on o.poll_id = p.id
                 where p.id = p_poll and o.id = p_option
                   and p.client_id = cfg.client_id and p.enabled
                   and (p.ends_at is null or p.ends_at > now())) then
    return false;
  end if;
  insert into client_poll_votes (poll_id, option_id, voter_name, voter_phone, phone_digits, consent)
  values (p_poll, p_option, left(trim(p_name), 120), left(trim(p_phone), 40), v_digits, true)
  on conflict (poll_id, phone_digits) do nothing;
  return found;
end $$;

-- Reserva de presente (88): respeita a quantidade desejada.
create or replace function reserve_gift_item(
  p_slug text, p_item uuid, p_name text, p_phone text, p_message text,
  p_consent boolean, p_hp text
) returns boolean
language plpgsql security definer set search_path = public as $$
declare cfg client_product_configs; v_digits text; v_item client_gift_items; v_reserved int;
begin
  if coalesce(p_hp, '') <> '' then return true; end if;
  cfg := cp_public_config(p_slug);
  if cfg is null or not cfg.gifts_enabled or p_consent is not true then return false; end if;
  v_digits := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(trim(coalesce(p_name, ''))) < 2 or length(v_digits) < 10 then return false; end if;
  select i.* into v_item
    from client_gift_items i
    join client_gift_lists l on l.id = i.list_id
   where i.id = p_item and i.available and l.enabled and l.client_id = cfg.client_id
   for update of i;
  if not found then return false; end if;
  select count(*) into v_reserved from client_gift_reservations
   where item_id = p_item and status <> 'cancelled';
  if v_reserved >= v_item.desired_quantity then return false; end if;
  insert into client_gift_reservations (item_id, guest_name, guest_phone, phone_digits, message, consent)
  values (p_item, left(trim(p_name), 120), left(trim(p_phone), 40), v_digits,
          nullif(left(trim(coalesce(p_message, '')), 600), ''), true)
  on conflict (item_id, phone_digits) do nothing;
  return found;
end $$;

-- Cartão fidelidade (84): cadastro público com consentimento devolve o
-- link do cartão (token). Telefone já cadastrado não devolve o token de
-- novo (quem souber o telefone não ganha o cartão): peça no balcão.
create or replace function enroll_loyalty_card(
  p_slug text, p_name text, p_phone text, p_consent boolean, p_hp text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cfg client_product_configs; v_digits text; v_token uuid;
begin
  if coalesce(p_hp, '') <> '' then return jsonb_build_object('ok', true); end if;
  cfg := cp_public_config(p_slug);
  if cfg is null or not cfg.loyalty_enabled or p_consent is not true then return null; end if;
  if not exists (select 1 from client_loyalty_programs where client_id = cfg.client_id) then
    return null;
  end if;
  v_digits := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(trim(coalesce(p_name, ''))) < 2 or length(v_digits) < 10 then return null; end if;
  insert into client_loyalty_cards (client_id, customer_name, customer_phone, phone_digits, consent)
  values (cfg.client_id, left(trim(p_name), 120), left(trim(p_phone), 40), v_digits, true)
  on conflict (client_id, phone_digits) do nothing
  returning public_token into v_token;
  if v_token is null then return jsonb_build_object('ok', false, 'already', true); end if;
  return jsonb_build_object('ok', true, 'token', v_token);
end $$;

-- Acompanhamento da ordem de serviço pelo token (79), sem dados internos.
create or replace function public_service_order(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
           'business_name', coalesce(cfg.business_name, cl.name),
           'customer_name', o.customer_name, 'equipment', o.equipment,
           'plate_or_serial', o.plate_or_serial, 'problem', o.problem,
           'diagnosis', o.diagnosis, 'budget_amount', o.budget_amount,
           'status', o.status, 'promised_date', o.promised_date,
           'updated_at', o.updated_at)
    from client_service_orders o
    join clients cl on cl.id = o.client_id
    left join client_product_configs cfg on cfg.client_id = o.client_id
   where o.public_token = p_token;
$$;

-- Cartão fidelidade pelo token (84): carimbos no celular do cliente final.
create or replace function public_loyalty_card(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
           'business_name', coalesce(cfg.business_name, cl.name),
           'customer_name', c.customer_name, 'stamps', c.stamps,
           'rewards_redeemed', c.rewards_redeemed,
           'title', p.title, 'stamps_required', p.stamps_required,
           'reward_text', p.reward_text)
    from client_loyalty_cards c
    join clients cl on cl.id = c.client_id
    join client_loyalty_programs p on p.client_id = c.client_id
    left join client_product_configs cfg on cfg.client_id = c.client_id
   where c.public_token = p_token;
$$;

-- Ajuste de estoque (81): equipe ou dono, com movimento registrado e
-- sem deixar a quantidade ficar negativa.
create or replace function adjust_inventory(
  p_item uuid, p_delta numeric, p_reason text
) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_client uuid;
begin
  if p_delta is null or p_delta = 0 or abs(p_delta) > 1000000 then return false; end if;
  select client_id into v_client from client_inventory_items where id = p_item for update;
  if not found then return false; end if;
  if not (is_staff() or v_client = my_client_id()) then return false; end if;
  perform set_config('app.inventory_adjust', '1', true);
  update client_inventory_items set quantity = quantity + p_delta
   where id = p_item and quantity + p_delta >= 0;
  if not found then return false; end if;
  insert into client_inventory_movements (item_id, delta, reason, created_by)
  values (p_item, p_delta, nullif(left(trim(coalesce(p_reason, '')), 300), ''), auth.uid());
  return true;
end $$;

revoke execute on function
  public_business_page(text), public_business_assistant(text),
  submit_business_order(text, text, text, text, jsonb, text, boolean, text),
  submit_poll_vote(text, uuid, uuid, text, text, boolean, text),
  reserve_gift_item(text, uuid, text, text, text, boolean, text),
  enroll_loyalty_card(text, text, text, boolean, text),
  public_service_order(uuid), public_loyalty_card(uuid),
  adjust_inventory(uuid, numeric, text)
from public;
grant execute on function
  public_business_page(text), public_business_assistant(text),
  submit_business_order(text, text, text, text, jsonb, text, boolean, text),
  submit_poll_vote(text, uuid, uuid, text, text, boolean, text),
  reserve_gift_item(text, uuid, text, text, text, boolean, text),
  enroll_loyalty_card(text, text, text, boolean, text),
  public_service_order(uuid), public_loyalty_card(uuid)
to anon, authenticated;
grant execute on function adjust_inventory(uuid, numeric, text) to authenticated;
