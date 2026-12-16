-- Lote 3 — CRM forte (itens 37-42, 44-55).
-- Busca global, modelos de WhatsApp, importação/exportação, notificações,
-- meta mensal, etiquetas, motivo de perda, tempo por etapa, valor ponderado,
-- tarefas, linha do tempo, anexos no lead, duplicar/validade de orçamento,
-- proposta de 1 página e assinatura simples de contrato.
-- Tudo interno (equipe logada); financeiro continua só para administradores.

-- ───────── Leads: motivo de perda e marcos de etapa (46, 47) ─────────
alter table leads add column if not exists loss_reason text;
alter table leads add column if not exists loss_detail text;
alter table leads add column if not exists stage_changed_at timestamptz;
alter table leads add column if not exists won_at timestamptz;
alter table leads add column if not exists lost_at timestamptz;

update leads set stage_changed_at = coalesce(stage_changed_at, updated_at, created_at);
update leads set won_at = coalesce(won_at, updated_at) where stage = 'won';
update leads set lost_at = coalesce(lost_at, updated_at) where stage = 'lost';

create table if not exists lead_stage_history (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid not null references leads(id) on delete cascade,
  stage      lead_stage not null,
  entered_at timestamptz not null default now(),
  exited_at  timestamptz,
  changed_by uuid references profiles(id)
);
create index if not exists lead_stage_history_lead_idx on lead_stage_history (lead_id, entered_at);
create index if not exists lead_stage_history_stage_idx on lead_stage_history (stage, entered_at);

-- Para leads antigos, o período atual começa (aproximadamente) na última
-- atualização conhecida; daqui em diante o gatilho registra cada mudança.
insert into lead_stage_history (lead_id, stage, entered_at)
select l.id, l.stage, coalesce(l.stage_changed_at, l.updated_at, l.created_at)
from leads l
where not exists (select 1 from lead_stage_history h where h.lead_id = l.id);

create or replace function leads_stage_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    new.stage_changed_at := now();
    if new.stage = 'won' then new.won_at := coalesce(new.won_at, now()); end if;
    if new.stage = 'lost' then new.lost_at := coalesce(new.lost_at, now()); end if;
    if tg_op = 'UPDATE' and old.stage = 'won' and new.stage <> 'won' then new.won_at := null; end if;
    if tg_op = 'UPDATE' and old.stage = 'lost' and new.stage <> 'lost' then
      new.lost_at := null; new.loss_reason := null; new.loss_detail := null;
    end if;
  end if;
  return new;
end $$;

create or replace function leads_stage_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into lead_stage_history (lead_id, stage, entered_at, changed_by)
    values (new.id, new.stage, coalesce(new.stage_changed_at, now()), auth.uid());
  elsif new.stage is distinct from old.stage then
    update lead_stage_history set exited_at = now()
     where lead_id = new.id and exited_at is null;
    insert into lead_stage_history (lead_id, stage, entered_at, changed_by)
    values (new.id, new.stage, now(), auth.uid());
  end if;
  return new;
end $$;
revoke execute on function leads_stage_guard(), leads_stage_history() from public, anon, authenticated;

drop trigger if exists leads_stage_guard on leads;
create trigger leads_stage_guard before insert or update on leads
  for each row execute function leads_stage_guard();
drop trigger if exists leads_stage_history on leads;
create trigger leads_stage_history after insert or update on leads
  for each row execute function leads_stage_history();

