-- Usuários/funcionários: função (departamento) e módulos liberados por pessoa.
-- allowed_modules null = todos os módulos (não quebra usuários atuais).
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists department text;
alter table public.profiles add column if not exists allowed_modules text[];

-- Preenche o e-mail de quem já existe a partir do login
update public.profiles p set email = u.email
from auth.users u
where u.id = p.id and p.email is null;

-- Policies de profiles (padrão existente: is_staff()/is_admin()).
-- Admin gerencia a equipe; cada um continua vendo o próprio perfil.
alter table public.profiles enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select using (id = auth.uid() or is_staff());

drop policy if exists profiles_insert_admin on public.profiles;
create policy profiles_insert_admin on public.profiles
  for insert with check (is_admin());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update using (is_admin()) with check (is_admin());

drop policy if exists profiles_delete_admin on public.profiles;
create policy profiles_delete_admin on public.profiles
  for delete using (is_admin());

-- Funcionário não pode se dar função/módulos novos editando o próprio perfil.
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.id := old.id;
    new.role := old.role;
    new.client_id := old.client_id;
    new.active := old.active;
    new.department := old.department;
    new.allowed_modules := old.allowed_modules;
    new.email := old.email;
  end if;
  return new;
end $$;
revoke execute on function public.profiles_guard() from public, anon, authenticated;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();
