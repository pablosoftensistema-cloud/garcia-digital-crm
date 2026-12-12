-- Lead vindo do prompt do projeto aceito na Fabrisia pública:
-- guarda o prompt completo (sem truncar), valor estimado e responsável.
create or replace function submit_lead_project(
  p_name text, p_phone text, p_message text, p_source text,
  p_estimated_value numeric, p_hp text
) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  if coalesce(p_hp, '') <> '' then return true; end if;
  if length(trim(coalesce(p_name, ''))) < 2
     or length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 10 then
    return false;
  end if;
  if (select count(*) from leads where from_form and created_at > now() - interval '1 hour') >= 40 then
    return false;
  end if;
  select id into v_owner from profiles
   where role = 'admin' and active
   order by full_name
   limit 1;
  insert into leads (name, phone, notes, source, stage, from_form, estimated_value, owner_id)
  values (
    left(trim(p_name), 120),
    left(trim(p_phone), 40),
    nullif(left(trim(coalesce(p_message, '')), 7000), ''),
    coalesce(nullif(left(trim(coalesce(p_source, '')), 40), ''), 'Fabrisia - Apresentação'),
    'new', true,
    case when p_estimated_value is not null and p_estimated_value > 0
         then least(p_estimated_value, 1000000) end,
    v_owner
  );
  return true;
end $$;

revoke execute on function submit_lead_project(text,text,text,text,numeric,text) from public;
grant execute on function submit_lead_project(text,text,text,text,numeric,text) to anon, authenticated;
