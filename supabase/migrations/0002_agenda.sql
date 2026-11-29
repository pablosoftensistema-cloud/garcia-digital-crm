-- Agenda: compromissos, reuniões e retornos comerciais
create type appointment_kind as enum ('meeting', 'call', 'followup', 'deadline', 'other');

create table appointments (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  kind       appointment_kind not null default 'meeting',
  starts_at  timestamptz not null,
  notes      text,
  client_id  uuid references clients(id) on delete set null,
  lead_id    uuid references leads(id) on delete set null,
  owner_id   uuid references profiles(id),
  done       boolean not null default false,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index appointments_starts_idx on appointments (starts_at);
create trigger appointments_updated before update on appointments for each row execute function set_updated_at();

alter table appointments enable row level security;
create policy appointments_staff on appointments for all using (is_staff()) with check (is_staff());
