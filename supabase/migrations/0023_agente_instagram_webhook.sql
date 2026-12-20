-- Agente Virtual do Instagram: recebimento comprovável de eventos da Meta.
-- Guarda mensagens/comentários recebidos via webhook para o administrador
-- conferir no CRM quem chamou e o que chegou. Token/segredo nunca entram
-- na tabela de eventos; o payload bruto fica só para diagnóstico interno.
alter table public.instagram_agents
  add column if not exists webhook_subscribed_at timestamptz,
  add column if not exists webhook_fields text,
  add column if not exists webhook_last_attempt_at timestamptz,
  add column if not exists webhook_last_error text;

create table if not exists public.instagram_agent_events (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid references public.instagram_agents(id) on delete set null,
  ig_user_id text,
  field text not null,
  external_id text,
  dedupe_key text not null unique,
  sender_id text,
  sender_username text,
  recipient_id text,
  text text,
  event_at timestamptz,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists instagram_agent_events_agent_created_idx
  on public.instagram_agent_events(agent_id, created_at desc);
create index if not exists instagram_agent_events_ig_created_idx
  on public.instagram_agent_events(ig_user_id, created_at desc);
create index if not exists instagram_agent_events_field_created_idx
  on public.instagram_agent_events(field, created_at desc);

alter table public.instagram_agent_events enable row level security;
revoke all on table public.instagram_agent_events from anon;
revoke all on table public.instagram_agent_events from authenticated;
grant select on table public.instagram_agent_events to authenticated;

drop policy if exists instagram_agent_events_admin on public.instagram_agent_events;
create policy instagram_agent_events_admin on public.instagram_agent_events
  for select using (is_admin());
