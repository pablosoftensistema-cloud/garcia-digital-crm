# Lote 7 — Crescimento

Migration: `supabase/migrations/0017_crescimento.sql` (aplicar antes do deploy).
Tela interna: `/crescimento` (só administrador). Ranking no `/dashboard`.

## Itens

- **92 Origem por canal** — canais padronizados em `src/lib/channel.ts`
  (`status, google, grupo, instagram, facebook, whatsapp, qr, cartao,
  parceiro, indicacao, apresentacao, demonstracao`). O `?o=` acompanha
  apresentação → demonstração/contato/checklist/agendamento/cartão,
  Fabrisia, contato e captação (checklist/feira). `leads.channel` é
  preenchido por trigger a partir da origem (com backfill) e pode ser
  ajustado no cadastro manual do lead. Links prontos por canal e QR
  impresso em `/crescimento`.
- **95/96 Google** — postagens/calendário continuam fora do sistema;
  o CRM só oferece o link `apresentacao?o=google` (Marketing e
  Crescimento) para a origem cair no ranking. Sem duplicação.
- **97 Meta Ads** — só checklist de preparação em `/crescimento`.
  Nenhuma conta conectada, campanha ou gasto.
- **98 Remarketing** — `growth_settings` (desligado por padrão).
  `public_growth()` só entrega o ID com remarketing ligado pelo admin
  e ID cadastrado; o componente `Remarketing` só carrega o pixel após
  consentimento do visitante (aceitar/recusar guardado no navegador).
  Só `PageView`, sem dado pessoal.
- **99 Parceiros** — `partners` + `partner_referrals`; página pública
  `/parceiro/<codigo>` (middleware público, mesmas proteções: origem,
  rate limit, honeypot, consentimento). Lead nasce com
  `channel='parceiro'` e `partner_id`. Comissão é só texto interno.
- **100 Ranking mensal** — painel (admin): leads do mês e vendas
  (orçamentos aprovados no mês, valor líquido de desconto, sem
  recorrentes) por canal de origem do lead.
- **8/9/11 Depoimentos, trabalhos, antes/depois** —
  `presentation_blocks`, `enabled=false` por padrão; RPC pública só
  devolve bloco ativo e completo (depoimento exige texto+autor,
  trabalho título+foto, antes/depois as duas fotos).
- **10 Avaliações Google, 12 Vídeo, 14 Promoção, 15 Garantia** —
  campos em `growth_settings`, ocultos sem conteúdo real; promoção só
  com prazo futuro (some ao vencer); vídeo só YouTube/Vimeo
  (youtube-nocookie); avaliações só com link+nota reais informados.

## Limitações conhecidas

- Lead de agendamento online não carrega o canal `?o=` (a visita à
  página de agendamento conta com canal; o lead fica "sem canal").
  Propagar exigiria mudar a assinatura de `submit_booking`.
- Fotos dos blocos são URLs https cadastradas pelo admin (sem upload).
- Antes da migration 0017, `/crescimento` mostra aviso e a
  apresentação fica como está (RPCs ausentes → seções vazias).
