"use client";

import { useEffect, useRef, useState } from "react";
import { Clapperboard, Download, MessageCircle, Mic, Play, RotateCcw, Square } from "lucide-react";

/**
 * Comercial na Hora: nome do negócio + oferta viram prévia animada de
 * 15 segundos em formato vertical (9:16, status/Reels) dentro de um
 * celular desenhado. Avisos técnicos de Pablo (29/12/2026): o vídeo
 * precisa sair em MP4 — a gravação tenta MP4 primeiro e, se o
 * navegador só gravar WebM (que pode não abrir no WhatsApp), a página
 * avisa e a entrega em MP4 é feita pela Garcia após o pedido. A voz
 * do navegador (speechSynthesis) não entra em vídeo salvo; quem entra
 * é a voz gravada pelo próprio dono, com efeito de alto-falante.
 * Primeiro grátis com a marca, sem a marca R$ 29.
 */

const DURACAO = 15;
const CORES = ["#0a1e3c", "#9d2c5a", "#b45309", "#1f6f5c", "#6d28d9", "#b42318", "#111827"];

function cenas(nome: string, oferta: string, cidade: string) {
  const n = nome.trim() || "Seu Negócio";
  const o = oferta.trim() || "Promoção especial hoje!";
  const c = cidade.trim() || "José Bonifácio e região";
  return [
    { topo: "ATENÇÃO!", meio: c, baixo: "tem novidade boa chegando..." },
    { topo: n, meio: o, baixo: "aproveite enquanto dura!" },
    { topo: "Não fique de fora!", meio: n, baixo: "qualidade e preço bom, pertinho de você" },
    { topo: n, meio: "Chama no WhatsApp!", baixo: "e garanta já o seu" },
  ];
}

function quebrar(ctx: CanvasRenderingContext2D, texto: string, max: number) {
  const palavras = texto.split(/\s+/);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    const teste = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(teste).width > max && atual) {
      linhas.push(atual);
      atual = p;
    } else atual = teste;
  }
  if (atual) linhas.push(atual);
  return linhas.slice(0, 4);
}

