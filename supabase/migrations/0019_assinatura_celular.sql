-- Assinatura digital de contratos pelo celular (link público por assinante)
-- Cliente, proprietário e CEO assinam pelo celular com nome, CPF validado,
-- selfie e assinatura desenhada. Evidências: IP, user agent, data/hora e
-- hash SHA-256 do documento. Idempotente.

-- A tabela de assinaturas pode nao existir se a 0013 nao rodou inteira:
-- cria completa aqui (idempotente) antes de acrescentar as colunas novas.
create table if not exists public.contract_signatures (
  id              uuid primary key default gen_random_uuid(),
  contract_id     uuid not null references public.contracts(id) on delete cascade,
  signer_name     text not null,
  signer_document text,
  signature_data  text not null,
  consent_text    text not null,
  user_agent      text,
  collected_by    uuid references public.profiles(id),
  signed_at       timestamptz not null default now()
);
create index if not exists contract_signatures_contract_idx
  on public.contract_signatures (contract_id, signed_at desc);
alter table public.contract_signatures enable row level security;
drop policy if exists contract_signatures_select on public.contract_signatures;
create policy contract_signatures_select on public.contract_signatures for select using (is_staff());
drop policy if exists contract_signatures_insert on public.contract_signatures;
create policy contract_signatures_insert on public.contract_signatures for insert with check (is_staff());
drop policy if exists contract_signatures_delete on public.contract_signatures;
create policy contract_signatures_delete on public.contract_signatures for delete using (is_admin());

alter table public.contract_signatures add column if not exists signer_role text;
alter table public.contract_signatures add column if not exists selfie_data text;
alter table public.contract_signatures add column if not exists ip_address text;
alter table public.contract_signatures add column if not exists document_hash text;

create table if not exists public.signature_links (
  id           uuid primary key default gen_random_uuid(),
  contract_id  uuid not null references public.contracts(id) on delete cascade,
  token        text unique not null,
  signer_role  text not null check (signer_role in ('cliente', 'proprietario', 'ceo')),
  signer_name  text,
  expires_at   timestamptz,
  used_at      timestamptz,
  created_by   uuid references public.profiles(id),
  created_at   timestamptz not null default now()
);
create index if not exists signature_links_contract_idx
  on public.signature_links (contract_id, created_at desc);

alter table public.signature_links enable row level security;

drop policy if exists signature_links_select on public.signature_links;
create policy signature_links_select on public.signature_links
  for select using (is_staff());
drop policy if exists signature_links_insert on public.signature_links;
create policy signature_links_insert on public.signature_links
  for insert with check (is_staff());
drop policy if exists signature_links_delete on public.signature_links;
create policy signature_links_delete on public.signature_links
  for delete using (is_admin());

-- Dados mínimos do contrato para a página pública de assinatura.
-- Nunca expõe CPF de representantes nem dados de outros contratos.
create or replace function public.public_signature_link(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.signature_links%rowtype;
  v_contract public.contracts%rowtype;
  v_client_name text;
  v_trade_name text;
begin
  if p_token is null or length(p_token) < 16 or length(p_token) > 128 then
    return null;
  end if;

  select * into v_link from public.signature_links where token = p_token;
  if not found then
    return null;
  end if;

  select * into v_contract from public.contracts where id = v_link.contract_id;
  if not found then
    return null;
  end if;

  select name into v_client_name from public.clients where id = v_contract.client_id;
  select trade_name into v_trade_name from public.company_settings where id = true;

  return jsonb_build_object(
    'contract_title', v_contract.title,
    'contract_description', v_contract.description,
    'monthly_value', v_contract.monthly_value,
    'setup_value', v_contract.setup_value,
    'recurring', v_contract.recurring,
    'start_date', v_contract.start_date,
    'end_date', v_contract.end_date,
    'client_name', v_client_name,
    'company_name', coalesce(v_trade_name, 'Garcia Digital'),
    'signer_role', v_link.signer_role,
    'signer_name', v_link.signer_name,
    'expired', (v_link.expires_at is not null and v_link.expires_at < now()),
    'used', (v_link.used_at is not null),
    'expires_at', v_link.expires_at
  );
end;
$$;

-- Registra a assinatura feita pelo celular e queima o link (uso único).
create or replace function public.submit_signature(
  p_token text,
  p_name text,
  p_document text,
  p_signature text,
  p_selfie text,
  p_consent text,
  p_ip text,
  p_user_agent text,
  p_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.signature_links%rowtype;
  v_signature_id uuid;
begin
  if p_token is null or length(p_token) < 16 or length(p_token) > 128 then
    return jsonb_build_object('ok', false, 'error', 'Link inválido.');
  end if;
  if p_name is null or length(trim(p_name)) < 3 or length(p_name) > 160 then
    return jsonb_build_object('ok', false, 'error', 'Informe seu nome completo.');
  end if;
  if p_document is null or length(regexp_replace(p_document, '\D', '', 'g')) <> 11 then
    return jsonb_build_object('ok', false, 'error', 'Informe um CPF válido.');
  end if;
  if p_signature is null or p_signature not like 'data:image/png;base64,%'
     or length(p_signature) > 600000 then
    return jsonb_build_object('ok', false, 'error', 'Assinatura inválida. Desenhe sua assinatura na tela.');
  end if;
  if p_selfie is null
     or (p_selfie not like 'data:image/jpeg;base64,%' and p_selfie not like 'data:image/png;base64,%')
     or length(p_selfie) > 1500000 then
    return jsonb_build_object('ok', false, 'error', 'Selfie inválida. Tire uma foto do seu rosto.');
  end if;
  if p_consent is null or length(trim(p_consent)) < 10 or length(p_consent) > 1000 then
    return jsonb_build_object('ok', false, 'error', 'É preciso concordar com a assinatura eletrônica.');
  end if;

  select * into v_link from public.signature_links where token = p_token for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Link inválido.');
  end if;
  if v_link.used_at is not null then
    return jsonb_build_object('ok', false, 'error', 'Este link já foi usado para assinar.');
  end if;
  if v_link.expires_at is not null and v_link.expires_at < now() then
    return jsonb_build_object('ok', false, 'error', 'Este link expirou. Peça um novo link à Garcia Digital.');
  end if;

  insert into public.contract_signatures (
    contract_id, signer_name, signer_document, signature_data, consent_text,
    user_agent, signer_role, selfie_data, ip_address, document_hash
  ) values (
    v_link.contract_id,
    trim(p_name),
    regexp_replace(p_document, '\D', '', 'g'),
    p_signature,
    trim(p_consent),
    left(coalesce(p_user_agent, ''), 400),
    v_link.signer_role,
    p_selfie,
    left(coalesce(p_ip, ''), 80),
    left(coalesce(p_hash, ''), 128)
  )
  returning id into v_signature_id;

  update public.signature_links set used_at = now() where id = v_link.id;

  return jsonb_build_object('ok', true, 'signature_id', v_signature_id, 'signed_at', now());
end;
$$;

revoke all on function public.public_signature_link(text) from public;
grant execute on function public.public_signature_link(text) to anon, authenticated;
revoke all on function public.submit_signature(text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.submit_signature(text, text, text, text, text, text, text, text, text) to anon, authenticated;
