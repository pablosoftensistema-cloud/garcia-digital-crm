-- Captação de leads, links públicos (orçamento e apresentação) e painel do cliente

-- Leads: ramo da empresa, nome do proprietário e origem por formulário público
alter table leads add column business_segment text,
                  add column proprietor_name text,
                  add column from_form boolean not null default false;

-- Orçamentos: link secreto para o cliente ver e baixar o PDF sem login
alter table quotes add column share_token text unique not null
  default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

-- Painel do cliente: cada cliente enxerga só as próprias cobranças e contratos
create policy payments_client_select on payments for select using (client_id = my_client_id());
create policy contracts_client_select on contracts for select using (client_id = my_client_id());

-- ───────── Funções públicas (executam com permissão controlada) ─────────
create or replace function public_company() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('trade_name', trade_name, 'phone', phone, 'email', email, 'city', city, 'state', state)
  from company_settings where id
$$;

create or replace function public_quote(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q quotes; cl clients; ld leads;
begin
  select * into q from quotes where share_token = p_token;
  if not found then return null; end if;
  if q.client_id is not null then select * into cl from clients where id = q.client_id; end if;
  if q.lead_id is not null then select * into ld from leads where id = q.lead_id; end if;
  return jsonb_build_object(
    'number', q.number, 'title', q.title, 'notes', q.notes, 'valid_until', q.valid_until,
    'discount', q.discount, 'status', q.status, 'payment_method', q.payment_method,
    'installments', q.installments, 'created_at', q.created_at,
    'party_name', coalesce(cl.name, ld.company, ld.name),
    'party_contact', case when ld.company is not null then ld.name end,
    'party_document', cl.document,
    'party_email', coalesce(cl.email, ld.email),
    'party_phone', coalesce(cl.phone, ld.phone),
    'items', (select coalesce(jsonb_agg(jsonb_build_object(
        'description', i.description, 'quantity', i.quantity, 'unit_price', i.unit_price, 'recurring', i.recurring
      ) order by i.position), '[]'::jsonb) from quote_items i where i.quote_id = q.id),
    'company', (select jsonb_build_object('trade_name', trade_name, 'legal_name', legal_name, 'cnpj', cnpj,
        'address', address, 'city', city, 'state', state, 'email', email, 'phone', phone, 'pix_key', pix_key)
        from company_settings where id)
  );
end $$;

-- Formulário público de contato: cria o lead direto no CRM
create or replace function submit_lead(
  p_name text, p_phone text, p_email text, p_company text, p_segment text,
  p_message text, p_source text, p_hp text
) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_hp, '') <> '' then return true; end if;                       -- campo-armadilha anti-robô
  if length(trim(coalesce(p_name, ''))) < 2 or length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 10 then
    return false;
  end if;
  if (select count(*) from leads where from_form and created_at > now() - interval '1 hour') >= 40 then
    return false;                                                             -- limite contra abuso
  end if;
  insert into leads (name, company, phone, email, business_segment, notes, source, stage, from_form)
  values (left(trim(p_name), 120), nullif(left(trim(coalesce(p_company, '')), 120), ''), left(trim(p_phone), 40),
          nullif(left(trim(coalesce(p_email, '')), 120), ''), nullif(left(trim(coalesce(p_segment, '')), 120), ''),
          nullif(left(trim(coalesce(p_message, '')), 1000), ''),
          coalesce(nullif(left(trim(coalesce(p_source, '')), 40), ''), 'Site'), 'new', true);
  return true;
end $$;

-- Dados da empresa que o cliente logado precisa ver (chave Pix e contato)
create or replace function portal_company() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('trade_name', trade_name, 'pix_key', pix_key, 'phone', phone, 'email', email)
  from company_settings where id and (is_staff() or my_client_id() is not null)
$$;

revoke execute on function public_company(), public_quote(text), submit_lead(text,text,text,text,text,text,text,text), portal_company() from public;
grant execute on function public_company(), public_quote(text), submit_lead(text,text,text,text,text,text,text,text) to anon, authenticated;
grant execute on function portal_company() to authenticated;
