-- Lote 5 — Portal do cliente (itens 66–75).
-- 66 etapas do projeto · 67 aprovação de telas · 68 arquivos do projeto
-- (reaproveita documents, agora ligado ao projeto) · 69 chat com a Garcia
-- Digital · 70 indicação com registro e consentimento · 71 pesquisa de
-- satisfação da Garcia Digital · 72 aniversário com mensagem pronta
-- (só com consentimento) · 73 retorno de manutenção programado ·
-- 74 mural de novidades · 75 treinamento em vídeo (links cadastrados
-- pelo administrador; nenhum vídeo é criado aqui).
-- Regra central: o cliente só enxerga os próprios dados (my_client_id());
-- a equipe gerencia etapas, aprovações, arquivos, mural e vídeos.

-- ───────── 72 · Aniversário do cliente (com consentimento) ─────────
alter table clients add column if not exists birth_date date;
alter table clients add column if not exists birthday_opt_in boolean not null default false;
alter table clients add column if not exists birthday_last_sent_year int;

-- ───────── 66 · Projeto e etapas no portal ─────────
create table if not exists portal_projects (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references clients(id) on delete cascade,
  title       text not null,
  description text,
  status      text not null default 'active'
              check (status in ('active', 'paused', 'done', 'cancelled')),
  visible_to_client boolean not null default true,
  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists portal_projects_client_idx on portal_projects (client_id, created_at desc);
drop trigger if exists portal_projects_updated on portal_projects;
create trigger portal_projects_updated before update on portal_projects
  for each row execute function set_updated_at();

create table if not exists portal_project_stages (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references portal_projects(id) on delete cascade,
  title        text not null,
  description  text,
  status       text not null default 'pending'
               check (status in ('pending', 'in_progress', 'done')),
  position     int not null default 0,
  due_date     date,
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists portal_stages_project_idx on portal_project_stages (project_id, position);
drop trigger if exists portal_stages_updated on portal_project_stages;
create trigger portal_stages_updated before update on portal_project_stages
  for each row execute function set_updated_at();

-- ───────── 68 · Arquivos do projeto (documents ligado ao projeto) ─────────
alter table documents add column if not exists project_id uuid
  references portal_projects(id) on delete set null;
create index if not exists documents_project_idx on documents (project_id, created_at desc);

-- ───────── 67 · Aprovação de telas pelo cliente ─────────
create table if not exists portal_approvals (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references clients(id) on delete cascade,
  project_id     uuid references portal_projects(id) on delete set null,
  document_id    uuid references documents(id) on delete set null,
  title          text not null,
  description    text,
  preview_url    text,
  status         text not null default 'pending'
                 check (status in ('pending', 'approved', 'changes_requested')),
  client_comment text,
  decided_at     timestamptz,
  decided_by     uuid references profiles(id),
  created_by     uuid references profiles(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists portal_approvals_client_idx on portal_approvals (client_id, status, created_at desc);
drop trigger if exists portal_approvals_updated on portal_approvals;
create trigger portal_approvals_updated before update on portal_approvals
  for each row execute function set_updated_at();

-- ───────── 69 · Chat do cliente com a Garcia Digital ─────────
create table if not exists portal_messages (
  id                 uuid primary key default gen_random_uuid(),
  client_id          uuid not null references clients(id) on delete cascade,
  author_id          uuid references profiles(id),
  author_role        text not null check (author_role in ('client', 'staff')),
  body               text not null check (length(trim(body)) between 1 and 2000),
  read_by_staff_at   timestamptz,
  read_by_client_at  timestamptz,
  created_at         timestamptz not null default now()
);
create index if not exists portal_messages_client_idx on portal_messages (client_id, created_at);

-- ───────── 70 · Programa de indicação com registro ─────────
-- Só entra com consentimento de quem indica (a pessoa indicada pode ser
-- contatada); a equipe acompanha e pode virar lead no CRM.
create table if not exists portal_referrals (
  id                 uuid primary key default gen_random_uuid(),
  referrer_client_id uuid not null references clients(id) on delete cascade,
  referred_name      text not null,
  referred_phone     text not null,
  referred_email     text,
  notes              text,
  consent            boolean not null check (consent),
  status             text not null default 'new'
                     check (status in ('new', 'contacted', 'converted', 'rejected')),
  lead_id            uuid references leads(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists portal_referrals_referrer_idx
  on portal_referrals (referrer_client_id, created_at desc);
create index if not exists portal_referrals_status_idx on portal_referrals (status, created_at desc);
drop trigger if exists portal_referrals_updated on portal_referrals;
create trigger portal_referrals_updated before update on portal_referrals
  for each row execute function set_updated_at();

-- ───────── 71 · Pesquisa de satisfação da Garcia Digital ─────────
-- (diferente de satisfaction_surveys, que é a avaliação dos clientes
-- dos clientes na página de agendamento)
create table if not exists portal_satisfaction (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references clients(id) on delete cascade,
  rating        int not null check (rating between 1 and 5),
  comment       text,
  allow_contact boolean not null default false,
  created_at    timestamptz not null default now()
);
create index if not exists portal_satisfaction_client_idx
  on portal_satisfaction (client_id, created_at desc);

-- ───────── 73 · Retorno de manutenção programado ─────────
create table if not exists portal_maintenance (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references clients(id) on delete cascade,
  title             text not null,
  description       text,
  scheduled_date    date not null,
  recurrence_months int check (recurrence_months is null or recurrence_months between 1 and 24),
  status            text not null default 'scheduled'
                    check (status in ('scheduled', 'done', 'cancelled')),
  done_at           timestamptz,
  created_by        uuid references profiles(id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists portal_maintenance_client_idx
  on portal_maintenance (client_id, status, scheduled_date);
drop trigger if exists portal_maintenance_updated on portal_maintenance;
create trigger portal_maintenance_updated before update on portal_maintenance
  for each row execute function set_updated_at();

-- ───────── 74 · Novidades / mural para clientes ─────────
create table if not exists portal_announcements (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  body         text not null,
  link_url     text,
  link_label   text,
  published    boolean not null default false,
  published_at timestamptz,
  expires_at   timestamptz,
  created_by   uuid references profiles(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists portal_announcements_pub_idx
  on portal_announcements (published, published_at desc);
drop trigger if exists portal_announcements_updated on portal_announcements;
create trigger portal_announcements_updated before update on portal_announcements
  for each row execute function set_updated_at();

-- ───────── 75 · Treinamento em vídeo (links do administrador) ─────────
create table if not exists portal_training_videos (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  video_url   text not null,
  position    int not null default 0,
  published   boolean not null default false,
  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists portal_videos_pub_idx
  on portal_training_videos (published, position);
drop trigger if exists portal_videos_updated on portal_training_videos;
create trigger portal_videos_updated before update on portal_training_videos
  for each row execute function set_updated_at();

-- ═════════ Segurança (RLS): cliente só vê os próprios dados ═════════
alter table portal_projects        enable row level security;
alter table portal_project_stages  enable row level security;
alter table portal_approvals       enable row level security;
alter table portal_messages        enable row level security;
alter table portal_referrals       enable row level security;
alter table portal_satisfaction    enable row level security;
alter table portal_maintenance     enable row level security;
alter table portal_announcements   enable row level security;
alter table portal_training_videos enable row level security;

-- Projetos e etapas: equipe gerencia; cliente lê os próprios visíveis.
drop policy if exists portal_projects_staff on portal_projects;
create policy portal_projects_staff on portal_projects for all
  using (is_staff()) with check (is_staff());
drop policy if exists portal_projects_client_select on portal_projects;
create policy portal_projects_client_select on portal_projects for select
  using (visible_to_client and client_id = my_client_id());

drop policy if exists portal_stages_staff on portal_project_stages;
create policy portal_stages_staff on portal_project_stages for all
  using (is_staff()) with check (is_staff());
drop policy if exists portal_stages_client_select on portal_project_stages;
create policy portal_stages_client_select on portal_project_stages for select
  using (exists (select 1 from portal_projects p
                 where p.id = project_id and p.visible_to_client
                   and p.client_id = my_client_id()));

-- Aprovações: equipe gerencia; cliente lê as próprias e decide pela
-- função portal_decide_approval (não altera título/link direto na tabela).
drop policy if exists portal_approvals_staff on portal_approvals;
create policy portal_approvals_staff on portal_approvals for all
  using (is_staff()) with check (is_staff());
drop policy if exists portal_approvals_client_select on portal_approvals;
create policy portal_approvals_client_select on portal_approvals for select
  using (client_id = my_client_id());

-- Chat: cliente lê/escreve só na própria conversa; equipe responde.
drop policy if exists portal_messages_staff on portal_messages;
create policy portal_messages_staff on portal_messages for all
  using (is_staff()) with check (is_staff());
drop policy if exists portal_messages_client_select on portal_messages;
create policy portal_messages_client_select on portal_messages for select
  using (client_id = my_client_id());
drop policy if exists portal_messages_client_insert on portal_messages;
create policy portal_messages_client_insert on portal_messages for insert
  with check (client_id = my_client_id() and author_id = auth.uid()
              and author_role = 'client');

-- Indicações: cliente registra e acompanha as próprias; equipe gerencia.
drop policy if exists portal_referrals_staff on portal_referrals;
create policy portal_referrals_staff on portal_referrals for all
  using (is_staff()) with check (is_staff());
drop policy if exists portal_referrals_client_select on portal_referrals;
create policy portal_referrals_client_select on portal_referrals for select
  using (referrer_client_id = my_client_id());
drop policy if exists portal_referrals_client_insert on portal_referrals;
create policy portal_referrals_client_insert on portal_referrals for insert
  with check (referrer_client_id = my_client_id() and consent and status = 'new'
              and lead_id is null);

-- Satisfação: cliente responde e vê as próprias; equipe lê; admin exclui.
drop policy if exists portal_satisfaction_staff_select on portal_satisfaction;
create policy portal_satisfaction_staff_select on portal_satisfaction for select
  using (is_staff());
drop policy if exists portal_satisfaction_admin_delete on portal_satisfaction;
create policy portal_satisfaction_admin_delete on portal_satisfaction for delete
  using (is_admin());
drop policy if exists portal_satisfaction_client_select on portal_satisfaction;
create policy portal_satisfaction_client_select on portal_satisfaction for select
  using (client_id = my_client_id());
drop policy if exists portal_satisfaction_client_insert on portal_satisfaction;
create policy portal_satisfaction_client_insert on portal_satisfaction for insert
  with check (client_id = my_client_id());

-- Manutenção: equipe programa; cliente vê os próprios retornos.
drop policy if exists portal_maintenance_staff on portal_maintenance;
create policy portal_maintenance_staff on portal_maintenance for all
  using (is_staff()) with check (is_staff());
drop policy if exists portal_maintenance_client_select on portal_maintenance;
create policy portal_maintenance_client_select on portal_maintenance for select
  using (client_id = my_client_id());

-- Mural: equipe publica; cliente logado lê o que está publicado e vigente.
drop policy if exists portal_announcements_staff on portal_announcements;
create policy portal_announcements_staff on portal_announcements for all
  using (is_staff()) with check (is_staff());
drop policy if exists portal_announcements_client_select on portal_announcements;
create policy portal_announcements_client_select on portal_announcements for select
  using (my_client_id() is not null and published
         and (expires_at is null or expires_at > now()));

-- Vídeos: só o administrador configura os links; cliente lê os publicados.
drop policy if exists portal_videos_staff_select on portal_training_videos;
create policy portal_videos_staff_select on portal_training_videos for select
  using (is_staff());
drop policy if exists portal_videos_admin_write on portal_training_videos;
create policy portal_videos_admin_write on portal_training_videos for all
  using (is_admin()) with check (is_admin());
drop policy if exists portal_videos_client_select on portal_training_videos;
create policy portal_videos_client_select on portal_training_videos for select
  using (my_client_id() is not null and published);

-- ───────── Funções do cliente (escopo fechado, sem abrir a tabela) ─────────
-- 67 · Cliente aprova ou pede ajustes só na própria aprovação pendente.
create or replace function portal_decide_approval(
  p_id uuid, p_decision text, p_comment text
) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_decision not in ('approved', 'changes_requested') then return false; end if;
  if p_decision = 'changes_requested' and length(trim(coalesce(p_comment, ''))) < 3 then
    return false;
  end if;
  update portal_approvals
     set status = p_decision,
         client_comment = nullif(left(trim(coalesce(p_comment, '')), 1000), ''),
         decided_at = now(), decided_by = auth.uid()
   where id = p_id and client_id = my_client_id() and status = 'pending';
  return found;
end $$;

-- 72 · Cliente informa o aniversário e o consentimento na própria conta.
create or replace function portal_set_birthday(p_birth_date date, p_opt_in boolean)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if my_client_id() is null then return false; end if;
  if p_birth_date is not null and (p_birth_date > current_date
      or p_birth_date < current_date - interval '120 years') then return false; end if;
  update clients
     set birth_date = p_birth_date,
         birthday_opt_in = coalesce(p_opt_in, false) and p_birth_date is not null
   where id = my_client_id();
  return found;
end $$;

-- 69 · Cliente marca como lidas as respostas da equipe na própria conversa.
create or replace function portal_mark_chat_read() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if my_client_id() is null then return false; end if;
  update portal_messages set read_by_client_at = now()
   where client_id = my_client_id() and author_role = 'staff'
     and read_by_client_at is null;
  return true;
end $$;

revoke execute on function portal_decide_approval(uuid, text, text),
  portal_set_birthday(date, boolean), portal_mark_chat_read() from public;
grant execute on function portal_decide_approval(uuid, text, text),
  portal_set_birthday(date, boolean), portal_mark_chat_read() to authenticated;
