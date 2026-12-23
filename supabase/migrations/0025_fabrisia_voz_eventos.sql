-- Registro durável das tentativas de geração de voz da Fabrisia.
-- Serve para medir recusas por cota nas últimas 24 horas e alertar Pablo
-- somente acima do limite combinado em 22/12/2026: >= 5 tentativas com
-- > 20% de recusas por cota, ou 3 recusas por cota seguidas.
-- Não guarda texto falado, áudio, nome, telefone, IP nem segredo.

create table if not exists fabrisia_voice_events (
  id         uuid primary key default gen_random_uuid(),
  channel    text not null check (channel in ('crm', 'publico')),
  outcome    text not null check (outcome in ('success', 'quota_refused', 'error')),
  error_code text check (error_code is null or char_length(error_code) <= 64),
  created_at timestamptz not null default now()
);

create index if not exists fabrisia_voice_events_created_idx
  on fabrisia_voice_events (created_at desc);
create index if not exists fabrisia_voice_events_outcome_created_idx
  on fabrisia_voice_events (outcome, created_at desc);

alter table fabrisia_voice_events enable row level security;

-- Leitura somente para administrador. Escrita é feita no servidor com
-- service role (que ignora RLS); nenhuma policy de insert público.
drop policy if exists fabrisia_voice_events_admin_read on fabrisia_voice_events;
create policy fabrisia_voice_events_admin_read on fabrisia_voice_events
  for select using (is_admin());
