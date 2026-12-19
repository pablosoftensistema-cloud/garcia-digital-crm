"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, MessageCircle, Send, Square, Volume2, VolumeX, X } from "lucide-react";

type Msg = { id: string; role: "user" | "assistant"; text: string };

const PROMPT_START = "[[PROMPT_DO_PROJETO]]";
const PROMPT_END = "[[/PROMPT_DO_PROJETO]]";

function extractProjectPrompt(text: string): { before: string; prompt: string | null; after: string } {
  const start = text.indexOf(PROMPT_START);
  const end = text.indexOf(PROMPT_END);
  if (start < 0 || end < 0 || end <= start) return { before: text, prompt: null, after: "" };
  return {
    before: text.slice(0, start).trim(),
    prompt: text.slice(start + PROMPT_START.length, end).trim(),
    after: text.slice(end + PROMPT_END.length).trim(),
  };
}

function spokenText(text: string): string {
  const { before, prompt, after } = extractProjectPrompt(text);
  if (!prompt) return text;
  return [before, "Montei o prompt do seu projeto e deixei ele aqui na conversa para você ler com calma.", after]
    .filter(Boolean)
    .join(" ");
}

// Áudio mudo curtíssimo: toca no clique de enviar para o celular liberar o som depois.
const SILENT =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