-- ───────── Etiquetas coloridas nos leads (45) ─────────
create table if not exists lead_tags (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  color      text not null default '#1F6F5C' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create table if not exists lead_tag_links (
  lead_id    uuid not null references leads(id) on delete cascade,
  tag_id     uuid not null references lead_tags(id) on delete cascade,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  primary key (lead_id, tag_id)
);
insert into lead_tags (name, color) values
  ('Quente', '#B42318'), ('Morno', '#B4531C'), ('Frio', '#2563EB'),
  ('VIP', '#7C3AED'), ('Aguardando retorno', '#0E7490'), ('Indicação', '#1F6F5C')
on conflict (name) do nothing;

-- ───────── Modelos de WhatsApp por situação (38) ─────────
create table if not exists whatsapp_templates (
  id         uuid primary key default gen_random_uuid(),
  situation  text not null,
  title      text not null,
  body       text not null,
  active     boolean not null default true,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (situation, title)
);
drop trigger if exists whatsapp_templates_updated on whatsapp_templates;
create trigger whatsapp_templates_updated before update on whatsapp_templates
  for each row execute function set_updated_at();

insert into whatsapp_templates (situation, title, body) values
  ('primeiro_contato', 'Primeiro contato',
   'Olá, {nome}! Aqui é da Garcia Digital. Vi seu interesse e queria entender melhor o que você precisa para o seu negócio. Podemos conversar por aqui?'),
  ('apresentacao', 'Enviar apresentação',
   'Olá, {nome}! Aqui é da Garcia Digital. Preparei uma apresentação do que fazemos (sites, lojas virtuais, aplicativos e identidade visual): {apresentacao}'),
  ('retorno', 'Retorno gentil',
   'Olá, {nome}! Tudo bem? Passando para saber se ainda faz sentido conversarmos sobre o seu projeto. Quer que eu te mande mais detalhes?'),
  ('proposta_enviada', 'Proposta enviada',
   'Olá, {nome}! Acabei de te enviar a proposta da Garcia Digital. Dá uma olhada com calma e me conta o que achou — ajusto o que precisar.'),
  ('negociacao', 'Em negociação',
   'Olá, {nome}! Sobre a proposta: consigo manter as condições combinadas se fecharmos ainda esta semana. Quer que eu prepare o contrato?'),
  ('lembrete_reuniao', 'Lembrete de reunião',
   'Olá, {nome}! Passando para confirmar nosso compromisso. Se precisar remarcar, é só me avisar por aqui.'),
  ('pos_venda', 'Pós-venda',
   'Olá, {nome}! Como está indo com o projeto? Se precisar de qualquer ajuste ou tiver alguma dúvida, é só chamar.'),
  ('chamado_resolvido', 'Chamado resolvido',
   'Olá, {nome}! Seu chamado foi resolvido por aqui. Confere se ficou tudo certo e me avisa, por favor.')
on conflict (situation, title) do nothing;

-- ───────── Meta mensal de leads e vendas (44) ─────────
create table if not exists monthly_goals (
  id               uuid primary key default gen_random_uuid(),
  month            date not null unique check (extract(day from month) = 1),
  leads_goal       int not null default 0 check (leads_goal >= 0),
  sales_goal       int not null default 0 check (sales_goal >= 0),
  sales_value_goal numeric(12,2) check (sales_value_goal is null or sales_value_goal >= 0),
  created_by       uuid references profiles(id),
  updated_at       timestamptz not null default now()
);
drop trigger if exists monthly_goals_updated on monthly_goals;
create trigger monthly_goals_updated before update on monthly_goals
  for each row execute function set_updated_at();

-- ───────── Tarefas com prazo e responsável (49) ─────────
create table if not exists crm_tasks (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  description  text,
  due_date     date,
  priority     text not null default 'normal' check (priority in ('baixa', 'normal', 'alta')),
  status       text not null default 'open' check (status in ('open', 'done')),
  assignee_id  uuid references profiles(id) on delete set null,
  lead_id      uuid references leads(id) on delete cascade,
  client_id    uuid references clients(id) on delete cascade,
  created_by   uuid references profiles(id),
  completed_at timestamptz,
  completed_by uuid references profiles(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists crm_tasks_due_idx on crm_tasks (status, due_date);
create index if not exists crm_tasks_assignee_idx on crm_tasks (assignee_id, status);
create index if not exists crm_tasks_lead_idx on crm_tasks (lead_id);
create index if not exists crm_tasks_client_idx on crm_tasks (client_id);
drop trigger if exists crm_tasks_updated on crm_tasks;
create trigger crm_tasks_updated before update on crm_tasks
  for each row execute function set_updated_at();

-- ───────── Anexos no lead: foto/PDF/áudio + transcrição (51) ─────────
alter table documents add column if not exists lead_id uuid references leads(id) on delete cascade;
alter table documents add column if not exists transcript text;
create index if not exists documents_lead_idx on documents (lead_id);

-- ───────── Assinatura simples de contrato pelo celular (55) ─────────
create table if not exists contract_signatures (
  id              uuid primary key default gen_random_uuid(),
  contract_id     uuid not null references contracts(id) on delete cascade,
  signer_name     text not null,
  signer_document text,
  signature_data  text not null,          -- desenho em PNG (data URL), conferido no servidor
  consent_text    text not null,
  user_agent      text,
  collected_by    uuid references profiles(id),
  signed_at       timestamptz not null default now()
);
create index if not exists contract_signatures_contract_idx
  on contract_signatures (contract_id, signed_at desc);

-- ═════════ Segurança (RLS): tudo interno, equipe logada ═════════
alter table lead_stage_history  enable row level security;
alter table lead_tags           enable row level security;
alter table lead_tag_links      enable row level security;
alter table whatsapp_templates  enable row level security;
alter table monthly_goals       enable row level security;
alter table crm_tasks           enable row level security;
alter table contract_signatures enable row level security;

drop policy if exists stage_history_select on lead_stage_history;
create policy stage_history_select on lead_stage_history for select using (is_staff());

drop policy if exists lead_tags_select on lead_tags;
drop policy if exists lead_tags_insert on lead_tags;
drop policy if exists lead_tags_update on lead_tags;
drop policy if exists lead_tags_delete on lead_tags;
create policy lead_tags_select on lead_tags for select using (is_staff());
create policy lead_tags_insert on lead_tags for insert with check (is_staff());
create policy lead_tags_update on lead_tags for update using (is_staff()) with check (is_staff());
create policy lead_tags_delete on lead_tags for delete using (is_admin());

drop policy if exists lead_tag_links_staff on lead_tag_links;
create policy lead_tag_links_staff on lead_tag_links for all
  using (is_staff()) with check (is_staff());

-- Modelos e metas: equipe usa, administrador altera
drop policy if exists whatsapp_templates_select on whatsapp_templates;
drop policy if exists whatsapp_templates_admin_write on whatsapp_templates;
create policy whatsapp_templates_select on whatsapp_templates for select using (is_staff());
create policy whatsapp_templates_admin_write on whatsapp_templates for all
  using (is_admin()) with check (is_admin());

drop policy if exists monthly_goals_select on monthly_goals;
drop policy if exists monthly_goals_admin_write on monthly_goals;
create policy monthly_goals_select on monthly_goals for select using (is_staff());
create policy monthly_goals_admin_write on monthly_goals for all
  using (is_admin()) with check (is_admin());

drop policy if exists crm_tasks_select on crm_tasks;
drop policy if exists crm_tasks_insert on crm_tasks;
drop policy if exists crm_tasks_update on crm_tasks;
drop policy if exists crm_tasks_delete on crm_tasks;
create policy crm_tasks_select on crm_tasks for select using (is_staff());
create policy crm_tasks_insert on crm_tasks for insert with check (is_staff());
create policy crm_tasks_update on crm_tasks for update using (is_staff()) with check (is_staff());
create policy crm_tasks_delete on crm_tasks for delete
  using (is_admin() or created_by = auth.uid());

-- Assinatura: equipe coleta e consulta; só administrador apaga
drop policy if exists contract_signatures_select on contract_signatures;
drop policy if exists contract_signatures_insert on contract_signatures;
drop policy if exists contract_signatures_delete on contract_signatures;
create policy contract_signatures_select on contract_signatures for select using (is_staff());
create policy contract_signatures_insert on contract_signatures for insert with check (is_staff());
create policy contract_signatures_delete on contract_signatures for delete using (is_admin());
