-- Registro detalhado das conversas da Fabrisia pública:
-- data/hora, canal de origem e a pergunta do visitante (sem identificar
-- quem não deixou nome/telefone — esse vira lead e aparece no painel).
alter table fabrisia_events add column if not exists detail text;
alter table fabrisia_events add column if not exists channel text;

drop function if exists log_fabrisia_event(text);

create or replace function log_fabrisia_event(p_event text, p_detail text, p_channel text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_channel text;
begin
  if p_event not in ('conversa', 'prompt_montado', 'lead_criado') then return false; end if;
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
