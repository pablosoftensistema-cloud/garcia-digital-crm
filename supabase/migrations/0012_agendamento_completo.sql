-- Lote 2: agendamento completo (itens 21-24, 26-28, 30-35).
-- Fora por escolha do Pablo: 25 feriados automáticos e 29 sinal Pix.
alter table clients add column if not exists booking_open_hour int not null default 8;
alter table clients add column if not exists booking_close_hour int not null default 18;
alter table clients add column if not exists booking_lunch_start int;
alter table clients add column if not exists booking_lunch_end int;
alter table clients add column if not exists booking_professionals text;
alter table clients add column if not exists booking_club_plans text;

alter table appointments add column if not exists duration_minutes int not null default 60;
alter table appointments add column if not exists professional text;
alter table appointments add column if not exists booking_status text not null default 'scheduled'
  check (booking_status in ('scheduled','confirmed','cancelled','done','no_show'));
alter table appointments add column if not exists manage_token uuid not null default gen_random_uuid();
alter table appointments add column if not exists recurrence text;
create unique index if not exists appointments_manage_token_key on appointments (manage_token);

alter table leads add column if not exists birth_date date;

create table if not exists booking_waitlist (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references clients(id) on delete cascade,
  business_name text not null,
  name text not null, phone text not null, service text,
  preferred_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists satisfaction_surveys (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references clients(id) on delete set null,
  appointment_id uuid references appointments(id) on delete set null,
  business_name text, name text, rating int not null check (rating between 1 and 5),
  comment text, created_at timestamptz not null default now()
);
create table if not exists booking_club_members (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references clients(id) on delete cascade,
  business_name text not null,
  name text not null, phone text not null, plan text not null,
  status text not null default 'interested',
  created_at timestamptz not null default now()
);
alter table booking_waitlist enable row level security;
alter table satisfaction_surveys enable row level security;
alter table booking_club_members enable row level security;
drop policy if exists booking_waitlist_staff on booking_waitlist;
drop policy if exists satisfaction_staff on satisfaction_surveys;
drop policy if exists club_members_staff on booking_club_members;
create policy booking_waitlist_staff on booking_waitlist for all using (is_staff()) with check (is_staff());
create policy satisfaction_staff on satisfaction_surveys for all using (is_staff()) with check (is_staff());
create policy club_members_staff on booking_club_members for all using (is_staff()) with check (is_staff());

create or replace function booking_lines_json(p_text text) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_agg(trim(line)), '[]'::jsonb)
  from unnest(string_to_array(coalesce(p_text,''), E'\n')) line where trim(line) <> ''
$$;

