-- Agente Virtual do Instagram (produto avulso, sem exigir Garcia CRM/site).
-- Parte gratuita: cadastro de cliente/plano/limites, entrada de R$ 150
-- (com entrada ou sem entrada em 6x de R$ 25), prazo mínimo de 6 meses,
-- contadores de uso e relatório diário. Conexão oficial Meta e IA paga
-- só entram com a implantação do primeiro cliente. Sem seguir automático.
create table if not exists public.instagram_agents (
  id uuid primary key default gen_random_uuid(),
  business_name text not null,
  instagram_handle text not null,
  owner_name text,
  owner_whatsapp text,
  plan text not null default 'pequena' check (plan in ('pequena','media','grande')),
  monthly_fee numeric(10,2) not null default 249,
  entry_mode text not null default 'com_entrada' check (entry_mode in ('com_entrada','sem_entrada')),
  entry_fee numeric(10,2) not null default 150,
  agent_name text,
  voice text not null default 'mulher' check (voice in ('mulher','homem')),
  tone text,
  post_times text,
  status text not null default 'aguardando_implantacao'
    check (status in ('aguardando_implantacao','ativo','pausado','cancelado')),
  contract_start date,
  min_months int not null default 6,
  posts_today int not null default 0,
  replies_today int not null default 0,
  usage_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.instagram_agent_reports (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.instagram_agents(id) on delete cascade,
  report_date date not null default current_date,
  posts_published int not null default 0,
  replies_done int not null default 0,
  pending_negotiations text,
  summary text,
  created_at timestamptz not null default now()
);
create index if not exists instagram_agent_reports_agent_idx
  on public.instagram_agent_reports(agent_id, report_date desc);
alter table public.instagram_agents enable row level security;
alter table public.instagram_agent_reports enable row level security;
drop policy if exists instagram_agents_admin on public.instagram_agents;
create policy instagram_agents_admin on public.instagram_agents
  for all using (is_admin()) with check (is_admin());
drop policy if exists instagram_agent_reports_admin on public.instagram_agent_reports;
create policy instagram_agent_reports_admin on public.instagram_agent_reports
  for all using (is_admin()) with check (is_admin());
