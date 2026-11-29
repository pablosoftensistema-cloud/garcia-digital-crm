# Garcia Digital · CRM

Plataforma própria de gestão comercial, relacionamento, contratos, chamados, documentos e financeiro.
Stack: Next.js 15, TypeScript, React 19, Tailwind CSS, Supabase (PostgreSQL, Auth, Storage) e Vercel.

## Módulos implementados

1. Estrutura do projeto, banco de dados, autenticação e segurança (RLS)
2. Painel com indicadores
3. Clientes, com avaliação interna confidencial (0 a 100 e 1 a 5 estrelas) exclusiva para administradores
4. Leads: funil por estágio, histórico de conversas e conversão em cliente
5. Contratos: valores, vigência, situação e geração das cobranças mensais
6. Chamados: protocolo, prioridade, responsável, notas internas e portal do cliente
7. Documentos: envio e download seguros (Supabase Storage), com opção de liberar ao cliente
8. Financeiro (somente administradores): cobranças, pagamentos, atrasos e receita recorrente
9. Agenda e relatórios: compromissos e indicadores por mês
10. Orçamentos: itens do catálogo, PDF para o cliente, aprovação com forma de pagamento (Pix, cartão ou dinheiro) e geração do contrato
11. Contrato padrão por cliente (imprimir ou salvar em PDF), preenchido com dados do cliente, produtos e valores
12. Produtos e serviços: catálogo com valores e importação por planilha CSV
13. Importação de contatos do celular (.vcf) como clientes ou leads
14. Mensagens: envio assistido pelo WhatsApp para os contatos escolhidos
15. Meu perfil (nome, cargo, telefone, senha) e Dados da empresa
16. Link público do orçamento (cliente vê e baixa o PDF sem login) e apresentação dos serviços sem valores
17. Captação: formulário público de contato que cria leads automaticamente
18. Marketing: campanha de 15 dias com artes, legendas e hashtags
19. Painel do cliente: login por CPF ou CNPJ, mensalidades, contratos, chamados e documentos

Migrações: `0001_schema_base.sql`, `0002_agenda.sql` e `0003_perfil_produtos_orcamentos.sql` e `0004_publico_portal_captacao.sql` (rodar nessa ordem no SQL Editor).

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

## Acesso dos clientes ao painel

1. No Supabase: Project Settings > API, copie a chave **service_role** (é secreta; nunca envie a ninguém nem publique).
2. Cole no `.env.local` em `SUPABASE_SERVICE_ROLE_KEY=` e também na Vercel (Settings > Environment Variables).
3. Na ficha do cliente (precisa ter CPF ou CNPJ cadastrado), clique em **Criar acesso**. O sistema mostra o usuário (CPF/CNPJ) e uma senha provisória, uma única vez, com botão para enviar pelo WhatsApp.

O cliente entra em `/login` com CPF ou CNPJ e só enxerga os próprios dados.

## Links públicos (orçamento, apresentação e formulário)

Os links enviados aos clientes (`/o/...`, `/apresentacao`, `/contato`) só funcionam para outras pessoas depois que o sistema estiver publicado (veja Publicação). Opcionalmente, defina `NEXT_PUBLIC_SITE_URL` com o endereço final.

## Usuário do portal (cliente), método manual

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

Automações, notificações por e-mail e integrações.
