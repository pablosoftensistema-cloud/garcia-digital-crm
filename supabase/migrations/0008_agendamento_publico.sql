-- Agendamento real: página pública por cliente + página da Garcia Digital.
alter table clients add column if not exists booking_slug text;
alter table clients add column if not exists booking_enabled boolean not null default false;
alter table clients add column if not exists booking_services text;
create unique index if not exists clients_booking_slug_key on clients (lower(booking_slug)) where booking_slug is not null;

create or replace function booking_services_json(p_text text) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'name', trim(split_part(line, '|', 1)),
    'price', nullif(regexp_replace(split_part(line, '|', 2), '[^0-9.]', '', 'g'), '')::numeric,
    'duration', coalesce(nullif(regexp_replace(split_part(line, '|', 3), '\D', '', 'g'), '')::int, 60)
  )), '[]'::jsonb)
  from unnest(string_to_array(coalesce(p_text,''), E'\n')) line
  where trim(split_part(line, '|', 1)) <> ''
$$;

create or replace function public_booking_page(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c clients; v_name text; v_services jsonb; v_phone text; v_client uuid;
begin
  if lower(trim(coalesce(p_slug,''))) = 'garcia-digital' then
    v_name := 'Garcia Digital';
    v_services := '[{"name":"Conversa rápida","price":null,"duration":15},{"name":"Conversa sobre o projeto","price":null,"duration":30}]'::jsonb;
    select phone into v_phone from company_settings where id;
  else
    select * into c from clients where lower(booking_slug)=lower(trim(p_slug)) and booking_enabled and status='active';
    if not found then return null; end if;
    v_name := c.name; v_phone := c.phone; v_client := c.id;
    v_services := booking_services_json(c.booking_services);
    if jsonb_array_length(v_services)=0 then
      v_services := '[{"name":"Atendimento","price":null,"duration":60}]'::jsonb;
    end if;
  end if;
  return jsonb_build_object(
    'business_name', v_name, 'services', v_services, 'phone', v_phone,
    'busy', coalesce((select jsonb_agg(starts_at order by starts_at) from appointments
      where starts_at >= now() and starts_at < now() + interval '15 days'
        and not done and (client_id is not distinct from v_client)), '[]'::jsonb)
  );
end $$;

create or replace function submit_booking(p_slug text, p_name text, p_phone text, p_service text, p_starts_at timestamptz, p_hp text)
returns boolean language plpgsql security definer set search_path = public as $$
declare c clients; v_name text; v_client uuid; v_owner uuid; v_lead uuid; v_local timestamp;
begin
  if coalesce(p_hp,'') <> '' then return true; end if;
  if length(trim(coalesce(p_name,''))) < 2 or length(regexp_replace(coalesce(p_phone,''),'\D','','g')) < 10
     or p_starts_at is null or p_starts_at <= now() or p_starts_at > now() + interval '15 days' then return false; end if;
  v_local := p_starts_at at time zone 'America/Sao_Paulo';
  if extract(dow from v_local) = 0 or extract(hour from v_local) < 8 or extract(hour from v_local) >= 18 then return false; end if;
  if lower(trim(p_slug)) = 'garcia-digital' then v_name := 'Garcia Digital';
  else
    select * into c from clients where lower(booking_slug)=lower(trim(p_slug)) and booking_enabled and status='active';
    if not found then return false; end if;
    v_name := c.name; v_client := c.id;
  end if;
  if exists (select 1 from appointments where starts_at = p_starts_at and not done and client_id is not distinct from v_client) then return false; end if;
  select id into v_owner from profiles where role='admin' and active order by full_name limit 1;
  insert into leads (name, phone, source, stage, from_form, owner_id, notes)
  values (left(trim(p_name),120), left(trim(p_phone),40), left('Agendamento - '||v_name,60), 'new', true, v_owner,
          'Agendamento online: '||left(coalesce(p_service,'Atendimento'),120)||' em '||to_char(v_local,'DD/MM/YYYY HH24:MI'))
  returning id into v_lead;
  insert into appointments (title, kind, starts_at, notes, client_id, lead_id, owner_id, created_by)
  values (left('Agendamento: '||coalesce(nullif(trim(p_service),''),'Atendimento')||' — '||trim(p_name),160),
          'meeting', p_starts_at, 'Telefone/WhatsApp: '||trim(p_phone), v_client, v_lead, v_owner, v_owner);
  return true;
end $$;

revoke execute on function public_booking_page(text), submit_booking(text,text,text,text,timestamptz,text) from public;
grant execute on function public_booking_page(text), submit_booking(text,text,text,text,timestamptz,text) to anon, authenticated;
