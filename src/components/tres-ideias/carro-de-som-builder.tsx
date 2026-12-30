"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Download, Megaphone, MessageCircle, Mic, Play, Share2, Square, Volume2 } from "lucide-react";

/**
 * Carro de Som Digital: a pessoa escreve nome do negócio, cidade/bairro
 * e a promoção, e ouve a prévia com voz de locutor gerada pelo
 * servidor (mesmo mecanismo da Fabrisia, outra voz: masculina e
 * animada), já com efeito de alto-falante e baixável em WAV — Pablo
 * achou a voz do navegador ruim em 29/12/2026 e pediu para trocar.
 * Se a cota gratuita recusar, cai para a melhor voz pt-BR do aparelho
 * (com seletor para trocar), que é só prévia e não entra em arquivo.
 * O dono também pode gravar a própria voz aqui mesmo (fica só no
 * aparelho dele) com o mesmo efeito. Quem posta no grupo é o dono do
 * negócio, respeitando as regras do grupo.
 */

/** Pontua as vozes do aparelho: pt-BR primeiro, masculina/grave e
 * natural na frente; pt-PT e voz feminina por último. */
function pontuarVoz(v: SpeechSynthesisVoice): number {
  const nome = v.name.toLowerCase();
  const lang = v.lang.toLowerCase().replace("_", "-");
  let pontos = 0;
  if (lang === "pt-br") pontos += 100;
  else if (lang.startsWith("pt")) pontos += 40;
  if (/daniel|ricardo|felipe|ant[oô]nio|fernando|jorge|carlos|paulo|male|masculin/.test(nome)) pontos += 30;
  if (/maria|francisca|luciana|fernanda|vit[oó]ria|female|feminin|google portugu/.test(nome)) pontos -= 20;
  if (/natural|neural|online|premium|enhanced/.test(nome)) pontos += 15;
  if (v.localService) pontos += 5;
  return pontos;
}

