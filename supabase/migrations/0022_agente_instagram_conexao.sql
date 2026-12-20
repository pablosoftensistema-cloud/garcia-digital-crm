-- Agente Virtual do Instagram: conexão oficial com a Meta
-- (API do Instagram com login unificado / Login do Facebook para Empresas).
-- Guarda a conta conectada e o token de usuário do sistema do cliente.
-- O token fica só no servidor: a página do agente nunca seleciona access_token.
alter table public.instagram_agents
  add column if not exists ig_user_id text,
  add column if not exists ig_username text,
  add column if not exists access_token text,
  add column if not exists token_expires_at timestamptz,
  add column if not exists connected_at timestamptz,
  add column if not exists meta_business_id text;
create index if not exists instagram_agents_ig_user_idx
  on public.instagram_agents(ig_user_id);
