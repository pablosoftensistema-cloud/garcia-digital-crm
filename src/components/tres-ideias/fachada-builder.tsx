"use client";

import { useRef, useState } from "react";
import { Camera, Download, MessageCircle, Share2 } from "lucide-react";

/**
 * Fachada Nova: a pessoa envia a foto da frente da loja (fica só no
 * aparelho dela, sem upload para servidor) e vê antes/depois lado a
 * lado, com letreiro editável sobreposto. É prévia para imaginar —
 * não é projeto final de letreiro. A imagem do antes/depois pode ser
 * baixada/compartilhada com a marca da Garcia Digital.
 */

type Estilo = "classica" | "moderna" | "neon";

const ESTILOS: Record<Estilo, { label: string; fonte: string; caixa: string }> = {
  classica: { label: "Clássica", fonte: "Georgia, serif", caixa: "none" },
  moderna: { label: "Moderna", fonte: "system-ui, sans-serif", caixa: "uppercase" },
  neon: { label: "Neon", fonte: "system-ui, sans-serif", caixa: "uppercase" },
};

export function FachadaBuilder({ whatsappNumber }: { whatsappNumber: string }) {
  const [foto, setFoto] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [corLetreiro, setCorLetreiro] = useState("#c9a227");
  const [corFaixa, setCorFaixa] = useState("#0a1e3c");
  const [estilo, setEstilo] = useState<Estilo>("moderna");
  const [posicao, setPosicao] = useState(18); // % do topo
  const [tamanho, setTamanho] = useState(100); // % da faixa
  const [baixando, setBaixando] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const nomeExibido = nome.trim() || "Sua Loja Aqui";
  const est = ESTILOS[estilo];

  function escolherFoto(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFoto((antiga) => {
      if (antiga) URL.revokeObjectURL(antiga);
      return url;
    });
  }

  function faixaStyle(): React.CSSProperties {
    return {
      top: `${posicao}%`,
      height: `${14 * (tamanho / 100)}%`,
      backgroundColor: estilo === "neon" ? "rgba(0,0,0,0.82)" : corFaixa,
    };
  }

  function textoStyle(): React.CSSProperties {
    return {
      color: corLetreiro,
      fontFamily: est.fonte,
      textTransform: est.caixa as React.CSSProperties["textTransform"],
      textShadow: estilo === "neon" ? `0 0 6px ${corLetreiro}, 0 0 18px ${corLetreiro}` : "none",
      letterSpacing: estilo === "moderna" ? "0.08em" : "0.02em",
    };
  }

  function Fachada({ depois }: { depois: boolean }) {
    return (
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-line bg-paper">
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt={depois ? "Prévia da fachada nova" : "Foto atual da fachada"} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0" aria-hidden>
            <div className="absolute inset-x-0 top-0 h-[55%]" style={{ background: "linear-gradient(180deg,#bcd3e8,#e8f0f7)" }} />
            <div className="absolute inset-x-[8%] top-[22%] bottom-[12%] rounded-t-md bg-[#d8cfc0] shadow-inner" />
            <div className="absolute inset-x-[8%] top-[22%] h-[16%] bg-[#b9ac96]" />
            <div className="absolute left-[16%] top-[46%] h-[34%] w-[26%] rounded-sm bg-[#8fb6c9]/80" />
            <div className="absolute right-[16%] top-[46%] h-[42%] w-[20%] rounded-sm bg-[#6b5844]" />
            <div className="absolute inset-x-0 bottom-0 h-[12%] bg-[#9aa3ab]" />
          </div>
        )}
        {depois && (
          <div className="absolute inset-x-[4%] flex items-center justify-center rounded-sm px-2 shadow-lg" style={faixaStyle()}>
            <span className="truncate text-center font-extrabold leading-none" style={{ ...textoStyle(), fontSize: "clamp(13px, 3.4vw, 30px)" }}>
              {nomeExibido}
            </span>
          </div>
        )}
        <span
          className="absolute left-2 top-2 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white"
          style={{ backgroundColor: depois ? "#1f6f5c" : "#4b5b6b" }}
        >
          {depois ? "Depois" : "Antes"}
        </span>
      </div>
    );
  }

  async function gerarImagem(): Promise<Blob | null> {
    const W = 1600;
    const H = 1080;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#0a1e3c";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 44px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`Fachada Nova · ${nomeExibido}`, W / 2, 66);

    const areaY = 96;
    const areaH = 860;
    const metade = W / 2;

    const desenharFoto = async (x: number, depois: boolean) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 16, areaY, metade - 32, areaH);
      ctx.clip();
      if (foto) {
        const img = new Image();
        img.src = foto;
        await img.decode().catch(() => undefined);
        const escala = Math.max((metade - 32) / img.width, areaH / img.height);
        const w = img.width * escala;
        const h = img.height * escala;
        ctx.drawImage(img, x + 16 + (metade - 32 - w) / 2, areaY + (areaH - h) / 2, w, h);
      } else {
        ctx.fillStyle = "#d8cfc0";
        ctx.fillRect(x + 16, areaY, metade - 32, areaH);
        ctx.fillStyle = "#b9ac96";
        ctx.fillRect(x + 16, areaY, metade - 32, areaH * 0.3);
        ctx.fillStyle = "#8fb6c9";
        ctx.fillRect(x + 90, areaY + areaH * 0.45, 220, areaH * 0.38);
        ctx.fillStyle = "#6b5844";
        ctx.fillRect(x + metade - 300, areaY + areaH * 0.45, 170, areaH * 0.5);
      }
      if (depois) {
        const faixaH = areaH * 0.14 * (tamanho / 100);
        const faixaY = areaY + (areaH * posicao) / 100;
        ctx.fillStyle = estilo === "neon" ? "rgba(0,0,0,0.85)" : corFaixa;
        ctx.fillRect(x + 40, faixaY, metade - 80, faixaH);
        ctx.fillStyle = corLetreiro;
        ctx.font = `bold ${Math.round(faixaH * 0.52)}px ${estilo === "classica" ? "Georgia, serif" : "sans-serif"}`;
        if (estilo === "neon") {
          ctx.shadowColor = corLetreiro;
          ctx.shadowBlur = 24;
        }
        const texto = estilo === "classica" ? nomeExibido : nomeExibido.toUpperCase();
        ctx.fillText(texto, x + metade / 2, faixaY + faixaH * 0.68, metade - 110);
        ctx.shadowBlur = 0;
      }
      ctx.restore();
      ctx.fillStyle = depois ? "#1f6f5c" : "#4b5b6b";
      ctx.beginPath();
      ctx.roundRect(x + 32, areaY + 16, 150, 48, 24);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 28px sans-serif";
      ctx.fillText(depois ? "DEPOIS" : "ANTES", x + 107, areaY + 50);
    };

    await desenharFoto(0, false);
    await desenharFoto(metade, true);
    ctx.fillStyle = "#c9a227";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText("Garcia Digital · (17) 99648-1854", W / 2, H - 42);
    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  async function baixar() {
    setBaixando(true);
    try {
      const blob = await gerarImagem();
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "fachada-nova-antes-depois.png";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBaixando(false);
    }
  }

  async function compartilhar() {
    const blob = await gerarImagem();
    if (blob && navigator.canShare) {
      const file = new File([blob], "fachada-nova-antes-depois.png", { type: "image/png" });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: `Olha como ficaria a fachada do ${nomeExibido}! Prévia da Garcia Digital.` });
          return;
        } catch {
          return;
        }
      }
    }
    baixar();
  }

  const wa = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Olá, Garcia Digital! Quero minha Fachada Nova. Negócio: ${nome.trim() || "(nome)"}. Vi a prévia do antes/depois e quero saber como fica a identidade visual e o letreiro de verdade.`,
  )}`;

  const inputCls = "h-11 w-full rounded-md border border-line bg-white px-3 text-sm outline-none focus:border-accent";

  return (
    <section className="px-6 py-12">
      <div className="mx-auto max-w-5xl">
        <h2 className="text-center text-xl font-semibold">Veja a sua fachada nova agora</h2>
        <p className="mx-auto mt-1 max-w-xl text-center text-sm text-ink-soft">
          Envie a foto da frente da loja e ajuste o letreiro. A foto fica só no seu aparelho, não é enviada para
          nenhum servidor.
        </p>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5">
          <Fachada depois={false} />
          <Fachada depois />
        </div>
        {!foto && (
          <p className="mt-2 text-center text-xs text-ink-mute">Fachada de exemplo — envie a foto da sua loja para ver a sua.</p>
        )}

        <div className="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => escolherFoto(e.target.files?.[0])} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md px-6 text-sm font-bold text-black"
              style={{ backgroundColor: "#c9a227" }}
            >
              <Camera size={17} /> {foto ? "Trocar a foto da fachada" : "Enviar foto da frente da loja"}
            </button>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Nome no letreiro</span>
            <input className={inputCls} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Pizzaria do Zé" />
          </label>
          <div>
            <span className="mb-1 block text-sm font-semibold">Estilo do letreiro</span>
            <div className="flex gap-2">
              {(Object.keys(ESTILOS) as Estilo[]).map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEstilo(e)}
                  className={`h-11 flex-1 rounded-md border px-2 text-sm font-semibold ${estilo === e ? "border-black bg-black text-white" : "border-line bg-white"}`}
                >
                  {ESTILOS[e].label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-md border border-line bg-white px-3 py-2">
            <span className="text-sm font-semibold">Cor das letras</span>
            <input type="color" value={corLetreiro} onChange={(e) => setCorLetreiro(e.target.value)} className="h-9 w-14 cursor-pointer" />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-md border border-line bg-white px-3 py-2">
            <span className="text-sm font-semibold">Cor da faixa</span>
            <input type="color" value={corFaixa} onChange={(e) => setCorFaixa(e.target.value)} className="h-9 w-14 cursor-pointer" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Altura do letreiro</span>
            <input type="range" min={2} max={60} value={posicao} onChange={(e) => setPosicao(Number(e.target.value))} className="w-full" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Tamanho do letreiro</span>
            <input type="range" min={60} max={180} value={tamanho} onChange={(e) => setTamanho(Number(e.target.value))} className="w-full" />
          </label>
        </div>

        <div className="mx-auto mt-8 flex max-w-3xl flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={baixar}
            disabled={baixando}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-md border border-line bg-white px-5 text-sm font-semibold hover:bg-paper disabled:opacity-50"
          >
            <Download size={16} /> {baixando ? "Gerando imagem..." : "Baixar antes/depois"}
          </button>
          <button
            type="button"
            onClick={compartilhar}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-md border border-line bg-white px-5 text-sm font-semibold hover:bg-paper"
          >
            <Share2 size={16} /> Compartilhar / postar
          </button>
          <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-md bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-dark">
            <MessageCircle size={17} /> Quero minha fachada nova
          </a>
        </div>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xs text-ink-mute">
          Isto é uma prévia para você imaginar como ficaria — não é o projeto final do letreiro. O desenho de
          verdade, com medidas e material, é combinado depois, e a Garcia pode indicar o caminho com uma gráfica da
          cidade para produzir.
        </p>
      </div>
    </section>
  );
}
