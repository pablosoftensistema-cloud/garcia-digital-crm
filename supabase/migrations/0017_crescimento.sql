-- Lote 7 — Crescimento (itens 92, 97–100) + estruturas que dependem de
-- material real do Pablo (itens 8–12, 14 e 15).
-- 92 origem por canal também no Google/QR impresso · 97 Meta Ads só
-- preparação (nada aqui conecta conta, cria campanha ou gasta) ·
-- 98 remarketing configurável e DESLIGADO por padrão · 99 página do
-- parceiro com link/código de indicação · 100 ranking mensal de canal
-- (leitura no painel, a partir de leads.channel + orçamentos aprovados).
-- 8 depoimentos · 9 trabalhos/fotos · 10 avaliações do Google ·
-- 11 antes/depois · 12 vídeo · 14 promoção com contagem regressiva ·
-- 15 garantia/condições: estrutura pronta e OCULTA sem conteúdo real.
-- Nada é inventado: seção pública só aparece com conteúdo cadastrado
-- pelo administrador E ativado por ele.
--
-- Regras: páginas públicas leem apenas pelas funções security definer
-- no fim deste arquivo; CRM continua protegido por login/RLS; lead de
-- parceiro exige consentimento; pixel nunca carrega sem ID configurado,
-- remarketing ligado pelo admin e consentimento do visitante (app).

-- ───────── 92/100 · Canal de origem no lead ─────────
-- channel é o canal padronizado (?o= das páginas públicas); source
-- continua sendo o texto livre de origem. O trigger abaixo preenche
-- channel a partir de source quando ele não vem explícito, cobrindo
-- Fabrisia, contato, checklist, feira, agendamento e cadastro manual
-- sem mudar a assinatura de nenhuma função existente.
alter table leads add column if not exists channel text
  check (channel is null or channel in
    ('status','google','grupo','instagram','facebook','whatsapp','qr',
     'cartao','parceiro','indicacao','apresentacao','demonstracao'));

create or replace function lead_channel_from_source(p_source text) returns text
language plpgsql immutable as $$
declare s text := lower(coalesce(p_source, ''));
begin
  if s = '' then return null; end if;
  -- Canal explícito entre parênteses, ex.: "Fabrisia - Apresentação (google)".
  if s like '%(status)%'    then return 'status'; end if;
  if s like '%(google)%'    then return 'google'; end if;
  if s like '%(grupo)%'     then return 'grupo'; end if;
  if s like '%(instagram)%' then return 'instagram'; end if;
  if s like '%(facebook)%'  then return 'facebook'; end if;
  if s like '%(whatsapp)%'  then return 'whatsapp'; end if;
  if s like '%(qr)%'        then return 'qr'; end if;
  if s like '%(cartao)%' or s like '%(cartão)%' then return 'cartao'; end if;
  if s like '%(parceiro)%'  then return 'parceiro'; end if;
  -- Palavras-chave das origens já usadas no sistema e no cadastro manual.
  if s like '%parceiro%'    then return 'parceiro'; end if;
  if s like '%status%'      then return 'status'; end if;
  if s like '%grupo%'       then return 'grupo'; end if;
  if s like '%instagram%'   then return 'instagram'; end if;
  if s like '%facebook%'    then return 'facebook'; end if;
  if s like '%cartão%' or s like '%cartao%' then return 'cartao'; end if;
  if s like '%feira%' or s like '%qr code%' or s = 'qr' then return 'qr'; end if;
  if s like '%google%'      then return 'google'; end if;
  if s like '%indicação%' or s like '%indicacao%' then return 'indicacao'; end if;
  if s like '%whatsapp%'    then return 'whatsapp'; end if;
  if s like '%demonstra%'   then return 'demonstracao'; end if;
  if s like '%apresenta%' or s like '%checklist%' then return 'apresentacao'; end if;
  return null;  -- origem desconhecida/agendamento: sem canal, nunca chute
end $$;
revoke execute on function lead_channel_from_source(text) from public, anon, authenticated;

create or replace function leads_fill_channel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.channel is null then
    new.channel := lead_channel_from_source(new.source);
  end if;
  return new;
end $$;
revoke execute on function leads_fill_channel() from public, anon, authenticated;
drop trigger if exists leads_channel on leads;
create trigger leads_channel before insert or update of source, channel on leads
  for each row execute function leads_fill_channel();

-- Completa o canal dos leads que já existem (só onde dá para saber).
update leads set channel = lead_channel_from_source(source) where channel is null;
create index if not exists leads_channel_idx on leads (channel, created_at desc);