export function ComercialBuilder({ whatsappNumber }: { whatsappNumber: string }) {
  const [nome, setNome] = useState("");
  const [oferta, setOferta] = useState("");
  const [cidade, setCidade] = useState("José Bonifácio");
  const [cor, setCor] = useState(CORES[0]);
  const [comMarca, setComMarca] = useState(true);
  const [tocando, setTocando] = useState(false);
  const [tempo, setTempo] = useState(0);
  const [gravando, setGravando] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [formatoVideo, setFormatoVideo] = useState<"mp4" | "webm" | null>(null);
  const [erroGravar, setErroGravar] = useState(false);
  const [gravandoVoz, setGravandoVoz] = useState(false);
  const [vozDono, setVozDono] = useState<Blob | null>(null);
  const [vozDonoUrl, setVozDonoUrl] = useState<string | null>(null);
  const [erroMic, setErroMic] = useState(false);
  const recorderVozRef = useRef<MediaRecorder | null>(null);
  const inicioRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const lista = cenas(nome, oferta, cidade);
  const cenaIdx = Math.min(3, Math.floor(tempo / (DURACAO / 4)));
  const cena = lista[cenaIdx];

  function pararAnimacao() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    inicioRef.current = null;
    setTocando(false);
  }

  function assistir() {
    pararAnimacao();
    setTempo(0);
    setTocando(true);
    const passo = (agora: number) => {
      if (inicioRef.current === null) inicioRef.current = agora;
      const t = (agora - inicioRef.current) / 1000;
      if (t >= DURACAO) {
        setTempo(DURACAO);
        pararAnimacao();
        return;
      }
      setTempo(t);
      rafRef.current = requestAnimationFrame(passo);
    };
    rafRef.current = requestAnimationFrame(passo);
  }

  useEffect(() => () => pararAnimacao(), []);

  function desenhar(ctx: CanvasRenderingContext2D, t: number) {
    const W = 540;
    const H = 960;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, cor);
    grad.addColorStop(1, "#000000");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#c9a227";
    ctx.fillRect(0, 0, W, 10);
    const idx = Math.min(3, Math.floor(t / (DURACAO / 4)));
    const c = lista[idx];
    const local = (t % (DURACAO / 4)) / (DURACAO / 4);
    const escala = 0.85 + Math.min(1, local * 3) * 0.15;
    ctx.textAlign = "center";
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(escala, escala);
    ctx.fillStyle = "#c9a227";
    ctx.font = "bold 44px sans-serif";
    quebrar(ctx, c.topo, W - 80).forEach((l, i) => ctx.fillText(l, 0, -190 + i * 52));
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 58px sans-serif";
    quebrar(ctx, c.meio, W - 70).forEach((l, i) => ctx.fillText(l, 0, -40 + i * 68));
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = "32px sans-serif";
    quebrar(ctx, c.baixo, W - 90).forEach((l, i) => ctx.fillText(l, 0, 190 + i * 40));
    ctx.restore();
    if (comMarca) {
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, H - 84, W, 84);
      ctx.fillStyle = "#c9a227";
      ctx.font = "bold 30px sans-serif";
      ctx.fillText("Garcia Digital · (17) 99648-1854", W / 2, H - 32);
    }
  }

  async function gravarVoz() {
    setErroMic(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const partes: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setGravandoVoz(false);
        const blob = new Blob(partes, { type: rec.mimeType || "audio/webm" });
        setVozDono(blob);
        setVozDonoUrl((antiga) => {
          if (antiga) URL.revokeObjectURL(antiga);
          return URL.createObjectURL(blob);
        });
      };
      recorderVozRef.current = rec;
      rec.start();
      setGravandoVoz(true);
    } catch {
      setErroMic(true);
    }
  }

  async function gravar() {
    setErroGravar(false);
    setVideoUrl(null);
    setFormatoVideo(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 540;
      canvas.height = 960;
      const ctx = canvas.getContext("2d");
      if (!ctx || typeof MediaRecorder === "undefined" || !canvas.captureStream) {
        setErroGravar(true);
        return;
      }
      const stream = canvas.captureStream(30);
      // Voz do dono (se gravada) entra no vídeo com efeito de
      // alto-falante; a voz do navegador não entra em arquivo salvo.
      let audioCtx: AudioContext | null = null;
      let fonteVoz: AudioBufferSourceNode | null = null;
      if (vozDono) {
        try {
          const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtx = new Ctx();
          const buffer = await audioCtx.decodeAudioData(await vozDono.arrayBuffer());
          fonteVoz = audioCtx.createBufferSource();
          fonteVoz.buffer = buffer;
          const passaAlta = audioCtx.createBiquadFilter();
          passaAlta.type = "highpass";
          passaAlta.frequency.value = 420;
          const passaBaixa = audioCtx.createBiquadFilter();
          passaBaixa.type = "lowpass";
          passaBaixa.frequency.value = 3200;
          const destino = audioCtx.createMediaStreamDestination();
          fonteVoz.connect(passaAlta).connect(passaBaixa).connect(destino);
          destino.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
        } catch {
          audioCtx = null;
          fonteVoz = null;
        }
      }
      // MP4 primeiro: é o formato que abre no WhatsApp/status/Reels.
      // WebM só como último recurso, avisado na tela.
      const mime = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) =>
        MediaRecorder.isTypeSupported(m),
      );
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const partes: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
      const fim = new Promise<void>((resolve) => (rec.onstop = () => resolve()));
      setGravando(true);
      assistir();
      rec.start(200);
      fonteVoz?.start();
      const t0 = performance.now();
      await new Promise<void>((resolve) => {
        const passo = (agora: number) => {
          const t = (agora - t0) / 1000;
          desenhar(ctx, Math.min(t, DURACAO - 0.01));
          if (t >= DURACAO) resolve();
          else requestAnimationFrame(passo);
        };
        requestAnimationFrame(passo);
      });
      rec.stop();
      await fim;
      if (audioCtx) await audioCtx.close().catch(() => undefined);
      const tipo = rec.mimeType || "video/webm";
      const blob = new Blob(partes, { type: tipo });
      setFormatoVideo(tipo.includes("mp4") ? "mp4" : "webm");
      setVideoUrl(URL.createObjectURL(blob));
    } catch {
      setErroGravar(true);
    } finally {
      setGravando(false);
    }
  }

  const waGratis = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Olá, Garcia Digital! Quero meu primeiro Comercial na Hora grátis (com a marca). Negócio: ${nome.trim() || "(nome)"} · Oferta: ${oferta.trim() || "(oferta)"} · Cidade: ${cidade.trim() || "(cidade)"}.`,
  )}`;
  const waSemMarca = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Olá, Garcia Digital! Quero o Comercial na Hora sem a marca (R$ 29). Negócio: ${nome.trim() || "(nome)"} · Oferta: ${oferta.trim() || "(oferta)"} · Cidade: ${cidade.trim() || "(cidade)"}.`,
  )}`;

  const inputCls = "h-11 w-full rounded-md border border-line bg-white px-3 text-sm outline-none focus:border-accent";

  return (
    <section className="px-6 py-12">
      <style>{`@keyframes comercial-pop{0%{transform:scale(.82);opacity:0}18%{transform:scale(1.04);opacity:1}30%{transform:scale(1)}100%{transform:scale(1.03);opacity:1}}`}</style>
      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-2">
        <div>
          <h2 className="text-xl font-semibold">Monte o seu comercial agora</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Nome e oferta viram um vídeo animado de 15 segundos, no formato de status e Reels.
          </p>
          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Nome do negócio</span>
              <input className={inputCls} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Pizzaria do Zé" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">A oferta</span>
              <input className={inputCls} value={oferta} onChange={(e) => setOferta(e.target.value)} placeholder="Ex.: Hoje tem pizza em dobro!" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Cidade</span>
              <input className={inputCls} value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Ex.: José Bonifácio" />
            </label>
            <div>
              <span className="mb-1 block text-sm font-semibold">Cor do comercial</span>
              <div className="flex flex-wrap items-center gap-2">
                {CORES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Cor ${c}`}
                    onClick={() => setCor(c)}
                    className={`size-9 rounded-full border-2 ${cor === c ? "border-black" : "border-white shadow"}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <input type="color" value={cor} onChange={(e) => setCor(e.target.value)} className="h-9 w-12 cursor-pointer" aria-label="Cor livre" />
              </div>
            </div>
            <div>
              <span className="mb-1 block text-sm font-semibold">Versão</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setComMarca(true)}
                  className={`h-11 flex-1 rounded-md border px-3 text-sm font-semibold ${comMarca ? "border-black bg-black text-white" : "border-line bg-white"}`}
                >
                  1º grátis, com a marca
                </button>
                <button
                  type="button"
                  onClick={() => setComMarca(false)}
                  className={`h-11 flex-1 rounded-md border px-3 text-sm font-semibold ${!comMarca ? "border-black bg-black text-white" : "border-line bg-white"}`}
                >
                  Sem a marca — R$ 29
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center">
          {/* Celular desenhado 9:16 */}
          <div className="w-[270px] rounded-[2.2rem] border-[10px] border-black bg-black shadow-xl">
            <div
              className="relative flex aspect-[9/16] flex-col items-center justify-center overflow-hidden rounded-[1.6rem] px-5 text-center text-white"
              style={{ background: `linear-gradient(180deg, ${cor}, #000)` }}
            >
              <div className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundColor: "#c9a227" }} />
              <div key={cenaIdx} style={{ animation: tocando || tempo > 0 ? "comercial-pop 3.75s ease-out both" : undefined }}>
                <p className="text-lg font-extrabold uppercase leading-tight" style={{ color: "#c9a227" }}>{cena.topo}</p>
                <p className="mt-3 text-3xl font-extrabold leading-tight">{cena.meio}</p>
                <p className="mt-3 text-sm text-white/80">{cena.baixo}</p>
              </div>
              {comMarca && (
                <div className="absolute inset-x-0 bottom-0 bg-black/55 px-2 py-2.5 text-[11px] font-bold" style={{ color: "#c9a227" }}>
                  Garcia Digital · (17) 99648-1854
                </div>
              )}
            </div>
          </div>
          <div className="mt-4 h-1.5 w-[270px] overflow-hidden rounded-full bg-line">
            <div className="h-full transition-[width] duration-100" style={{ width: `${(tempo / DURACAO) * 100}%`, backgroundColor: "#c9a227" }} />
          </div>
          <p className="mt-1 text-xs text-ink-mute">{tempo.toFixed(0)}s de 15s · cena {cenaIdx + 1} de 4</p>

          <div className="mt-5 w-full max-w-sm rounded-lg border border-line bg-white p-4 text-center">
            <h3 className="text-sm font-semibold">Quer a sua voz no comercial?</h3>
            <p className="mt-1 text-xs text-ink-soft">
              Grave falando a oferta (até 15s) que ela entra no vídeo com efeito de alto-falante. Fica só no seu
              aparelho.
            </p>
            {gravandoVoz ? (
              <button
                type="button"
                onClick={() => recorderVozRef.current?.stop()}
                className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-danger px-5 text-sm font-bold text-white"
              >
                <Square size={15} /> Parar de gravar
              </button>
            ) : (
              <button
                type="button"
                onClick={gravarVoz}
                className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-black px-5 text-sm font-bold text-white"
              >
                <Mic size={15} /> {vozDono ? "Gravar a voz de novo" : "Gravar minha voz"}
              </button>
            )}
            {gravandoVoz && <p className="mt-2 animate-pulse text-sm font-semibold text-danger">Gravando... fale a oferta!</p>}
            {erroMic && (
              <p className="mt-2 rounded-md bg-warn-tint px-3 py-2 text-xs text-warn">
                Não consegui usar o microfone neste aparelho. O vídeo sai sem voz aqui, e a Garcia entrega o final
                com voz após o pedido.
              </p>
            )}
            {vozDonoUrl && !gravandoVoz && (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <audio controls src={vozDonoUrl} className="mt-3 w-full" />
            )}
          </div>

          <div className="mt-5 flex w-full max-w-sm flex-col gap-3">
            <button
              type="button"
              onClick={assistir}
              disabled={gravando}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md px-6 text-sm font-bold text-black disabled:opacity-50"
              style={{ backgroundColor: "#c9a227" }}
            >
              {tempo >= DURACAO ? <RotateCcw size={16} /> : <Play size={16} />} Assistir à prévia (15s)
            </button>
            <button
              type="button"
              onClick={gravar}
              disabled={gravando}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-line bg-white px-6 text-sm font-semibold hover:bg-paper disabled:opacity-50"
            >
              <Clapperboard size={16} /> {gravando ? "Gravando a prévia... (15s)" : "Gravar e baixar a prévia em vídeo"}
            </button>
            {videoUrl && (
              <>
                <a
                  href={videoUrl}
                  download={`comercial-na-hora.${formatoVideo ?? "webm"}`}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-black px-6 text-sm font-semibold text-white"
                >
                  <Download size={16} /> Baixar o vídeo ({(formatoVideo ?? "webm").toUpperCase()})
                </a>
                {formatoVideo === "webm" && (
                  <p className="rounded-md bg-warn-tint px-4 py-3 text-center text-sm text-warn">
                    Seu navegador gravou em WebM, que pode não abrir no WhatsApp. Não se preocupe: peça pelo
                    WhatsApp que a Garcia Digital entrega o arquivo final em MP4, pronto para status e Reels.
                  </p>
                )}
                {formatoVideo === "mp4" && (
                  <p className="text-center text-xs text-ink-mute">
                    Gravado em MP4, formato que abre no WhatsApp, status e Reels.
                  </p>
                )}
              </>
            )}
            {erroGravar && (
              <p className="rounded-md bg-warn-tint px-4 py-3 text-center text-sm text-warn">
                Este aparelho não conseguiu gravar a prévia em vídeo. Sem problema: peça pelo WhatsApp que a Garcia
                Digital entrega o arquivo final prontinho para postar.
              </p>
            )}
            <a href={waGratis} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-dark">
              <MessageCircle size={17} /> Quero meu comercial grátis
            </a>
            <a href={waSemMarca} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-line bg-white px-6 text-sm font-semibold hover:bg-paper">
              Quero sem a marca — R$ 29
            </a>
            <p className="text-center text-xs text-ink-mute">
              A gravação aqui é uma prévia. O arquivo final em MP4, pronto para status e Reels, é entregue pela
              Garcia Digital após o pedido.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
