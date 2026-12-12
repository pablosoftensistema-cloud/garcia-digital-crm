-- Métricas do funil da Fabrisia pública: conversas, prompts montados e leads.
create table if not exists fabrisia_events (
  id bigint generated always as identity primary key,
  event text not null check (event in ('conversa', 'prompt_montado', 'lead_criado')),
  created_at timestamptz not null default now()
);
create index if not exists fabrisia_events_created_idx on fabrisia_events (created_at desc);

alter table fabrisia_events enable row level security;
drop policy if exists "fabrisia_events leitura equipe" on fabrisia_events;
create policy "fabrisia_events leitura equipe" on fabrisia_events
  for select to authenticated using (true);

create or replace function log_fabrisia_event(p_event text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_event not in ('conversa', 'prompt_montado', 'lead_criado') then return false; end if;
  if (select count(*) from fabrisia_events where created_at > now() - interval '1 hour') >= 2000 then
    return false;
  end if;
  insert into fabrisia_events (event) values (p_event);
  return true;
end $$;

revoke execute on function log_fabrisia_event(text) from public;
grant execute on function log_fabrisia_event(text) to anon, authenticated;
