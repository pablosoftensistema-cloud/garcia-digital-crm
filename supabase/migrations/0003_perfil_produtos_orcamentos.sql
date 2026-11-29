-- Perfil do usuário, dados da empresa, catálogo de produtos e orçamentos

-- ───────── Perfil: cargo e telefone; cada pessoa edita o próprio perfil ─────────
alter table profiles add column job_title text, add column phone text;

-- Impede que um usuário (que não seja administrador) altere o próprio perfil de acesso
create or replace function profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.id := old.id;
    new.role := old.role;
    new.client_id := old.client_id;
    new.active := old.active;
  end if;
  return new;
end $$;
revoke execute on function profiles_guard() from public, anon, authenticated;
create trigger profiles_guard before update on profiles for each row execute function profiles_guard();

create policy profiles_update_self on profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- ───────── Dados da empresa (usados no cabeçalho de orçamentos e contratos) ─────────
create table company_settings (
  id                      boolean primary key default true check (id),
  trade_name              text not null default 'Garcia Digital',
  legal_name              text,
  cnpj                    text,
  address                 text,
  city                    text,
  state                   text,
  email                   text,
  phone                   text,
  representative_name     text,
  representative_document text,
  representative_role     text default 'Sócio-administrador',
  court_city              text,
  pix_key                 text,
  updated_at              timestamptz not null default now()
);
insert into company_settings (id) values (true);
create trigger company_updated before update on company_settings for each row execute function set_updated_at();

-- ───────── Produtos e serviços ─────────
create table products (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  sku         text,
  price       numeric(12,2) not null default 0,
  recurring   boolean not null default false,   -- cobrado todo mês
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger products_updated before update on products for each row execute function set_updated_at();

-- ───────── Orçamentos ─────────
create type quote_status as enum ('draft', 'sent', 'approved', 'rejected');
create type payment_method as enum ('card', 'pix', 'cash');

create sequence quote_seq;
create table quotes (
  id             uuid primary key default gen_random_uuid(),
  number         text not null unique default
                 ('ORC-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('quote_seq')::text, 4, '0')),
  client_id      uuid references clients(id) on delete set null,
  lead_id        uuid references leads(id) on delete set null,
  title          text not null,
  notes          text,
  status         quote_status not null default 'draft',
  valid_until    date,
  discount       numeric(12,2) not null default 0,
  payment_method payment_method,
  installments   int,
  sent_at        timestamptz,
  approved_at    timestamptz,
  created_by     uuid references profiles(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (client_id is not null or lead_id is not null)
);
create trigger quotes_updated before update on quotes for each row execute function set_updated_at();

create table quote_items (
  id          uuid primary key default gen_random_uuid(),
  quote_id    uuid not null references quotes(id) on delete cascade,
  product_id  uuid references products(id) on delete set null,
  description text not null,
  quantity    numeric(10,2) not null default 1 check (quantity > 0),
  unit_price  numeric(12,2) not null default 0,
  recurring   boolean not null default false,
  position    int not null default 0
);
create index quote_items_quote_idx on quote_items (quote_id);

-- Contratos e cobranças passam a guardar origem e forma de pagamento
alter table contracts add column quote_id uuid references quotes(id) on delete set null,
                      add column payment_method payment_method,
                      add column installments int;
alter table payments  add column quote_id uuid references quotes(id) on delete set null,
                      add column method payment_method;

-- ───────── Segurança ─────────
alter table company_settings enable row level security;
alter table products         enable row level security;
alter table quotes           enable row level security;
alter table quote_items      enable row level security;

create policy company_select on company_settings for select using (is_staff());
create policy company_admin_write on company_settings for update using (is_admin()) with check (is_admin());

create policy products_select on products for select using (is_staff());
create policy products_admin_write on products for all using (is_admin()) with check (is_admin());

create policy quotes_staff on quotes for all using (is_staff()) with check (is_staff());
create policy quote_items_staff on quote_items for all using (is_staff()) with check (is_staff());
