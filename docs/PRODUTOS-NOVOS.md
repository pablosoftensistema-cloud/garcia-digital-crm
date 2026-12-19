# Produtos novos para vender — Lote 6

Itens **76–82, 84, 86, 88 e 90** das 100 melhorias. Ficaram fora, por
decisão do Pablo e **não foram implementados**: 83, 85, 87 e 89.

Pré-requisito para subir: aplicar a migration
`supabase/migrations/0016_produtos_novos.sql` no Supabase (depois da
0015 do Lote 5). Sem a migration, as telas novas abrem vazias/erro de
consulta e as páginas públicas respondem 404 — nada do sistema atual
quebra.

## Como ativar para um cliente

1. Equipe: **Produtos novos** (`/produtos-novos`) → escolha o cliente.
2. Preencha nome do negócio, endereço público (`/negocio/<slug>`),
   WhatsApp, serviços e a base pública da Fabrisia do cliente.
3. Ligue só os produtos vendidos para aquele cliente (flags 76, 77, 78,
   82, 84, 86, 88) e registre a mensalidade da Fabrisia, se houver —
   é **só configuração**: nada cobra nem gera cobrança automática.
4. Cadastre itens/fichas/estoque/etc. O cliente também gerencia o
   próprio negócio em **Portal → Meus produtos** (`/portal/produtos`),
   sem poder trocar endereço, ligar/desligar produto ou mexer na
   mensalidade.
5. Compartilhe os links/QR Codes mostrados na tela de gestão (QR local,
   sem serviço externo): mesa, balcão, vitrine, status do WhatsApp.

## O que cada item faz

| Item | Produto | Página pública | Gestão |
|---|---|---|---|
| 76 | Fabrisia de cada cliente | `/negocio/<slug>` (chat + voz, mesma voz/tom) | base pública + serviços + mensalidade (config) |
| 77 | Cardápio digital | `/negocio/<slug>/cardapio` + pedido no WhatsApp | itens por categoria, preço opcional, estoque opcional |
| 78 | Catálogo digital | `/negocio/<slug>/catalogo` + pedido no WhatsApp | idem, com foto por link https |
| 79 | Ordem de serviço | `/os/<token>` (acompanhamento sem login) | situação, diagnóstico, orçamento, link p/ WhatsApp |
| 80 | Ficha/prontuário | — (interno, sem página pública) | ficha + atendimentos, alertas, retorno |
| 81 | Estoque simples | — (interno) | quantidade, mínimo com alerta, movimentos |
| 82 | Promoções relâmpago | `/negocio/<slug>/promocoes` com contagem regressiva | janela início/fim + preço promocional |
| 84 | Fidelidade digital | `/negocio/<slug>/fidelidade` e cartão `/fidelidade/<token>` | carimbar, tirar carimbo, resgatar |
| 86 | Enquetes | `/negocio/<slug>/enquetes` | pergunta, opções, resultado público ou interno |
| 88 | Lista de presentes | `/negocio/<slug>/presentes` com reserva | listas, itens, reservas e situação |
| 90 | Multilíngue PT/EN/ES | `/apresentacao?lang=en` ou `?lang=es` | dicionário em `src/lib/i18n.ts` |

Pedidos, votos, reservas e cartões nascem com **nome, WhatsApp e
consentimento**, honeypot, mesma origem e limite por IP — o mesmo
padrão do agendamento público e da Fabrisia pública. Preço, estoque,
janela de promoção, um voto por telefone e quantidade de presentes são
conferidos no banco (funções da migration 0016), nunca confiando no
navegador. O pedido é registrado no CRM e confirmado pelo visitante no
WhatsApp do negócio (mensagem pronta); nenhum envio automático é feito.

## Segurança e isolamento

- Cada registro pertence a um `client_id`. RLS: equipe gerencia tudo; o
  cliente do portal só enxerga/altera o próprio negócio.
- Página pública lê só pelas funções `public_business_page` /
  `public_business_assistant`: seções ligadas + itens disponíveis.
  Ficha (80), estoque interno (81), votos, reservas e mensalidade
  nunca aparecem publicamente.
- A base da Fabrisia do cliente é **texto público**: orientar o cliente
  a não colocar senha, custo ou dado interno. Ela responde só com essa
  base + itens publicados, sem inventar preço/serviço, e direciona
  pedido/negociação ao WhatsApp do negócio.
- Link de ordem de serviço e cartão fidelidade usam token aleatório
  (UUID) e mostram só aquele registro.

## Limitações conhecidas

- **90**: a tradução cobre a página de apresentação. Calculador de
  orçamento, demonstração, checklist, catálogo (textos cadastrados) e a
  conversa/voz da Fabrisia seguem em português — voz e tom dela não
  foram alterados.
- **76**: a mensalidade é apenas registrada; cobrança continua pelo
  financeiro/contratos existentes, manualmente.
- **77/78/82**: sem pagamento online; o fechamento é no WhatsApp.
  Foto do item é por link https (sem upload novo neste lote).
- **84**: telefone já cadastrado não devolve o link do cartão (evita
  alguém pegar o cartão sabendo o telefone); o negócio reenvia o link
  pela tela de gestão.
- Estoque do item público (77/78/82) e estoque interno (81) são
  controles separados: o primeiro baixa no pedido público; o segundo é
  o controle geral com movimentos.
