# Fabrisia: assistente com voz

A Fabrisia aparece como um botão no canto da tela (painel da equipe e painel do cliente).
Ela responde dúvidas sobre o sistema e fala as respostas com voz feminina suave.

## Como funciona
- `src/lib/fabrisia/knowledge.ts`: o que ela sabe. Cada bloco diz para quais perfis vale (administrador, funcionário, cliente). O cliente nunca recebe informação da equipe.
- `src/lib/fabrisia/prompt.ts`: personalidade e regras.
- `src/app/api/fabrisia/chat`: conversa (Gemini 2.5 Flash). Só para quem está logado.
- `src/app/api/fabrisia/voz`: voz (Gemini TTS). Se falhar, o navegador usa a voz do aparelho.
- `src/components/fabrisia/fabrisia-chat.tsx`: o chat, o botão "Ouvir" e o liga/desliga da voz.

## Configuração
1. Crie a chave gratuita em https://aistudio.google.com/apikey
2. Coloque em `.env.local` e na Vercel (Settings > Environment Variables):
   `GOOGLE_GENERATIVE_AI_API_KEY=sua-chave`
3. Faça um novo deploy na Vercel (variáveis só valem depois de um deploy).

Opcionais: `GEMINI_TTS_VOICE` (Achernar, Vindemiatrix, Sulafat, Aoede), `GEMINI_TTS_MODEL` e `GEMINI_CHAT_MODEL`.

## Ensinar algo novo
Edite `knowledge.ts`, salve e publique. Quanto mais exato o texto, menos ela erra.

## Observações
- Nenhuma dependência nova: tudo usa chamadas diretas à API do Google.
- Cada pessoa tem limite de mensagens e de falas por 10 minutos, para proteger a cota gratuita.
- A chave fica só no servidor; nunca coloque com `NEXT_PUBLIC_`.