export function FabrisiaChat({
  mode = "interno",
  whatsappLink = null,
  source = null,
  page = null,
  businessSlug = null,
  businessName = null,
}: {
  mode?: "interno" | "publico";
  whatsappLink?: string | null;
  source?: string | null;
  page?: string | null;
  // Item 76: Fabrisia de um cliente, na página pública do negócio dele.
  // Mesma voz e mesmo tom; muda só a base (serviços/itens do negócio) e
  // some a captação da Garcia Digital (o contato é com o negócio).
  businessSlug?: string | null;
  businessName?: string | null;
}) {
  const publico = mode === "publico";
  const doCliente = publico && !!businessSlug;
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [voiceOn, setVoiceOn] = useState(true);
  const [showContact, setShowContact] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactInterest, setContactInterest] = useState("");
  const [contactConsent, setContactConsent] = useState(false);
  const [contactRef, setContactRef] = useState("");
  const [contactLoading, setContactLoading] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactDone, setContactDone] = useState<{ ok: string; wa: string | null } | null>(null);
  const [acceptedPrompt, setAcceptedPrompt] = useState("");
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [preparingId, setPreparingId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());
  const endRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    try {
      if (localStorage.getItem("fabrisia:voz") === "off") setVoiceOn(false);
    } catch {
      /* sem acesso ao armazenamento: segue com a voz ligada */
    }
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, loading, open]);

  useEffect(() => {
    const cache = cacheRef.current;
    const audio = audioRef;
    return () => {
      audio.current?.pause();
      cache.forEach((u) => URL.revokeObjectURL(u));
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const stopAudio = useCallback(() => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, []);

  function unlockAudio() {
    const a = audioRef.current ?? (audioRef.current = new Audio());
    a.src = SILENT;
    a.play().catch(() => {});
  }


  const speak = useCallback(
    async (id: string, text: string) => {
      stopAudio();
      const a = audioRef.current ?? (audioRef.current = new Audio());
      try {
        let url = cacheRef.current.get(id);
        if (!url) {
          setPreparingId(id);
          const res = await fetch(publico ? "/api/fabrisia/publico/voz" : "/api/fabrisia/voz", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
          });
          if (!res.ok || !(res.headers.get("content-type") ?? "").includes("audio")) throw new Error("voz");
          url = URL.createObjectURL(await res.blob());
          cacheRef.current.set(id, url);
        }
        setVoiceNotice("");
        a.src = url;
        a.onended = () => setSpeakingId((s) => (s === id ? null : s));
        setSpeakingId(id);
        await a.play();
      } catch (e) {
        setSpeakingId((s) => (s === id ? null : s));
        // Se o navegador bloqueou o som automático, o botão "Ouvir" continua disponível.
        if (e instanceof DOMException && e.name === "NotAllowedError") return;
        // Sem voz de robô de reserva: se a voz oficial falhar, avisa e
        // deixa o botão "Ouvir" para tentar de novo com a voz dela.
        setVoiceNotice("A voz da Fabrisia não respondeu agora. Toque em Ouvir para tentar de novo.");
      } finally {
        setPreparingId((p) => (p === id ? null : p));
      }
    },
    [stopAudio, publico],
  );

  function toggleVoice() {
    const next = !voiceOn;
    setVoiceOn(next);
    if (!next) stopAudio();
    try {
      localStorage.setItem("fabrisia:voz", next ? "on" : "off");
    } catch {
      /* ignora */
    }
  }

  async function sendText(raw: string) {
    const text = raw.trim();
    if (!text || loading) return;
    unlockAudio();
    stopAudio();

    const userMsg: Msg = { id: `u${++seq.current}`, role: "user", text };
    const next = [...msgs, userMsg];
    setMsgs(next);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(doCliente ? "/api/fabrisia/negocio" : publico ? "/api/fabrisia/publico" : "/api/fabrisia/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map(({ role, text }) => ({ role, text })), slug: businessSlug }),
      });
      const data = (await res.json().catch(() => null)) as { text?: string; error?: string } | null;
      if (!res.ok || !data?.text) throw new Error(data?.error ?? "erro");
      const bot: Msg = { id: `a${++seq.current}`, role: "assistant", text: data.text };
      setMsgs((m) => [...m, bot]);
      if (publico && !doCliente) {
        const event = data.text.includes(PROMPT_START) ? "prompt_montado" : "conversa";
        void fetch("/api/fabrisia/publico/evento", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event, detail: text.slice(0, 300), channel: source ?? page }),
        }).catch(() => {});
      }
      if (voiceOn) void speak(bot.id, spokenText(bot.text));
    } catch (err) {
      setError(
        err instanceof Error && err.message && err.message !== "erro"
          ? err.message
          : "Não consegui responder agora. Tente de novo em instantes ou fale com a equipe.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    await sendText(input);
  }

  // Cartões da página de apresentação chamam a Fabrisia já com a pergunta certa.
  useEffect(() => {
    function onAsk(e: Event) {
      const detail = (e as CustomEvent<string>).detail;
      if (typeof detail !== "string" || !detail.trim()) return;
      setOpen(true);
      void sendText(detail);
    }
    window.addEventListener("fabrisia:ask", onAsk);
    return () => window.removeEventListener("fabrisia:ask", onAsk);
    // sendText usa o estado atual da conversa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs, loading, voiceOn, publico]);

  async function submitContact(e: React.FormEvent) {
    e.preventDefault();
    if (contactLoading) return;
    setContactLoading(true);
    setContactError(null);
    try {
      const res = await fetch("/api/fabrisia/publico/contato", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contactName,
          phone: contactPhone,
          interest: contactInterest,
          project_prompt: acceptedPrompt,
          consent: contactConsent,
          contact_ref: contactRef,
          source,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: string; wa?: string | null; error?: string }
        | null;
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "erro");
      setContactDone({ ok: data.ok, wa: data.wa ?? null });
      setShowContact(false);
    } catch (err) {
      setContactError(
        err instanceof Error && err.message && err.message !== "erro"
          ? err.message
          : "Não consegui enviar agora. Tente de novo em instantes.",
      );
    } finally {
      setContactLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Falar com a Fabrisia"
        className={
          "fixed right-4 z-40 flex items-center gap-2 rounded-full bg-accent px-4 py-3 text-sm font-medium text-white shadow-lg hover:bg-accent-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent print:hidden " +
          (publico ? "bottom-6" : "bottom-24 md:bottom-6")
        }
      >
        <MessageCircle className="h-5 w-5" aria-hidden />
        Fabrisia
      </button>
    );
  }

  return (
    <section
      aria-label="Conversa com a Fabrisia"
      className={
        "fixed inset-x-2 z-50 flex h-[min(32rem,calc(100dvh-7rem))] flex-col overflow-hidden rounded-xl border border-line bg-paper shadow-xl md:inset-x-auto md:right-6 md:w-96 print:hidden " +
        (publico ? "bottom-24 md:bottom-24" : "bottom-20 md:bottom-6")
      }
    >
      <header className="flex items-center gap-3 bg-accent px-4 py-3 text-white">
        <span
          aria-hidden
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-base font-semibold"
        >
          F
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight">Fabrisia</p>
          <p className="text-xs text-white/80">{doCliente ? `Assistente de ${businessName ?? "nosso negócio"}` : publico ? "Assistente da Garcia Digital" : "Assistente de suporte"}</p>
        </div>
        <button
          type="button"
          onClick={toggleVoice}
          aria-pressed={voiceOn}
          aria-label={voiceOn ? "Desligar a voz" : "Ligar a voz"}
          title={voiceOn ? "Voz ligada" : "Voz desligada"}
          className="rounded p-1.5 hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          {voiceOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </button>
        <button
          type="button"
          onClick={() => {
            stopAudio();
            setOpen(false);
          }}
          aria-label="Fechar conversa"
          className="rounded p-1.5 hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      {voiceNotice && <p className="bg-amber-50 px-4 py-2 text-xs text-amber-800">{voiceNotice}</p>}
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {msgs.length === 0 && (
          <p className="text-sm text-ink-soft">
            {doCliente
              ? `Olá! Eu sou a Fabrisia, assistente de ${businessName ?? "nosso negócio"}. Pergunte sobre nossos serviços, cardápio, catálogo e promoções que eu respondo com todo carinho.`
              : publico
              ? "Olá! Eu sou a Fabrisia, assistente da Garcia Digital. Conte o que você quer fazer que eu entendo, monto o prompt do seu projeto e, se você aceitar, ele já fica salvo para a Garcia Digital começar exatamente a partir dele. Também respondo sobre serviços, o sistema e os valores."
              : "Olá! Eu sou a Fabrisia. Pergunte como usar qualquer parte do sistema e eu te explico com todo carinho."}
          </p>
        )}
        {msgs.map((m) => {
          const parts = m.role === "assistant" ? extractProjectPrompt(m.text) : { before: m.text, prompt: null, after: "" };
          return (
          <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div className="max-w-[88%]">
              <div
                className={
                  "whitespace-pre-wrap rounded-lg px-3 py-2 text-sm " +
                  (m.role === "user"
                    ? "bg-accent text-white"
                    : "border border-line bg-white text-ink")
                }
              >
                {parts.before}
                {parts.prompt && (
                  <div className="mt-2 rounded-md border border-accent/40 bg-accent-tint/60 p-3">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-accent-dark">Prompt do seu projeto</p>
                    <p className="whitespace-pre-wrap text-sm text-ink">{parts.prompt}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAcceptedPrompt(parts.prompt ?? "");
                          setContactInterest("Projeto montado com a Fabrisia (prompt aceito)");
                          setContactDone(null);
                          setShowContact(true);
                        }}
                        className="inline-flex h-9 items-center gap-1 rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-accent-dark"
                      >
                        <Check className="h-4 w-4" aria-hidden /> Aceitar e enviar projeto
                      </button>
                      <button
                        type="button"
                        onClick={() => setInput("Quero ajustar o prompt: ")}
                        className="h-9 rounded-md border border-line bg-white px-3 text-sm text-ink hover:bg-paper"
                      >
                        Quero ajustar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(parts.prompt ?? "");
                          setCopiedPrompt(true);
                          setTimeout(() => setCopiedPrompt(false), 2000);
                        }}
                        className="inline-flex h-9 items-center gap-1 rounded-md border border-line bg-white px-3 text-sm text-ink hover:bg-paper"
                      >
                        <Copy className="h-4 w-4" aria-hidden /> {copiedPrompt ? "Copiado!" : "Copiar prompt"}
                      </button>
                    </div>
                  </div>
                )}
                {parts.after && <p className="mt-2">{parts.after}</p>}
              </div>
              {m.role === "assistant" && (
                <button
                  type="button"
                  onClick={() => (speakingId === m.id ? stopAudio() : void speak(m.id, spokenText(m.text)))}
                  disabled={preparingId === m.id}
                  className="mt-1 flex items-center gap-1 text-xs text-ink-soft hover:text-ink disabled:opacity-60"
                >
                  {speakingId === m.id ? (
                    <>
                      <Square className="h-3 w-3" aria-hidden /> Parar
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3 w-3" aria-hidden />
                      {preparingId === m.id ? "Preparando a voz…" : "Ouvir"}
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
          );
        })}
        {loading && <p className="text-xs text-ink-mute">Fabrisia está digitando…</p>}
        {error && <p className="text-xs text-danger">{error}</p>}
        <div ref={endRef} />
      </div>

      {doCliente && whatsappLink && (
        <div className="border-t border-line bg-white p-3">
          <a href={whatsappLink} target="_blank" rel="noreferrer"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark">
            <MessageCircle className="h-4 w-4" aria-hidden /> Falar com {businessName ?? "o negócio"} no WhatsApp
          </a>
        </div>
      )}
      {publico && !doCliente && (
        <div className="border-t border-line bg-white p-3">
          {contactDone ? (
            <div className="space-y-2">
              <p className="text-sm text-ink">{contactDone.ok}</p>
              {contactDone.wa && (
                <a
                  href={contactDone.wa}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden /> Enviar mensagem no WhatsApp
                </a>
              )}
            </div>
          ) : showContact ? (
            <form onSubmit={submitContact} className="space-y-2">
              <p className="text-sm font-medium text-ink">
                {acceptedPrompt
                  ? "Prompt aceito! Deixe seu nome e telefone que ele fica salvo no seu cadastro e a Garcia Digital começa o projeto exatamente a partir dele."
                  : "Deixe seu nome e telefone que a Garcia Digital entra em contato."}
              </p>
              <input
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Seu nome"
                maxLength={120}
                required
                aria-label="Seu nome"
                className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              />
              <input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Seu telefone ou WhatsApp com DDD"
                maxLength={40}
                required
                aria-label="Seu telefone ou WhatsApp com DDD"
                className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              />
              <input
                value={contactInterest}
                onChange={(e) => setContactInterest(e.target.value)}
                placeholder="O que você procura? (opcional)"
                maxLength={500}
                aria-label="O que você procura"
                className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              />
              <input
                value={contactRef}
                onChange={(e) => setContactRef(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />
              <label className="flex items-start gap-2 text-xs text-ink-soft">
                <input
                  type="checkbox"
                  checked={contactConsent}
                  onChange={(e) => setContactConsent(e.target.checked)}
                  required
                  className="mt-0.5"
                />
                Autorizo a Garcia Digital a entrar em contato comigo pelo telefone informado.
              </label>
              {contactError && <p className="text-xs text-danger">{contactError}</p>}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={contactLoading}
                  className="h-10 flex-1 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-50"
                >
                  {contactLoading ? "Enviando…" : acceptedPrompt ? "Enviar projeto e meus dados" : "Enviar meus dados"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowContact(false)}
                  className="h-10 rounded-md border border-line px-4 text-sm text-ink hover:bg-paper"
                >
                  Voltar
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowContact(true)}
                className="h-10 flex-1 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark"
              >
                Quero falar com a Garcia Digital
              </button>
              {whatsappLink && (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-line px-4 text-sm font-medium text-ink hover:bg-paper"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {msgs.length < 2 && !showContact && (
        <div className="flex flex-wrap gap-2 border-t border-line bg-white px-3 pt-3">
          {(doCliente
            ? [
                "Quais serviços vocês oferecem?",
                "Quais são os preços?",
                "Vocês têm alguma promoção?",
                "Qual o horário de atendimento?",
              ]
            : publico
            ? [
                "Quero montar o prompt do meu projeto",
                "Quanto custa um site?",
                "Vocês fazem loja virtual?",
                "Como funciona o Garcia CRM?",
              ]
            : [
                "Como cadastro um cliente?",
                "Como faço um orçamento?",
                "Como funcionam os leads?",
                "Como vejo as cobranças?",
              ]
          ).map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void sendText(q)}
              className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs text-ink hover:border-accent disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={send} className="flex gap-2 border-t border-line bg-white p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Digite sua dúvida"
          maxLength={1000}
          aria-label="Sua mensagem"
          className="min-w-0 flex-1 rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Enviar mensagem"
          className="rounded-md bg-accent px-3 text-white hover:bg-accent-dark disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
