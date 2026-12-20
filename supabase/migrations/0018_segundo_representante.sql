-- Segundo representante da empresa (CEO) nos contratos
alter table public.company_settings add column if not exists representative2_name text;
alter table public.company_settings add column if not exists representative2_document text;
alter table public.company_settings add column if not exists representative2_role text;
