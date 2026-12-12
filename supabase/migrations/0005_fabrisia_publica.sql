-- Fabrisia pública na apresentação: catálogo ativo visível para visitantes.
-- Expõe somente nome, descrição, preço e recorrência dos produtos ativos.
-- Nenhum outro dado do CRM fica acessível sem login.

create or replace function public_products() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'name', name,
        'description', description,
        'price', price,
        'recurring', recurring
      ) order by name
    ),
    '[]'::jsonb
  )
  from products
  where active
$$;

revoke execute on function public_products() from public;
grant execute on function public_products() to anon, authenticated;
