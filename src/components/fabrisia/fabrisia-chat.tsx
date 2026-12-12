"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Square, Volume2, VolumeX, X } from "lucide-react";

type Msg = { id: string; role: "user" | "assistant"; text: string };

// Áudio mudo curtíssimo: toca no clique de enviar para o celular liberar o som depois.
const SILENT =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

export function FabrisiaChat({
  mode = "interno",
  whatsappLink = null,
}: {
  mode?: "interno" | "publico";
  whatsappLink?: string | null;
}) {
  const publico = mode === "publico";
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceOn, setVoiceOn] = useState(!publico);
  const [showContact, setShowContact] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactInterest, setContactInterest] = useState("");
  const [contactConsent, setContactConsent] = useState(false);
  const [contactRef, setContactRef] = useState("");
  const [contactLoading, setContactLoading] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactDone, setContactDone] = useState<{ ok: string; wa: string | null } | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [preparingId, setPreparingId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());
  const endRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (publico) return;
    try {
      if (localStorage.getItem("fabrisia:voz") === "off") setVoiceOn(false);
    } catch {
      /* sem acesso ao armazenamento: segue com a voz ligada */
    }
  }, [publico]);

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

  // Plano B: se a voz da Fabrisia estiver indisponível, usa a voz do próprio aparelho.
  function fallbackSpeak(text: string, id: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("pt"));
    const voice =
      voices.find((v) => /female|feminina|maria|luciana|francisca|google/i.test(v.name)) ?? voices[0];
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "pt-BR";
    u.rate = 0.95;
    u.pitch = 1.1;
    if (voice) u.voice = voice;
    const done = () => setSpeakingId((s) => (s === id ? null : s));
    u.onend = done;
    u.onerror = done;
    setSpeakingId(id);
    window.speechSynthesis.speak(u);
  }

  const speak = useCallback(
    async (id: string, text: string) => {
      stopAudio();
      const a = audioRef.current ?? (audioRef.current = new Audio());
      try {
        let url = cacheRef.current.get(id);
        if (!url) {
          setPreparingId(id);
          const res = await fetch("/api/fabrisia/voz", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
          });
          if (!res.ok || !(res.headers.get("content-type") ?? "").includes("audio")) throw new Error("voz");
          url = URL.createObjectURL(await res.blob());
          cacheRef.current.set(id, url);
        }
        a.src = url;
        a.onended = () => setSpeakingId((s) => (s === id ? null : s));
        setSpeakingId(id);
        await a.play();
      } catch (e) {
        setSpeakingId((s) => (s === id ? null : s));
        // Se o navegador bloqueou o som automático, o botão "Ouvir" continua disponível.
        if (e instanceof DOMException && e.name === "NotAllowedError") return;
        fallbackSpeak(text, id);
      } finally {
        setPreparingId((p) => (p === id ? null : p));
      }
    },
    [stopAudio],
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

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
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
      const res = await fetch(publico ? "/api/fabrisia/publico" : "/api/fabrisia/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map(({ role, text }) => ({ role, text })) }),
      });
      const data = (await res.json().catch(() => null)) as { text?: string; error?: string } | null;
      if (!res.ok || !data?.text) throw new Error(data?.error ?? "erro");
      const bot: Msg = { id: `a${++seq.current}`, role: "assistant", text: data.text };
      setMsgs((m) => [...m, bot]);
      if (voiceOn) void speak(bot.id, bot.text);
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
          consent: contactConsent,
          contact_ref: contactRef,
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
          <p className="text-xs text-white/80">{publico ? "Assistente da Garcia Digital" : "Assistente de suporte"}</p>
        </div>
        {!publico && (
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
        )}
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

      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {msgs.length === 0 && (
          <p className="text-sm text-ink-soft">
            {publico
              ? "Olá! Eu sou a Fabrisia, assistente da Garcia Digital. Pergunte sobre o que fazemos, nossos serviços, o sistema e os valores, ou toque em Quero falar com a Garcia Digital para deixar seu nome e telefone."
              : "Olá! Eu sou a Fabrisia. Pergunte como usar qualquer parte do sistema e eu te explico com todo carinho."}
          </p>
        )}
        {msgs.map((m) => (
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
                {m.text}
              </div>
              {m.role === "assistant" && !publico && (
                <button
                  type="button"
                  onClick={() => (speakingId === m.id ? stopAudio() : void speak(m.id, m.text))}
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
        ))}
        {loading && <p className="text-xs text-ink-mute">Fabrisia está digitando…</p>}
        {error && <p className="text-xs text-danger">{error}</p>}
        <div ref={endRef} />
      </div>

      {publico && (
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
              <p className="text-sm font-medium text-ink">Deixe seu nome e telefone que a Garcia Digital entra em contato.</p>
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
                  {contactLoading ? "Enviando…" : "Enviar meus dados"}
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
