-- Garcia Digital CRM — esquema base, perfis de acesso e políticas de segurança (RLS)

create extension if not exists pgcrypto;

-- ───────── Tipos ─────────
create type user_role       as enum ('admin', 'employee', 'client');
create type client_type     as enum ('pf', 'pj');
create type client_status   as enum ('active', 'inactive');
create type lead_stage      as enum ('new', 'contacted', 'proposal', 'negotiation', 'won', 'lost');
create type contract_status as enum ('draft', 'active', 'suspended', 'ended', 'cancelled');
create type ticket_status   as enum ('open', 'in_progress', 'waiting_client', 'resolved', 'closed');
create type ticket_priority as enum ('low', 'medium', 'high', 'urgent');
create type payment_status  as enum ('pending', 'paid', 'overdue', 'cancelled');
create type interaction_kind as enum ('call', 'meeting', 'email', 'whatsapp', 'note');

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ───────── Perfis (um por usuário do Supabase Auth) ─────────
create table profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text not null default '',
  role       user_role not null default 'employee',
  client_id  uuid,                       -- preenchido apenas para usuários do portal
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email, ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function handle_new_user();

-- ───────── Funções de apoio às políticas ─────────
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from profiles where id = auth.uid() and active), false)
$$;

create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin','employee') from profiles where id = auth.uid() and active), false)
$$;

create or replace function my_client_id() returns uuid
language sql stable security definer set search_path = public as $$
  select client_id from profiles where id = auth.uid() and active and role = 'client'
$$;