-- Eventos do funil/visitas aceitam os canais novos (facebook, whatsapp,
-- parceiro, indicacao). Mesma proteção e teto anti-abuso da 0011.
create or replace function log_fabrisia_event(p_event text, p_detail text, p_channel text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_channel text;
begin
  if p_event not in ('conversa', 'prompt_montado', 'lead_criado', 'demo_aba', 'visita') then return false; end if;
  if (select count(*) from fabrisia_events where created_at > now() - interval '1 hour') >= 2000 then
    return false;
  end if;
  v_channel := case when p_channel in
    ('status','google','grupo','instagram','facebook','whatsapp','qr','cartao',
     'parceiro','indicacao','apresentacao','demonstracao')
    then p_channel else null end;
  insert into fabrisia_events (event, detail, channel)
  values (p_event, nullif(left(trim(coalesce(p_detail, '')), 300), ''), v_channel);
  return true;
end $$;
revoke execute on function log_fabrisia_event(text, text, text) from public;
grant execute on function log_fabrisia_event(text, text, text) to anon, authenticated;

-- ───────── 99 · Parceiros locais ─────────
-- Parceiro tem código próprio e página pública /parceiro/<codigo>.
-- commission_note é só um combinado registrado em texto: nada aqui
-- calcula, cobra ou paga comissão.
create table if not exists partners (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (length(trim(name)) between 2 and 120),
  business_name   text check (business_name is null or length(trim(business_name)) between 2 and 120),
  phone           text,
  email           text,
  code            text not null
                  check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(code) between 3 and 40
                         and code not in ('garcia-digital','apresentacao','demonstracao','cartao',
                                          'agendar','portal','login','dashboard','contato','checklist','feira')),
  commission_note text,  -- combinado interno, nunca aparece na página pública
  notes           text,  -- observação interna
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index if not exists partners_code_key on partners (lower(code));
drop trigger if exists partners_updated on partners;
create trigger partners_updated before update on partners
  for each row execute function set_updated_at();

alter table leads add column if not exists partner_id uuid
  references partners(id) on delete set null;
create index if not exists leads_partner_idx on leads (partner_id, created_at desc);

-- Registro de indicação: visita anônima à página do parceiro e lead
-- deixado nela (com consentimento). Sem dado pessoal na visita.
create table if not exists partner_referrals (
  id         uuid primary key default gen_random_uuid(),
  partner_id uuid not null references partners(id) on delete cascade,
  lead_id    uuid references leads(id) on delete set null,
  kind       text not null check (kind in ('visita', 'lead')),
  created_at timestamptz not null default now()
);
create index if not exists partner_referrals_idx
  on partner_referrals (partner_id, kind, created_at desc);

-- ───────── 8/9/11 · Blocos de prova social da apresentação ─────────
-- Depoimento, trabalho/foto e antes/depois cadastrados pelo admin.
-- enabled nasce false: só aparece na apresentação o que o Pablo
-- cadastrar com conteúdo real e ativar.
create table if not exists presentation_blocks (
  id               uuid primary key default gen_random_uuid(),
  kind             text not null check (kind in ('depoimento', 'trabalho', 'antes_depois')),
  title            text check (title is null or length(trim(title)) between 1 and 160),
  body             text check (body is null or length(body) <= 1000),
  author_name      text check (author_name is null or length(trim(author_name)) between 1 and 120),
  author_business  text check (author_business is null or length(trim(author_business)) between 1 and 120),
  rating           int check (rating is null or rating between 1 and 5),
  image_url        text check (image_url is null or image_url like 'https://%'),
  image_before_url text check (image_before_url is null or image_before_url like 'https://%'),
  image_after_url  text check (image_after_url is null or image_after_url like 'https://%'),
  link_url         text check (link_url is null or link_url like 'https://%'),
  enabled          boolean not null default false,
  position         int not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists presentation_blocks_idx
  on presentation_blocks (kind, enabled, position, created_at);
drop trigger if exists presentation_blocks_updated on presentation_blocks;
create trigger presentation_blocks_updated before update on presentation_blocks
  for each row execute function set_updated_at();

-- ───────── 10/12/14/15/98 · Configurações de crescimento ─────────
-- Linha única, tudo desligado/vazio por padrão. O remarketing (98) só
-- entrega o ID do pixel para a página quando remarketing_enabled está
-- ligado pelo admin E o ID está preenchido; mesmo assim o app só
-- carrega o pixel depois do consentimento do visitante.
create table if not exists growth_settings (
  id                  boolean primary key default true check (id),
  -- 98 · Remarketing (Meta Pixel / Google Ads), desligado por padrão
  remarketing_enabled boolean not null default false,
  meta_pixel_id       text check (meta_pixel_id is null or meta_pixel_id ~ '^[0-9]{5,20}$'),
  google_ads_id       text check (google_ads_id is null or google_ads_id ~ '^AW-[0-9]{5,20}$'),
  -- 10 · Avaliações do Google (nota/contagem reais, informadas pelo admin)
  google_reviews_url   text check (google_reviews_url is null or google_reviews_url like 'https://%'),
  google_rating        numeric(2,1) check (google_rating is null or google_rating between 0 and 5),
  google_reviews_count int check (google_reviews_count is null or google_reviews_count >= 0),
  -- 12 · Vídeo de apresentação (YouTube/Vimeo, validado no app)
  video_enabled       boolean not null default false,
  video_title         text check (video_title is null or length(trim(video_title)) between 1 and 160),
  video_url           text check (video_url is null or video_url like 'https://%'),
  -- 14 · Promoção com contagem regressiva (só com prazo real no futuro)
  promo_enabled       boolean not null default false,
  promo_title         text check (promo_title is null or length(trim(promo_title)) between 1 and 160),
  promo_text          text check (promo_text is null or length(promo_text) <= 600),
  promo_ends_at       timestamptz,
  -- 15 · Garantia/condições (texto real definido pelo Pablo)
  guarantee_enabled   boolean not null default false,
  guarantee_title     text check (guarantee_title is null or length(trim(guarantee_title)) between 1 and 160),
  guarantee_text      text check (guarantee_text is null or length(guarantee_text) <= 2000),
  updated_at          timestamptz not null default now()
);
insert into growth_settings (id) values (true) on conflict (id) do nothing;
drop trigger if exists growth_settings_updated on growth_settings;
create trigger growth_settings_updated before update on growth_settings
  for each row execute function set_updated_at();

-- ───────── Segurança (RLS) ─────────
alter table partners            enable row level security;
alter table partner_referrals   enable row level security;
alter table presentation_blocks enable row level security;
alter table growth_settings     enable row level security;

-- Parceiros e blocos: equipe gerencia, exclusão só do administrador.
-- Página pública nunca lê a tabela: só pelas funções abaixo.
drop policy if exists partners_staff on partners;
create policy partners_staff on partners for select using (is_staff());
drop policy if exists partners_insert on partners;
create policy partners_insert on partners for insert with check (is_admin());
drop policy if exists partners_update on partners;
create policy partners_update on partners for update using (is_admin()) with check (is_admin());
drop policy if exists partners_delete on partners;
create policy partners_delete on partners for delete using (is_admin());

drop policy if exists partner_referrals_staff on partner_referrals;
create policy partner_referrals_staff on partner_referrals for select using (is_staff());
drop policy if exists partner_referrals_delete on partner_referrals;
create policy partner_referrals_delete on partner_referrals for delete using (is_admin());

drop policy if exists presentation_blocks_staff on presentation_blocks;
create policy presentation_blocks_staff on presentation_blocks for select using (is_staff());
drop policy if exists presentation_blocks_insert on presentation_blocks;
create policy presentation_blocks_insert on presentation_blocks for insert with check (is_admin());
drop policy if exists presentation_blocks_update on presentation_blocks;
create policy presentation_blocks_update on presentation_blocks for update using (is_admin()) with check (is_admin());
drop policy if exists presentation_blocks_delete on presentation_blocks;
create policy presentation_blocks_delete on presentation_blocks for delete using (is_admin());

-- Configurações: equipe lê (para ver o estado), só admin altera.
drop policy if exists growth_settings_staff on growth_settings;
create policy growth_settings_staff on growth_settings for select using (is_staff());
drop policy if exists growth_settings_update on growth_settings;
create policy growth_settings_update on growth_settings for update
  using (is_admin()) with check (is_admin());

-- ───────── Funções públicas (security definer) ─────────

-- Configuração pública de crescimento: devolve SOMENTE seção ligada e
-- com conteúdo real. Sem conteúdo, devolve objeto vazio e a
-- apresentação fica exatamente como está hoje.
create or replace function public_growth() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'remarketing', case when remarketing_enabled
                          and (meta_pixel_id is not null or google_ads_id is not null)
                        then jsonb_strip_nulls(jsonb_build_object(
                               'meta_pixel_id', meta_pixel_id,
                               'google_ads_id', google_ads_id))
                        end,
    'google_reviews', case when google_reviews_url is not null
                             and google_rating is not null
                           then jsonb_strip_nulls(jsonb_build_object(
                                  'url', google_reviews_url,
                                  'rating', google_rating,
                                  'count', google_reviews_count))
                           end,
    'video', case when video_enabled and video_url is not null
                  then jsonb_strip_nulls(jsonb_build_object(
                         'title', video_title, 'url', video_url))
                  end,
    'promo', case when promo_enabled and promo_title is not null
                    and promo_ends_at is not null and promo_ends_at > now()
                  then jsonb_strip_nulls(jsonb_build_object(
                         'title', promo_title, 'text', promo_text,
                         'ends_at', promo_ends_at))
                  end,
    'guarantee', case when guarantee_enabled and guarantee_text is not null
                      then jsonb_strip_nulls(jsonb_build_object(
                             'title', guarantee_title, 'text', guarantee_text))
                      end
  ))
  from growth_settings where id
