# Fabrisia: assistente com voz

A Fabrisia aparece como um botão no canto da tela (painel da equipe, painel do cliente e link público de apresentação).
No sistema, ela responde dúvidas sobre o uso do CRM e fala as respostas com voz feminina suave. Na apresentação pública, ela atende o visitante por texto e voz, com a mesma voz e o mesmo tom do CRM. Quando o visitante conta o que quer fazer, ela entende, pergunta o que faltar, monta o prompt do projeto entre os marcadores `[[PROMPT_DO_PROJETO]]` e `[[/PROMPT_DO_PROJETO]]` e, se ele aceitar e deixar nome e telefone com consentimento, o prompt aceito fica salvo nas observações do lead (com cartão próprio e botão de copiar na página do lead) para o projeto começar exatamente a partir dele, respondendo sobre os serviços da Garcia Digital, o sistema e os valores do catálogo ativo. Quando o visitante quer contato, ela passa o contato salvo nos dados da empresa, pede nome e telefone com consentimento, salva a pessoa como lead no CRM e deixa a mensagem de WhatsApp pronta para a Garcia Digital.

## Como funciona
- `src/lib/fabrisia/knowledge.ts`: o que ela sabe. Cada bloco diz para quais perfis vale (administrador, funcionário, cliente). O cliente nunca recebe informação da equipe.
- `src/lib/fabrisia/prompt.ts`: personalidade e regras.
- `src/app/api/fabrisia/chat`: conversa (Gemini 2.5 Flash). Só para quem está logado.
- `src/app/api/fabrisia/voz`: voz (Gemini TTS). Se falhar, o navegador usa a voz do aparelho.
- `src/components/fabrisia/fabrisia-chat.tsx`: o chat, o botão "Ouvir" e o liga/desliga da voz. No modo público, mostra também o botão de deixar nome e telefone.
- `src/lib/fabrisia/public-prompt.ts`: o que a Fabrisia pública sabe (serviços, sistema, valores do catálogo e contato oficial). Separado da base interna para o visitante nunca receber informação da equipe.
- `src/app/api/fabrisia/publico`: conversa pública sem login, com limite por IP.
- `src/app/api/fabrisia/publico/voz`: voz pública sem login, mesma voz e tom do CRM, com limite por IP.
- `src/lib/fabrisia/voice.ts`: geração da voz compartilhada entre CRM e apresentação.
- `src/lib/fabrisia/wav.ts`: limpeza do ruído depois que a fala termina, sem filtrar a fala.
- `src/app/api/fabrisia/publico/contato`: salva o visitante como lead no CRM e devolve o link do WhatsApp com a mensagem pronta.
- `supabase/migrations/0005_fabrisia_publica.sql`: função `public_products()`, que expõe só nome, descrição, preço e recorrência dos produtos ativos. Precisa ser aplicada no Supabase para os valores aparecerem na conversa pública.

## Configuração
1. Crie a chave gratuita em https://aistudio.google.com/apikey
2. Coloque em `.env.local` e na Vercel (Settings > Environment Variables):
   `GOOGLE_GENERATIVE_AI_API_KEY=sua-chave`
3. Faça um novo deploy na Vercel (variáveis só valem depois de um deploy).

Opcionais: `GEMINI_TTS_VOICE` (Achernar, Vindemiatrix, Sulafat, Aoede), `GEMINI_TTS_MODEL` e `GEMINI_CHAT_MODEL`.

## Ensinar algo novo
Edite `knowledge.ts`, salve e publique. Quanto mais exato o texto, menos ela erra.

## Vitrine Garcia e degraus (12 ideias, 29/12/2026)
A base (`knowledge.ts`, seção "Vitrine Garcia e os degraus da Garcia Digital", todos os perfis) ensina a Fabrisia sobre a Vitrine Garcia (vitrine interativa padrão celular, carrinho e pedido no WhatsApp do lojista, pagamento único sem mensalidade; sem painel/financeiro/agendamento) e os degraus seguintes (página de agendamento/landing e manutenção mensal com sistema completo). Nenhum valor fica fixo na base: o valor vigente é sempre o do catálogo ativo (`public_products`), então cadastrar/alterar o preço no catálogo atualiza apresentação, calculadora e Fabrisia. Ela informa e direciona a negociação à Garcia Digital; nunca fecha preço nem oferece desconto.

## Observações
- Nenhuma dependência nova: tudo usa chamadas diretas à API do Google.
- Cada pessoa tem limite de mensagens e de falas por 10 minutos, para proteger a cota gratuita.
- A chave fica só no servidor; nunca coloque com `NEXT_PUBLIC_`.
