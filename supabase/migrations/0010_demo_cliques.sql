-- Item 91: cliques nas abas da demonstração pública, por aba e canal.
-- Reutiliza fabrisia_events com o evento 'demo_aba' (detail = aba clicada).
alter table fabrisia_events drop constraint if exists fabrisia_events_event_check;
alter table fabrisia_events add constraint fabrisia_events_event_check
  check (event in ('conversa', 'prompt_montado', 'lead_criado', 'demo_aba'));

create or replace function log_fabrisia_event(p_event text, p_detail text, p_channel text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_channel text;
begin
  if p_event not in ('conversa', 'prompt_montado', 'lead_criado', 'demo_aba') then return false; end if;
  if (select count(*) from fabrisia_events where created_at > now() - interval '1 hour') >= 2000 then
    return false;
  end if;
  v_channel := case when p_channel in
    ('status','google','grupo','instagram','qr','cartao','apresentacao','demonstracao')
    then p_channel else null end;
  insert into fabrisia_events (event, detail, channel)
  values (p_event, nullif(left(trim(coalesce(p_detail, '')), 300), ''), v_channel);
  return true;
end $$;

revoke execute on function log_fabrisia_event(text, text, text) from public;
grant execute on function log_fabrisia_event(text, text, text) to anon, authenticated;