$$;

-- Blocos ativos e completos: depoimento exige texto e autor, trabalho
-- exige título e foto, antes/depois exige as duas fotos. Bloco
-- incompleto nunca aparece, mesmo se for ativado por engano.
create or replace function public_presentation_blocks() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'id', id, 'kind', kind, 'title', title, 'body', body,
           'author_name', author_name, 'author_business', author_business,
           'rating', rating, 'image_url', image_url,
           'image_before_url', image_before_url,
           'image_after_url', image_after_url, 'link_url', link_url))
         order by kind, position, created_at), '[]'::jsonb)
  from presentation_blocks
  where enabled
    and case kind
          when 'depoimento'   then body is not null and author_name is not null
          when 'trabalho'     then title is not null and image_url is not null
          when 'antes_depois' then image_before_url is not null and image_after_url is not null
        end
$$;

-- Página do parceiro: só nome/negócio de parceiro ativo. Código
-- inexistente ou parceiro desativado devolve null (página genérica).
create or replace function public_partner(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object(
           'name', name, 'business_name', business_name, 'code', code))
  from partners
  where active and lower(code) = lower(trim(coalesce(p_code, '')))
$$;

-- Visita anônima à página do parceiro (sem dado pessoal), com teto
-- anti-abuso igual ao do contador de visitas.
create or replace function log_partner_visit(p_code text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_partner uuid;
begin
  select id into v_partner from partners
   where active and lower(code) = lower(trim(coalesce(p_code, '')));
  if v_partner is null then return false; end if;
  if (select count(*) from partner_referrals
       where kind = 'visita' and created_at > now() - interval '1 hour') >= 2000 then
    return false;
  end if;
  insert into partner_referrals (partner_id, kind) values (v_partner, 'visita');
  return true;
end $$;

-- Lead indicado pelo parceiro: exige consentimento explícito, tem
-- honeypot e o mesmo teto de leads de formulário das outras captações.
-- O lead nasce com canal 'parceiro' e partner_id, para o ranking (100)
-- e para o Pablo saber de qual parceiro veio.
create or replace function submit_partner_lead(
  p_code text, p_name text, p_phone text, p_message text,
  p_consent boolean, p_hp text
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_partner partners%rowtype;
  v_lead uuid;
  v_owner uuid;
begin
  if coalesce(p_hp, '') <> '' then return true; end if;  -- campo-armadilha anti-robô
  if p_consent is not true then return false; end if;
  if length(trim(coalesce(p_name, ''))) < 2
     or length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 10 then
    return false;
  end if;
  select * into v_partner from partners
   where active and lower(code) = lower(trim(coalesce(p_code, '')));
  if not found then return false; end if;
  if (select count(*) from leads where from_form and created_at > now() - interval '1 hour') >= 40 then
    return false;
  end if;
  select id into v_owner from profiles
   where role = 'admin' and active order by full_name limit 1;
  insert into leads (name, phone, notes, source, stage, from_form, owner_id, channel, partner_id)
  values (
    left(trim(p_name), 120),
    left(trim(p_phone), 40),
    nullif(left(trim(coalesce(p_message, '')), 1000), ''),
    left('Parceiro - ' || coalesce(v_partner.business_name, v_partner.name)
         || ' (' || v_partner.code || ')', 80),
    'new', true, v_owner, 'parceiro', v_partner.id
  )
  returning id into v_lead;
  insert into partner_referrals (partner_id, lead_id, kind)
  values (v_partner.id, v_lead, 'lead');
  return true;
end $$;

revoke execute on function public_growth(), public_presentation_blocks(),
  public_partner(text), log_partner_visit(text),
  submit_partner_lead(text,text,text,text,boolean,text) from public;
grant execute on function public_growth(), public_presentation_blocks(),
  public_partner(text), log_partner_visit(text),
  submit_partner_lead(text,text,text,text,boolean,text) to anon, authenticated;
