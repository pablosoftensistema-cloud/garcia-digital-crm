-- Contas a pagar / despesas da Garcia Digital (pedido de Pablo em 22/12/2026).
-- O Financeiro tinha só cobranças a receber; agora tem também as despesas:
-- descrição, fornecedor, categoria, valor, vencimento, status, data/forma de
-- pagamento, recorrência mensal e observações. Financeiro continua somente
-- para administradores (RLS abaixo). Nenhum dado é criado por esta migration.

create table if not exists expenses (
  id                   uuid primary key default gen_random_uuid(),
  description          text not null,
  supplier             text,
  category             text not null default 'outros',
  amount               numeric(12,2) not null check (amount > 0),
  due_date             date not null,
  status               text not null default 'pending'
                         check (status in ('pending', 'paid', 'cancelled')),
  paid_at              date,
  payment_method       text check (payment_method in ('pix', 'card', 'cash', 'transfer', 'boleto')),
  recurring            boolean not null default false,
  recurrence_parent_id uuid references expenses(id) on delete set null,
  notes                text,
  created_by           uuid references profiles(id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- Vencida é derivada na tela (pending + due_date < hoje); o banco guarda só
-- pending/paid/cancelled para não precisar de rotina diária de atualização.
create index if not exists expenses_status_due_idx on expenses (status, due_date);
create index if not exists expenses_due_idx on expenses (due_date);
create index if not exists expenses_paid_at_idx on expenses (paid_at);
create index if not exists expenses_category_idx on expenses (category, due_date);

-- Recorrência mensal sem duplicar: cada conta recorrente gera no máximo uma
-- próxima conta (filha) por vencimento, mesmo com clique duplo ou reabertura.
create unique index if not exists expenses_recurrence_unique_idx
  on expenses (recurrence_parent_id, due_date)
  where recurrence_parent_id is not null;

alter table expenses enable row level security;

drop policy if exists expenses_admin on expenses;
create policy expenses_admin on expenses for all
  using (is_admin()) with check (is_admin());
