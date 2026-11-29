# Garcia Digital · CRM

Plataforma própria de gestão comercial, relacionamento, contratos, chamados, documentos e financeiro.
Stack: Next.js 15, TypeScript, React 19, Tailwind CSS, Supabase (PostgreSQL, Auth, Storage) e Vercel.

## Etapas já implementadas

1. Estrutura do projeto e ambiente
2. Banco de dados completo, autenticação e políticas de segurança (RLS)
3. Layout principal e painel com indicadores
4. Cadastro, busca e edição de clientes
5. Avaliação interna (0 a 100 e 1 a 5 estrelas), exclusiva para administradores
6. Leads e gestão comercial: funil por estágio, histórico de conversas e conversão em cliente

Contratos, chamados, documentos, financeiro e agenda já têm tabelas e regras de acesso no banco;
as telas serão construídas nas próximas etapas (aparecem no menu como "em construção").

## Como rodar

1. Instale as dependências: `npm install`
2. Crie um projeto em https://supabase.com
3. No painel do Supabase, abra **SQL Editor**, cole o conteúdo de `supabase/migrations/0001_schema_base.sql` e execute
4. Copie `.env.example` para `.env.local` e preencha a URL e a chave `anon` (Project Settings > API)
5. Em **Authentication > Users**, crie os usuários da equipe (e-mail e senha)
6. Torne você e seu sócio administradores, no SQL Editor:

```sql
update profiles set role = 'admin', full_name = 'Seu Nome'
where id = (select id from auth.users where email = 'voce@garciadigital.com');
```

7. Rode `npm run dev` e acesse http://localhost:3000

Novos usuários entram como **funcionários**. Só administradores alteram perfis de acesso.

## Usuário do portal (cliente)

Crie o usuário em Authentication > Users e vincule ao cadastro do cliente:

```sql
update profiles set role = 'client', client_id = '<id-do-cliente>'
where id = (select id from auth.users where email = 'cliente@empresa.com');
```

## Segurança

- As avaliações ficam na tabela `client_ratings`, separada, com política que só libera administradores.
  Mesmo que a tela falhe, o banco bloqueia o acesso de funcionários e clientes.
- Financeiro (`payments`) é restrito a administradores. Contratos: funcionários leem, administradores alteram.
- Clientes do portal só enxergam o próprio cadastro, os próprios chamados e documentos marcados como visíveis.
- Nunca publique a chave `service_role`. Este projeto usa apenas a chave `anon`.

## Publicação (Vercel)

Envie o código ao GitHub, importe o repositório na Vercel e cadastre as duas variáveis de ambiente
(`NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`).

## Próximas etapas

Contratos, chamados com portal do cliente, documentos (Storage), financeiro e relatórios.