-- ───────── Clientes ─────────
create table clients (
  id         uuid primary key default gen_random_uuid(),
  type       client_type not null default 'pj',
  name       text not null,
  document   text,                        -- CPF ou CNPJ (somente dígitos)
  email      text,
  phone      text,
  zip        text, street text, number text, complement text,
  district   text, city text, state text,
  notes      text,
  status     client_status not null default 'active',
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index clients_document_key on clients (document) where document is not null;
create index clients_name_idx on clients (lower(name));
create trigger clients_updated before update on clients for each row execute function set_updated_at();

alter table profiles add constraint profiles_client_fk foreign key (client_id) references clients(id) on delete set null;

-- Avaliação interna: tabela SEPARADA e restrita a administradores
create table client_ratings (
  client_id  uuid primary key references clients(id) on delete cascade,
  score      int not null check (score between 0 and 100),
  stars      int not null check (stars between 1 and 5),
  notes      text,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);
create trigger client_ratings_updated before update on client_ratings for each row execute function set_updated_at();

-- Histórico de relacionamento (clientes e leads)
create table interactions (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid references clients(id) on delete cascade,
  lead_id     uuid,
  kind        interaction_kind not null default 'note',
  summary     text not null,
  occurred_at timestamptz not null default now(),
  created_by  uuid references profiles(id)
);

-- ───────── Leads ─────────
create table leads (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  company         text,
  email           text, phone text,
  source          text,                   -- origem do contato
  owner_id        uuid references profiles(id),
  stage           lead_stage not null default 'new',
  estimated_value numeric(12,2),
  notes           text,
  client_id       uuid references clients(id),   -- preenchido ao converter
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
alter table interactions add constraint interactions_lead_fk foreign key (lead_id) references leads(id) on delete cascade;
create trigger leads_updated before update on leads for each row execute function set_updated_at();

-- ───────── Contratos ─────────
create table contracts (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references clients(id) on delete cascade,
  title         text not null,
  description   text,
  monthly_value numeric(12,2) not null default 0,
  setup_value   numeric(12,2) not null default 0,
  recurring     boolean not null default true,
  start_date    date,
  end_date      date,
  status        contract_status not null default 'draft',
  signed_path   text,                     -- arquivo no Storage
  created_by    uuid references profiles(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger contracts_updated before update on contracts for each row execute function set_updated_at();

-- ───────── Chamados ─────────
create sequence ticket_seq;
create table tickets (
  id          uuid primary key default gen_random_uuid(),
  protocol    text not null unique default
              ('GD-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('ticket_seq')::text, 5, '0')),
  client_id   uuid not null references clients(id) on delete cascade,
  title       text not null,
  description text,
  category    text,
  priority    ticket_priority not null default 'medium',
  status      ticket_status not null default 'open',
  assignee_id uuid references profiles(id),
  opened_by   uuid references profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  closed_at   timestamptz
);
create index tickets_client_idx on tickets (client_id);
create trigger tickets_updated before update on tickets for each row execute function set_updated_at();

create table ticket_messages (
  id         uuid primary key default gen_random_uuid(),
  ticket_id  uuid not null references tickets(id) on delete cascade,
  author_id  uuid references profiles(id),
  body       text not null,
  internal   boolean not null default false,   -- nota interna: invisível ao cliente
  created_at timestamptz not null default now()
);

-- ───────── Documentos ─────────
create table documents (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid references clients(id) on delete cascade,
  ticket_id         uuid references tickets(id) on delete set null,
  name              text not null,
  category          text,
  storage_path      text not null unique,      -- padrão: {client_id}/{uuid}-{arquivo}
  mime_type         text,
  size_bytes        bigint,
  visible_to_client boolean not null default false,
  uploaded_by       uuid references profiles(id),
  created_at        timestamptz not null default now()
);

-- ───────── Financeiro ─────────
create table payments (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references clients(id) on delete cascade,
  contract_id uuid references contracts(id) on delete set null,
  description text,
  amount      numeric(12,2) not null,
  due_date    date not null,
  paid_at     date,
  status      payment_status not null default 'pending',
  created_at  timestamptz not null default now()
);

-- ═════════ Segurança (RLS) ═════════
alter table profiles        enable row level security;
alter table clients         enable row level security;
alter table client_ratings  enable row level security;
alter table interactions    enable row level security;
alter table leads           enable row level security;
alter table contracts       enable row level security;
alter table tickets         enable row level security;
alter table ticket_messages enable row level security;
alter table documents       enable row level security;
alter table payments        enable row level security;

-- profiles: cada um vê o seu; equipe vê todos; só admin altera (inclusive o perfil de acesso)
create policy profiles_select on profiles for select using (id = auth.uid() or is_staff());
create policy profiles_update on profiles for update using (is_admin()) with check (is_admin());

-- clients
create policy clients_select on clients for select using (is_staff() or id = my_client_id());
create policy clients_insert on clients for insert with check (is_staff());
create policy clients_update on clients for update using (is_staff()) with check (is_staff());
create policy clients_delete on clients for delete using (is_admin());

-- client_ratings: CONFIDENCIAL — somente administradores, em qualquer operação
create policy ratings_admin_all on client_ratings for all using (is_admin()) with check (is_admin());

-- interactions e leads: equipe
create policy interactions_staff on interactions for all using (is_staff()) with check (is_staff());
create policy leads_select on leads for select using (is_staff());
create policy leads_insert on leads for insert with check (is_staff());
create policy leads_update on leads for update using (is_staff()) with check (is_staff());
create policy leads_delete on leads for delete using (is_admin());

-- contracts: equipe lê, administradores alteram
create policy contracts_select on contracts for select using (is_staff());
create policy contracts_admin_write on contracts for all using (is_admin()) with check (is_admin());

-- tickets
create policy tickets_select on tickets for select using (is_staff() or client_id = my_client_id());
create policy tickets_insert_staff on tickets for insert with check (is_staff());
create policy tickets_insert_client on tickets for insert
  with check (client_id = my_client_id() and opened_by = auth.uid());
create policy tickets_update on tickets for update using (is_staff()) with check (is_staff());
create policy tickets_delete on tickets for delete using (is_admin());

create policy tmsg_select on ticket_messages for select using (
  is_staff() or (not internal and exists
    (select 1 from tickets t where t.id = ticket_id and t.client_id = my_client_id())));
create policy tmsg_insert_staff on ticket_messages for insert with check (is_staff());
create policy tmsg_insert_client on ticket_messages for insert with check (
  not internal and author_id = auth.uid() and exists
    (select 1 from tickets t where t.id = ticket_id and t.client_id = my_client_id()));

-- documents
create policy documents_select on documents for select using (
  is_staff() or (visible_to_client and client_id = my_client_id()));
create policy documents_insert on documents for insert with check (is_staff());
create policy documents_update on documents for update using (is_staff()) with check (is_staff());
create policy documents_delete on documents for delete using (is_admin());

-- payments: financeiro somente administradores
create policy payments_admin_all on payments for all using (is_admin()) with check (is_admin());

-- ═════════ Storage (bucket privado "documents") ═════════
insert into storage.buckets (id, name, public) values ('documents', 'documents', false)
on conflict (id) do nothing;

create policy storage_staff_all on storage.objects for all
  using (bucket_id = 'documents' and is_staff())
  with check (bucket_id = 'documents' and is_staff());

create policy storage_client_read on storage.objects for select using (
  bucket_id = 'documents' and exists (
    select 1 from documents d
    where d.storage_path = storage.objects.name
      and d.visible_to_client and d.client_id = my_client_id()));
