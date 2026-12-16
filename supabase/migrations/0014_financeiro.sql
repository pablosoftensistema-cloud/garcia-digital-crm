-- Lote 4 — Financeiro (itens 56–65).
-- Pix copia e cola + QR Pix gerados localmente a partir da chave já
-- cadastrada em company_settings.pix_key (nenhuma chave é criada aqui),
-- lembrete/régua de cobrança com links prontos de WhatsApp, recibo ao
-- baixar pagamento, fluxo de caixa do mês, ranking de inadimplência,
-- desconto por pagamento antecipado configurável, parcelamento de
-- orçamento (cálculo, sem tabela) e receita recorrente por cliente.
-- Financeiro continua somente para administradores (RLS abaixo).

-- ───────── Configuração do Pix e do desconto antecipado (56, 57, 63) ─────────
-- pix_key já existe desde a migration 0003; aqui entram o nome/cidade do
-- recebedor exigidos pelo BR Code e o desconto antecipado (0 = desligado,
-- nenhum desconto é inventado).
alter table company_settings add column if not exists pix_receiver_name text;
alter table company_settings add column if not exists pix_city text;
alter table company_settings add column if not exists early_discount_percent numeric(5,2)
  not null default 0 check (early_discount_percent >= 0 and early_discount_percent <= 100);
alter table company_settings add column if not exists early_discount_days int
  not null default 0 check (early_discount_days >= 0 and early_discount_days <= 90);

-- ───────── Baixa com desconto e recibo (60, 63) ─────────
-- discount_amount guarda o desconto efetivamente concedido na baixa, para
-- o fluxo de caixa e o recibo mostrarem o valor realmente recebido.
alter table payments add column if not exists discount_amount numeric(12,2)
  not null default 0 check (discount_amount >= 0);
alter table payments add column if not exists receipt_number text;
create index if not exists payments_receipt_idx on payments (receipt_number);
create index if not exists payments_status_due_idx on payments (status, due_date);
create index if not exists payments_paid_at_idx on payments (paid_at);
create index if not exists payments_client_idx on payments (client_id, due_date);

-- ───────── Régua de cobrança: registro do que já foi enviado (59) ─────────
create table if not exists payment_reminder_log (
  id         uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete cascade,
  stage      text not null check (stage in
               ('antes', 'vencimento', 'atraso_3', 'atraso_7', 'atraso_15', 'atraso_30')),
  sent_at    timestamptz not null default now(),
  sent_by    uuid references profiles(id),
  unique (payment_id, stage)
);
create index if not exists payment_reminder_log_payment_idx
  on payment_reminder_log (payment_id, sent_at desc);

-- ═════════ Segurança (RLS): financeiro somente para administradores ═════════
-- payments já tem payments_admin_all (0001) + leitura do próprio cliente no
-- portal (0004); company_settings já é leitura da equipe e escrita só do
-- administrador (0003) — a chave Pix continua configurável só pelo admin.
alter table payment_reminder_log enable row level security;

drop policy if exists payment_reminder_log_admin on payment_reminder_log;
create policy payment_reminder_log_admin on payment_reminder_log for all
  using (is_admin()) with check (is_admin());