/** Codifica um AudioBuffer como WAV 16-bit para baixar/compartilhar. */
function bufferParaWav(buffer: AudioBuffer): Blob {
  const canais = Math.min(2, buffer.numberOfChannels);
  const amostras = buffer.length;
  const bytes = 44 + amostras * canais * 2;
  const ab = new ArrayBuffer(bytes);
  const v = new DataView(ab);
  const escrever = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  escrever(0, "RIFF");
  v.setUint32(4, bytes - 8, true);
  escrever(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, canais, true);
  v.setUint32(24, buffer.sampleRate, true);
  v.setUint32(28, buffer.sampleRate * canais * 2, true);
  v.setUint16(32, canais * 2, true);
  v.setUint16(34, 16, true);
  escrever(36, "data");
  v.setUint32(40, amostras * canais * 2, true);
  const dados = Array.from({ length: canais }, (_, c) => buffer.getChannelData(c));
  let off = 44;
  for (let i = 0; i < amostras; i++) {
    for (let c = 0; c < canais; c++) {
      const s = Math.max(-1, Math.min(1, dados[c][i]));
      v.setInt16(off, s * 0x7fff, true);
      off += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}

/**
 * Efeito alto-falante de carro de som: corta graves e agudos
 * (bandpass de megafone), satura um pouco e comprime — a voz do dono
 * sai engraçada e com cara de interior, sem gastar com voz de IA.
 */
async function efeitoAltoFalante(blob: Blob): Promise<Blob> {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  const original = await ctx.decodeAudioData(await blob.arrayBuffer());
  await ctx.close();
  const offline = new OfflineAudioContext(1, Math.ceil(original.duration * original.sampleRate), original.sampleRate);
  const fonte = offline.createBufferSource();
  fonte.buffer = original;
  const passaAlta = offline.createBiquadFilter();
  passaAlta.type = "highpass";
  passaAlta.frequency.value = 420;
  const passaBaixa = offline.createBiquadFilter();
  passaBaixa.type = "lowpass";
  passaBaixa.frequency.value = 3200;
  const presenca = offline.createBiquadFilter();
  presenca.type = "peaking";
  presenca.frequency.value = 1600;
  presenca.gain.value = 7;
  const saturacao = offline.createWaveShaper();
  const curva = new Float32Array(512);
  for (let i = 0; i < 512; i++) {
    const x = (i / 256) - 1;
    curva[i] = Math.tanh(2.4 * x);
  }
  saturacao.curve = curva;
  const compressor = offline.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.ratio.value = 8;
  const ganho = offline.createGain();
  ganho.gain.value = 1.15;
  fonte.connect(passaAlta).connect(passaBaixa).connect(presenca).connect(saturacao).connect(compressor).connect(ganho).connect(offline.destination);
  fonte.start();
  const renderizado = await offline.startRendering();
  return bufferParaWav(renderizado);
}

function montarRoteiro(nome: string, local: string, promocao: string) {
  const n = nome.trim() || "seu negócio";
  const l = local.trim() || "José Bonifácio e região";
  const p = promocao.trim() || "promoção especial hoje";
  return `Atenção, moradores de ${l}! Atenção! É o ${n} passando para avisar: ${p}! Não fique de fora, aproveite enquanto dura! ${n}, qualidade e preço bom, pertinho de você!`;
}

export function CarroDeSomBuilder({ whatsappNumber }: { whatsappNumber: string }) {
  const [nome, setNome] = useState("");
  const [local, setLocal] = useState("José Bonifácio");
  const [promocao, setPromocao] = useState("");
  const [roteiro, setRoteiro] = useState(() => montarRoteiro("", "José Bonifácio", ""));
  const [editado, setEditado] = useState(false);
  const [falando, setFalando] = useState(false);
  const [preparandoVoz, setPreparandoVoz] = useState(false);
  const [audioLocutorUrl, setAudioLocutorUrl] = useState<string | null>(null);
  const [usouVozAparelho, setUsouVozAparelho] = useState(false);
  const [vozesAparelho, setVozesAparelho] = useState<SpeechSynthesisVoice[]>([]);
  const [vozAparelhoNome, setVozAparelhoNome] = useState("");
  const [semVoz, setSemVoz] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [gravandoVoz, setGravandoVoz] = useState(false);
  const [processandoVoz, setProcessandoVoz] = useState(false);
  const [audioDonoUrl, setAudioDonoUrl] = useState<string | null>(null);
  const [erroMic, setErroMic] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const audioLocutorRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!editado) setRoteiro(montarRoteiro(nome, local, promocao));
  }, [nome, local, promocao, editado]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("speechSynthesis" in window)) {
      setSemVoz(true);
      return;
    }
    const carregarVozes = () => {
      const pt = window.speechSynthesis
        .getVoices()
        .filter((v) => v.lang.toLowerCase().startsWith("pt"))
        .sort((a, b) => pontuarVoz(b) - pontuarVoz(a));
      setVozesAparelho(pt);
      setVozAparelhoNome((atual) => atual || pt[0]?.name || "");
    };
    carregarVozes();
    window.speechSynthesis.addEventListener("voiceschanged", carregarVozes);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", carregarVozes);
      window.speechSynthesis.cancel();
      audioLocutorRef.current?.pause();
    };
  }, []);

  function vinheta() {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      [523, 659, 784].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.22);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.16);
        osc.stop(ctx.currentTime + i * 0.16 + 0.25);
      });
    } catch {
      // Vinheta é enfeite: se o aparelho não deixar, a voz entra direto.
    }
  }

  /** Reserva: melhor voz pt-BR do aparelho, frase por frase com pausa
   * de locutor. Só prévia — não entra em arquivo salvo. */
  function ouvirVozAparelho() {
    if (!("speechSynthesis" in window)) {
      setSemVoz(true);
      return;
    }
    setUsouVozAparelho(true);
    window.speechSynthesis.cancel();
    const voz =
      vozesAparelho.find((v) => v.name === vozAparelhoNome) ??
      window.speechSynthesis
        .getVoices()
        .filter((v) => v.lang.toLowerCase().startsWith("pt"))
        .sort((a, b) => pontuarVoz(b) - pontuarVoz(a))[0];
    const frases = roteiro.split(/(?<=[.!?])\s+/).filter(Boolean);
    frases.forEach((frase, i) => {
      const u = new SpeechSynthesisUtterance(frase);
      u.lang = "pt-BR";
      u.rate = 0.98;
      u.pitch = 0.88;
      if (voz) u.voice = voz;
      if (i === 0) u.onstart = () => setFalando(true);
      if (i === frases.length - 1) {
        u.onend = () => setFalando(false);
        u.onerror = () => setFalando(false);
      }
      utteranceRef.current = u;
      window.speechSynthesis.speak(u);
    });
  }

  /** Prévia principal: voz de locutor do servidor, com efeito de
   * alto-falante e arquivo baixável. Se a cota recusar, voz do aparelho. */
  async function ouvir() {
    parar();
    vinheta();
    setPreparandoVoz(true);
    try {
      const res = await fetch("/api/carro-de-som/voz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: roteiro }),
      });
      if (!res.ok) throw new Error(`voz ${res.status}`);
      const bruto = await res.blob();
      let final = bruto;
      try {
        final = await efeitoAltoFalante(bruto);
      } catch {
        // Sem efeito neste aparelho: toca a voz limpa mesmo.
      }
      const url = URL.createObjectURL(final);
      setAudioLocutorUrl((antiga) => {
        if (antiga) URL.revokeObjectURL(antiga);
        return url;
      });
      setUsouVozAparelho(false);
      const audio = new Audio(url);
      audioLocutorRef.current = audio;
      audio.onplay = () => setFalando(true);
      audio.onended = () => setFalando(false);
      audio.onerror = () => setFalando(false);
      await audio.play();
    } catch {
      ouvirVozAparelho();
    } finally {
      setPreparandoVoz(false);
    }
  }

  function parar() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    audioLocutorRef.current?.pause();
    setFalando(false);
  }

  async function gravarMinhaVoz() {
    setErroMic(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      const partes: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setGravandoVoz(false);
        setProcessandoVoz(true);
        try {
          const bruto = new Blob(partes, { type: rec.mimeType || "audio/webm" });
          const comEfeito = await efeitoAltoFalante(bruto);
          setAudioDonoUrl((antiga) => {
            if (antiga) URL.revokeObjectURL(antiga);
            return URL.createObjectURL(comEfeito);
          });
        } catch {
          setErroMic(true);
        } finally {
          setProcessandoVoz(false);
        }
      };
      recorderRef.current = rec;
      rec.start();
      setGravandoVoz(true);
    } catch {
      setErroMic(true);
    }
  }

  function pararGravacao() {
    recorderRef.current?.stop();
  }

  async function compartilharAudio() {
    if (!audioDonoUrl) return;
    try {
      const blob = await (await fetch(audioDonoUrl)).blob();
      const file = new File([blob], "carro-de-som-digital.wav", { type: "audio/wav" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: textoGrupo });
        return;
      }
    } catch {
      // Cai para o download abaixo.
    }
    const a = document.createElement("a");
    a.href = audioDonoUrl;
    a.download = "carro-de-som-digital.wav";
    a.click();
  }

  const textoGrupo = `📣 ${nome.trim() || "Nosso negócio"} — ${promocao.trim() || "promoção especial hoje"}! Ouça o recado e chama a gente no WhatsApp. (Áudio feito com a Garcia Digital)`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoGrupo);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  async function compartilhar() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Carro de Som Digital", text: textoGrupo });
        return;
      } catch {
        // Cancelado pelo usuário: não faz nada.
        return;
      }
    }
    copiar();
  }

  const waAudio = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Olá, Garcia Digital! Quero meu áudio do Carro de Som Digital (R$ 19). Negócio: ${nome.trim() || "(nome)"} · Local: ${local.trim() || "(cidade/bairro)"} · Promoção: ${promocao.trim() || "(promoção)"}. Roteiro: ${roteiro}`,
  )}`;
  const waMensal = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Olá, Garcia Digital! Quero o plano mensal do Carro de Som Digital (R$ 49/mês). Negócio: ${nome.trim() || "(nome)"} · Local: ${local.trim() || "(cidade/bairro)"}.`,
  )}`;

  const inputCls =
    "h-11 w-full rounded-md border border-line bg-white px-3 text-sm outline-none focus:border-accent";

  return (
    <section className="px-6 py-12">
      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-2">
        <div>
          <h2 className="text-xl font-semibold">Monte o seu recado agora</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Escreva, aperte o play e ouça como ficaria o carro de som do seu negócio.
          </p>
          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Nome do negócio</span>
              <input className={inputCls} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Pizzaria do Zé" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Cidade / bairro</span>
              <input className={inputCls} value={local} onChange={(e) => setLocal(e.target.value)} placeholder="Ex.: José Bonifácio" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">A promoção</span>
              <input
                className={inputCls}
                value={promocao}
                onChange={(e) => setPromocao(e.target.value)}
                placeholder="Ex.: hoje tem pizza em dobro, peça uma e leve duas"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Roteiro do locutor (pode ajustar)</span>
              <textarea
                className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-accent"
                rows={4}
                value={roteiro}
                onChange={(e) => {
                  setRoteiro(e.target.value);
                  setEditado(true);
                }}
              />
            </label>
            {editado && (
              <button
                type="button"
                onClick={() => setEditado(false)}
                className="text-sm font-semibold text-accent-dark underline"
              >
                Voltar ao roteiro automático
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center">
          <div className="w-full max-w-sm rounded-3xl p-6 text-center text-white shadow-lg" style={{ backgroundColor: "#0a1e3c" }}>
            <Megaphone size={44} className="mx-auto" style={{ color: "#c9a227" }} />
            <p className="mt-3 text-xs font-bold uppercase tracking-[0.25em]" style={{ color: "#c9a227" }}>
              Carro de Som Digital
            </p>
            <p className="mt-2 text-lg font-semibold leading-snug">{nome.trim() || "Seu negócio aqui"}</p>
            <p className="mt-1 text-sm text-white/75">{promocao.trim() || "Sua promoção falada em voz de locutor"}</p>
            <div className="mt-5 flex items-end justify-center gap-1" aria-hidden>
              {[10, 18, 26, 34, 26, 18, 10, 18, 26, 18, 10].map((h, i) => (
                <span
                  key={i}
                  className={`w-1.5 rounded-full ${falando ? "animate-pulse" : ""}`}
                  style={{ height: h, backgroundColor: "#c9a227", animationDelay: `${i * 90}ms` }}
                />
              ))}
            </div>
            {falando ? (
              <button
                type="button"
                onClick={parar}
                className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-black"
              >
                <Square size={16} /> Parar
              </button>
            ) : (
              <button
                type="button"
                onClick={ouvir}
                disabled={preparandoVoz}
                className="mt-5 inline-flex h-12 items-center gap-2 rounded-full px-6 text-sm font-bold text-black disabled:opacity-60"
                style={{ backgroundColor: "#c9a227" }}
              >
                <Play size={16} /> {preparandoVoz ? "Preparando a voz do locutor..." : "Ouvir a prévia"}
              </button>
            )}
            <p className="mt-3 flex items-center justify-center gap-1 text-xs text-white/60">
              <Volume2 size={13} /> Voz de locutor da Garcia Digital, já com efeito de alto-falante.
            </p>
            {audioLocutorUrl && !usouVozAparelho && (
              <a
                href={audioLocutorUrl}
                download="carro-de-som-digital.wav"
                className="mt-3 inline-flex h-10 items-center gap-2 rounded-full border border-white/40 px-5 text-xs font-bold text-white"
              >
                <Download size={14} /> Baixar o áudio da prévia
              </a>
            )}
            {usouVozAparelho && vozesAparelho.length > 1 && (
              <label className="mt-3 block text-left">
                <span className="mb-1 block text-xs font-semibold text-white/75">
                  Voz do seu aparelho (a do locutor volta em instantes) — troque se quiser:
                </span>
                <select
                  value={vozAparelhoNome}
                  onChange={(e) => setVozAparelhoNome(e.target.value)}
                  className="h-10 w-full rounded-md border border-white/30 bg-white px-2 text-sm text-black"
                >
                  {vozesAparelho.map((v) => (
                    <option key={`${v.name}-${v.lang}`} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {semVoz && (
            <p className="mt-4 max-w-sm rounded-md bg-warn-tint px-4 py-3 text-center text-sm text-warn">
              Este aparelho não tem voz para tocar a prévia, mas o roteiro está pronto: peça o áudio que a Garcia
              Digital entrega prontinho para você postar.
            </p>
          )}

          {/* Voz do próprio dono com efeito de alto-falante, baixável
              igual à prévia do locutor. */}
          <div className="mt-6 w-full max-w-sm rounded-lg border border-line bg-white p-5 text-center">
            <h3 className="font-semibold">Ou grave a sua própria voz</h3>
            <p className="mt-1 text-sm text-ink-soft">
              Leia o roteiro em voz de locutor e a gente coloca o efeito de alto-falante de carro de som. O áudio
              fica só no seu aparelho, pronto para baixar e mandar no grupo.
            </p>
            {gravandoVoz ? (
              <button
                type="button"
                onClick={pararGravacao}
                className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-danger px-6 text-sm font-bold text-white"
              >
                <Square size={16} /> Parar de gravar
              </button>
            ) : (
              <button
                type="button"
                onClick={gravarMinhaVoz}
                disabled={processandoVoz}
                className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-black px-6 text-sm font-bold text-white disabled:opacity-50"
              >
                <Mic size={16} /> {processandoVoz ? "Colocando o efeito..." : audioDonoUrl ? "Gravar de novo" : "Gravar minha voz"}
              </button>
            )}
            {gravandoVoz && <p className="mt-2 animate-pulse text-sm font-semibold text-danger">Gravando... fale o roteiro!</p>}
            {erroMic && (
              <p className="mt-3 rounded-md bg-warn-tint px-3 py-2 text-sm text-warn">
                Não consegui usar o microfone neste aparelho. Confira a permissão do navegador ou peça o áudio pronto
                para a Garcia Digital.
              </p>
            )}
            {audioDonoUrl && (
              <div className="mt-4 space-y-3">
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <audio controls src={audioDonoUrl} className="w-full" />
                <div className="flex gap-3">
                  <a
                    href={audioDonoUrl}
                    download="carro-de-som-digital.wav"
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-black px-4 text-sm font-semibold text-white"
                  >
                    <Download size={15} /> Baixar áudio
                  </a>
                  <button
                    type="button"
                    onClick={compartilharAudio}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-line bg-white px-4 text-sm font-semibold hover:bg-paper"
                  >
                    <Share2 size={15} /> Compartilhar
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex w-full max-w-sm flex-col gap-3">
            <a
              href={waAudio}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark"
            >
              <MessageCircle size={17} /> Quero meu áudio — R$ 19
            </a>
            <a
              href={waMensal}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-line bg-white px-6 text-sm font-semibold hover:bg-paper"
            >
              Quero o plano mensal — R$ 49/mês
            </a>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={copiar}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-line bg-white px-4 text-sm font-semibold hover:bg-paper"
              >
                <Copy size={15} /> {copiado ? "Copiado!" : "Copiar texto do grupo"}
              </button>
              <button
                type="button"
                onClick={compartilhar}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-line bg-white px-4 text-sm font-semibold hover:bg-paper"
              >
                <Share2 size={15} /> Compartilhar
              </button>
            </div>
            <p className="rounded-md bg-paper px-4 py-3 text-xs text-ink-soft">{textoGrupo}</p>
            <p className="text-center text-xs text-ink-mute">
              Quem posta no grupo é você, dono do negócio, respeitando as regras de cada grupo. A Garcia entrega o
              arquivo de áudio pronto para você enviar.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