create or replace function public_booking_page(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c clients; v_name text; v_services jsonb; v_phone text; v_client uuid;
  v_open int := 8; v_close int := 18; v_lunch_s int; v_lunch_e int;
  v_pros jsonb := '[]'::jsonb; v_club jsonb := '[]'::jsonb;
begin
  if lower(trim(coalesce(p_slug,''))) = 'garcia-digital' then
    v_name := 'Garcia Digital';
    v_services := '[{"name":"Conversa rápida","price":null,"duration":15},{"name":"Conversa sobre o projeto","price":null,"duration":30}]'::jsonb;
    select phone into v_phone from company_settings where id;
  else
    select * into c from clients where lower(booking_slug)=lower(trim(p_slug)) and booking_enabled and status='active';
    if not found then return null; end if;
    v_name := c.name; v_phone := c.phone; v_client := c.id;
    v_open := coalesce(c.booking_open_hour,8); v_close := coalesce(c.booking_close_hour,18);
    v_lunch_s := c.booking_lunch_start; v_lunch_e := c.booking_lunch_end;
    v_pros := booking_lines_json(c.booking_professionals);
    v_club := booking_lines_json(c.booking_club_plans);
    v_services := booking_services_json(c.booking_services);
    if jsonb_array_length(v_services)=0 then
      v_services := '[{"name":"Atendimento","price":null,"duration":60}]'::jsonb;
    end if;
  end if;
  return jsonb_build_object(
    'business_name', v_name, 'services', v_services, 'phone', v_phone,
    'open_hour', v_open, 'close_hour', v_close,
    'lunch_start', v_lunch_s, 'lunch_end', v_lunch_e,
    'professionals', v_pros, 'club_plans', v_club,
    'busy', coalesce((select jsonb_agg(jsonb_build_object(
        'starts_at', starts_at, 'duration', coalesce(duration_minutes,60), 'professional', professional)
        order by starts_at) from appointments
      where starts_at >= now() - interval '1 day' and starts_at < now() + interval '15 days'
        and not done and booking_status <> 'cancelled'
        and (client_id is not distinct from v_client)), '[]'::jsonb)
  );
end $$;

drop function if exists submit_booking(text,text,text,text,timestamptz,text);
create or replace function submit_booking(
  p_slug text, p_name text, p_phone text, p_service text, p_starts_at timestamptz, p_hp text,
  p_professional text default null, p_recurrence text default null, p_birth_date date default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c clients; v_name text; v_client uuid; v_owner uuid; v_lead uuid; v_local timestamp;
  v_open int := 8; v_close int := 18; v_lunch_s int; v_lunch_e int;
  v_duration int := 60; v_token uuid; v_when timestamptz; i int; v_count int := 1;
begin
  if coalesce(p_hp,'') <> '' then return jsonb_build_object('ok', true); end if;
  if length(trim(coalesce(p_name,''))) < 2 or length(regexp_replace(coalesce(p_phone,''),'\D','','g')) < 10
     or p_starts_at is null or p_starts_at <= now() or p_starts_at > now() + interval '15 days' then
    return jsonb_build_object('ok', false); end if;
  if lower(trim(p_slug)) = 'garcia-digital' then v_name := 'Garcia Digital';
  else
    select * into c from clients where lower(booking_slug)=lower(trim(p_slug)) and booking_enabled and status='active';
    if not found then return jsonb_build_object('ok', false); end if;
    v_name := c.name; v_client := c.id;
    v_open := coalesce(c.booking_open_hour,8); v_close := coalesce(c.booking_close_hour,18);
    v_lunch_s := c.booking_lunch_start; v_lunch_e := c.booking_lunch_end;
  end if;
  select coalesce((s->>'duration')::int,60) into v_duration
    from jsonb_array_elements(booking_services_json(coalesce(c.booking_services,''))) s
    where lower(s->>'name') = lower(trim(coalesce(p_service,''))) limit 1;
  if v_client is null then
    v_duration := case when lower(coalesce(p_service,'')) like '%rápida%' then 15 else 30 end;
  end if;
  v_duration := greatest(5, least(480, coalesce(v_duration,60)));
  v_local := p_starts_at at time zone 'America/Sao_Paulo';
  if extract(dow from v_local) = 0
     or extract(hour from v_local) < v_open
     or (extract(hour from v_local) + v_duration/60.0) > v_close
     or (v_lunch_s is not null and v_lunch_e is not null
         and extract(hour from v_local) < v_lunch_e
         and (extract(hour from v_local) + v_duration/60.0) > v_lunch_s) then
    return jsonb_build_object('ok', false); end if;
  if exists (select 1 from appointments a
    where not a.done and a.booking_status <> 'cancelled'
      and (a.client_id is not distinct from v_client)
      and (p_professional is null or a.professional is null or lower(a.professional)=lower(trim(p_professional)))
      and a.starts_at < p_starts_at + make_interval(mins => v_duration)
      and p_starts_at < a.starts_at + make_interval(mins => coalesce(a.duration_minutes,60))) then
    return jsonb_build_object('ok', false, 'reason', 'busy'); end if;
  select id into v_owner from profiles where role='admin' and active order by full_name limit 1;
  insert into leads (name, phone, source, stage, from_form, owner_id, notes, birth_date)
  values (left(trim(p_name),120), left(trim(p_phone),40), left('Agendamento - '||v_name,60), 'new', true, v_owner,
          'Agendamento online: '||left(coalesce(p_service,'Atendimento'),120)||' em '||to_char(v_local,'DD/MM/YYYY HH24:MI')
          || coalesce(' com '||nullif(trim(p_professional),''),'')
          || coalesce(' · recorrência: '||nullif(trim(p_recurrence),''),''), p_birth_date)
  returning id into v_lead;
  v_count := case lower(coalesce(p_recurrence,'')) when 'semanal' then 4 when 'mensal' then 3 else 1 end;
  for i in 0..v_count-1 loop
    v_when := case lower(coalesce(p_recurrence,''))
      when 'semanal' then p_starts_at + make_interval(days => 7*i)
      when 'mensal' then p_starts_at + make_interval(months => i)
      else p_starts_at end;
    insert into appointments (title, kind, starts_at, notes, client_id, lead_id, owner_id, created_by,
      duration_minutes, professional, recurrence)
    values (left('Agendamento: '||coalesce(nullif(trim(p_service),''),'Atendimento')||' — '||trim(p_name),160),
            'meeting', v_when, 'Telefone/WhatsApp: '||trim(p_phone), v_client, v_lead, v_owner, v_owner,
            v_duration, nullif(left(trim(coalesce(p_professional,'')),80),''), nullif(trim(coalesce(p_recurrence,'')),''))
    returning manage_token into v_token;
    if i = 0 then v_token := v_token; end if;
  end loop;
  -- devolve o token do primeiro agendamento
  select manage_token into v_token from appointments where lead_id = v_lead order by starts_at limit 1;
  return jsonb_build_object('ok', true, 'token', v_token, 'count', v_count);
end $$;

create or replace function booking_business(p_slug text, out v_name text, out v_client uuid)
language plpgsql stable security definer set search_path = public as $$
declare c clients;
begin
  if lower(trim(coalesce(p_slug,''))) = 'garcia-digital' then v_name := 'Garcia Digital'; v_client := null; return; end if;
  select * into c from clients where lower(booking_slug)=lower(trim(p_slug)) and booking_enabled and status='active';
  if not found then v_name := null; return; end if;
  v_name := c.name; v_client := c.id;
end $$;

create or replace function submit_waitlist(p_slug text, p_name text, p_phone text, p_service text, p_preferred_at timestamptz, p_hp text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_name text; v_client uuid;
begin
  if coalesce(p_hp,'') <> '' then return true; end if;
  select * into v_name, v_client from booking_business(p_slug);
  if v_name is null or length(trim(coalesce(p_name,'')))<2
     or length(regexp_replace(coalesce(p_phone,''),'\D','','g'))<10 then return false; end if;
  insert into booking_waitlist (client_id, business_name, name, phone, service, preferred_at)
  values (v_client, v_name, left(trim(p_name),120), left(trim(p_phone),40), left(coalesce(p_service,''),120), p_preferred_at);
  return true;
end $$;

create or replace function submit_club_interest(p_slug text, p_name text, p_phone text, p_plan text, p_hp text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_name text; v_client uuid;
begin
  if coalesce(p_hp,'') <> '' then return true; end if;
  select * into v_name, v_client from booking_business(p_slug);
  if v_name is null or length(trim(coalesce(p_name,'')))<2 or length(trim(coalesce(p_plan,'')))<2
     or length(regexp_replace(coalesce(p_phone,''),'\D','','g'))<10 then return false; end if;
  insert into booking_club_members (client_id, business_name, name, phone, plan)
  values (v_client, v_name, left(trim(p_name),120), left(trim(p_phone),40), left(trim(p_plan),160));
  return true;
end $$;

create or replace function get_booking_by_token(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('title', a.title, 'starts_at', a.starts_at, 'status', a.booking_status,
    'professional', a.professional, 'duration', a.duration_minutes,
    'business_name', coalesce(c.name, 'Garcia Digital'))
  from appointments a left join clients c on c.id = a.client_id
  where a.manage_token = p_token
$$;

create or replace function manage_booking(p_token uuid, p_action text, p_new_starts_at timestamptz)
returns boolean language plpgsql security definer set search_path = public as $$
declare a appointments;
begin
  select * into a from appointments where manage_token = p_token;
  if not found or a.booking_status = 'cancelled' then return false; end if;
  if p_action = 'cancel' then
    update appointments set booking_status='cancelled', done=true where id=a.id; return true;
  elsif p_action = 'reschedule' then
    if p_new_starts_at is null or p_new_starts_at <= now() or p_new_starts_at > now() + interval '30 days' then return false; end if;
    if exists (select 1 from appointments x where x.id<>a.id and not x.done and x.booking_status<>'cancelled'
      and (x.client_id is not distinct from a.client_id)
      and (a.professional is null or x.professional is null or lower(x.professional)=lower(a.professional))
      and x.starts_at < p_new_starts_at + make_interval(mins=>coalesce(a.duration_minutes,60))
      and p_new_starts_at < x.starts_at + make_interval(mins=>coalesce(x.duration_minutes,60))) then return false; end if;
    update appointments set starts_at=p_new_starts_at, booking_status='scheduled' where id=a.id; return true;
  end if;
  return false;
end $$;

create or replace function submit_satisfaction(p_token uuid, p_rating int, p_comment text, p_name text)
returns boolean language plpgsql security definer set search_path = public as $$
declare a appointments;
begin
  select * into a from appointments where manage_token = p_token;
  if not found or p_rating not between 1 and 5 then return false; end if;
  insert into satisfaction_surveys (client_id, appointment_id, business_name, name, rating, comment)
  values (a.client_id, a.id,
    coalesce((select name from clients where id=a.client_id),'Garcia Digital'),
    left(coalesce(p_name,''),120), p_rating, left(coalesce(p_comment,''),600));
  return true;
end $$;

revoke execute on function public_booking_page(text),
  submit_booking(text,text,text,text,timestamptz,text,text,text,date),
  submit_waitlist(text,text,text,text,timestamptz,text),
  submit_club_interest(text,text,text,text,text),
  get_booking_by_token(uuid), manage_booking(uuid,text,timestamptz),
  submit_satisfaction(uuid,int,text,text), booking_business(text) from public;
grant execute on function public_booking_page(text),
  submit_booking(text,text,text,text,timestamptz,text,text,text,date),
  submit_waitlist(text,text,text,text,timestamptz,text),
  submit_club_interest(text,text,text,text,text),
  get_booking_by_token(uuid), manage_booking(uuid,text,timestamptz),
  submit_satisfaction(uuid,int,text,text) to anon, authenticated;
