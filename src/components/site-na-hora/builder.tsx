"use client";

import { useMemo, useRef, useState } from "react";
import { Camera, Check, ImageDown, MessageCircle, Plus, Share2, Trash2 } from "lucide-react";

/**
 * Site na Hora: a pessoa escreve o nome do negócio, escolhe o ramo e vê
 * o site dela pronto dentro de um celular desenhado, antes de pagar.
 * Tudo acontece no navegador do visitante — nada é salvo nem enviado
 * sem ele clicar no botão de WhatsApp.
 */

type Servico = { nome: string; preco: string };
type Ramo = {
  id: string;
  label: string;
  tagline: string;
  cor: string;
  servicos: Servico[];
};

const RAMOS: Ramo[] = [
  {
    id: "barbearia",
    label: "Barbearia",
    tagline: "Corte na régua, sem fila e sem espera",
    cor: "#1f2937",
    servicos: [
      { nome: "Corte masculino", preco: "R$ 35" },
      { nome: "Barba desenhada", preco: "R$ 25" },
      { nome: "Corte + barba", preco: "R$ 50" },
      { nome: "Sobrancelha", preco: "R$ 15" },
    ],
  },
  {
    id: "salao",
    label: "Salão de beleza",
    tagline: "Você linda, com horário marcado e sem espera",
    cor: "#9d2c5a",
    servicos: [
      { nome: "Escova", preco: "R$ 50" },
      { nome: "Corte feminino", preco: "R$ 60" },
      { nome: "Manicure", preco: "R$ 35" },
      { nome: "Coloração", preco: "a partir de R$ 120" },
    ],
  },
  {
    id: "lanches",
    label: "Lanches",
    tagline: "Lanche caprichado, pedido direto no WhatsApp",
    cor: "#b45309",
    servicos: [
      { nome: "X-Burger da casa", preco: "R$ 22" },
      { nome: "X-Tudo", preco: "R$ 32" },
      { nome: "Porção de fritas", preco: "R$ 18" },
      { nome: "Refrigerante lata", preco: "R$ 6" },
    ],
  },
  {
    id: "oficina",
    label: "Oficina",
    tagline: "Seu carro ou moto em boas mãos, orçamento rápido",
    cor: "#1e40af",
    servicos: [
      { nome: "Troca de óleo", preco: "a partir de R$ 120" },
      { nome: "Revisão completa", preco: "a partir de R$ 250" },
      { nome: "Freios", preco: "orçamento no WhatsApp" },
      { nome: "Diagnóstico", preco: "R$ 80" },
    ],
  },
  {
    id: "servicos-casa",
    label: "Serviços em casa",
    tagline: "Atendimento em domicílio, com hora marcada",
    cor: "#0f766e",
    servicos: [
      { nome: "Visita e orçamento", preco: "grátis na cidade" },
      { nome: "Serviço avulso", preco: "a partir de R$ 80" },
      { nome: "Pacote mensal", preco: "a partir de R$ 199" },
    ],
  },
  {
    id: "pet-shop",
    label: "Pet shop",
    tagline: "Seu pet cuidado com carinho, banho com hora marcada",
    cor: "#7c3aed",
    servicos: [
      { nome: "Banho", preco: "a partir de R$ 40" },
      { nome: "Banho + tosa", preco: "a partir de R$ 70" },
      { nome: "Ração premium 10kg", preco: "R$ 189" },
      { nome: "Táxi pet", preco: "R$ 20" },
    ],
  },
  {
    id: "roupas",
    label: "Loja de roupas",
    tagline: "Novidades toda semana, peça pelo WhatsApp",
    cor: "#be123c",
    servicos: [
      { nome: "Camiseta básica", preco: "R$ 49,90" },
      { nome: "Calça jeans", preco: "R$ 129,90" },
      { nome: "Vestido", preco: "a partir de R$ 89,90" },
      { nome: "Conjunto", preco: "R$ 119,90" },
    ],
  },
  {
    id: "clinica",
    label: "Clínica",
    tagline: "Cuidado com você, agendamento fácil pelo celular",
    cor: "#0369a1",
    servicos: [
      { nome: "Consulta", preco: "a partir de R$ 150" },
      { nome: "Avaliação", preco: "R$ 80" },
      { nome: "Retorno", preco: "incluso em 30 dias" },
    ],
  },
];

const CORES = ["#0a1e3c", "#1f2937", "#9d2c5a", "#b45309", "#1e40af", "#0f766e", "#7c3aed", "#be123c", "#0369a1", "#166534"];

export function SiteNaHoraBuilder({ whatsappNumber }: { whatsappNumber: string }) {
  const [nome, setNome] = useState("");
  const [ramoId, setRamoId] = useState("barbearia");
  const [cidade, setCidade] = useState("José Bonifácio/SP");
  const [cor, setCor] = useState(RAMOS[0].cor);
  const [servicos, setServicos] = useState<Servico[]>(RAMOS[0].servicos);
  const [foto, setFoto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const ramo = RAMOS.find((r) => r.id === ramoId) ?? RAMOS[0];
  const nomeExibido = nome.trim() || "Seu Negócio Aqui";

  function trocarRamo(id: string) {
    const r = RAMOS.find((x) => x.id === id);
    if (!r) return;
    setRamoId(id);
    setCor(r.cor);
    setServicos(r.servicos.map((s) => ({ ...s })));
  }

  function onFoto(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setFoto(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  }

  const waLink = useMemo(() => {
    const linhas = [
      "Olá, Garcia Digital! Montei a prévia do meu site no Site na Hora e quero este site no ar.",
      `Negócio: ${nomeExibido}`,
      `Ramo: ${ramo.label}`,
      `Cidade: ${cidade.trim() || "não informada"}`,
      "Pode me passar os próximos passos?",
    ];
    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(linhas.join("\n"))}`;
  }, [whatsappNumber, nomeExibido, ramo.label, cidade]);

  /** Gera a imagem compartilhável no navegador (canvas) e compartilha ou baixa. */
  async function compartilharImagem() {
    setAviso(null);
    try {
      const W = 1080;
      const H = 1350;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      // Fundo azul-marinho da Garcia com faixa dourada
      ctx.fillStyle = "#0a1e3c";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#c9a227";
      ctx.fillRect(0, 0, W, 14);
      ctx.fillRect(0, H - 14, W, 14);
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 64px system-ui, sans-serif";
      ctx.fillText("Olha como ficaria", W / 2, 130);
      ctx.fillText("o meu site!", W / 2, 210);
      // Celular desenhado
      const px = W / 2 - 240;
      const py = 270;
      const pw = 480;
      const ph = 760;
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 48);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(px + 16, py + 16, pw - 32, ph - 32, 36);
      ctx.fill();
      // Topo do site com a cor escolhida
      ctx.fillStyle = cor;
      ctx.beginPath();
      ctx.roundRect(px + 16, py + 16, pw - 32, 300, 36);
      ctx.fill();
      ctx.fillRect(px + 16, py + 240, pw - 32, 76);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 46px system-ui, sans-serif";
      const nomeCurto = nomeExibido.length > 22 ? `${nomeExibido.slice(0, 22)}…` : nomeExibido;
      ctx.fillText(nomeCurto, W / 2, py + 150);
      ctx.font = "30px system-ui, sans-serif";
      ctx.fillText(ramo.label, W / 2, py + 205);
      ctx.fillText(cidade.trim() || "", W / 2, py + 250);
      // Serviços
      ctx.fillStyle = "#1f2937";
      ctx.font = "32px system-ui, sans-serif";
      servicos.slice(0, 4).forEach((s, i) => {
        const y = py + 400 + i * 78;
        ctx.textAlign = "left";
        ctx.fillText(s.nome.slice(0, 24), px + 56, y);
        ctx.textAlign = "right";
        ctx.fillStyle = cor;
        ctx.font = "bold 32px system-ui, sans-serif";
        ctx.fillText(s.preco.slice(0, 18), px + pw - 56, y);
        ctx.fillStyle = "#1f2937";
        ctx.font = "32px system-ui, sans-serif";
      });
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 52px system-ui, sans-serif";
      ctx.fillText("E o seu, como ficaria?", W / 2, 1140);
      ctx.fillStyle = "#c9a227";
      ctx.font = "bold 40px system-ui, sans-serif";
      ctx.fillText("Garcia Digital · (17) 99648-1854", W / 2, 1225);
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.font = "30px system-ui, sans-serif";
      ctx.fillText("Site na Hora — veja o seu antes de pagar", W / 2, 1280);

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("blob");
      const file = new File([blob], "meu-site-garcia-digital.png", { type: "image/png" });
      const nav = navigator as Navigator & {
        canShare?: (data: { files: File[] }) => boolean;
        share?: (data: { files?: File[]; text?: string; title?: string }) => Promise<void>;
      };
      if (nav.canShare?.({ files: [file] }) && nav.share) {
        await nav.share({
          files: [file],
          title: "Olha como ficaria o meu site!",
          text: `Olha como ficaria o site do ${nomeExibido}! E o seu, como ficaria? Garcia Digital (17) 99648-1854`,
        });
        setAviso("Imagem pronta para compartilhar. É só postar!");
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "meu-site-garcia-digital.png";
        a.click();
        URL.revokeObjectURL(url);
        setAviso("Imagem baixada no seu aparelho. Agora é só postar no status ou no Instagram!");
      }
    } catch {
      setAviso("Não consegui gerar a imagem neste aparelho. Você ainda pode mandar a prévia pelo WhatsApp no botão acima.");
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-10 px-6 py-12 lg:grid-cols-2">
      {/* Formulário */}
      <div>
        <h2 className="text-2xl font-semibold">Monte a sua prévia agora</h2>
        <p className="mt-2 text-sm text-ink-soft">
          Escreva o nome do seu negócio, escolha o ramo e veja o site pronto no celular ao lado. Sem cadastro e sem
          pagar nada para ver.
        </p>

        <label className="mt-6 block text-sm font-semibold" htmlFor="snh-nome">
          Nome do negócio
        </label>
        <input
          id="snh-nome"
          value={nome}
          onChange={(e) => setNome(e.target.value.slice(0, 60))}
          placeholder="Ex.: Barbearia do Zé"
          className="mt-1 h-12 w-full rounded-md border border-line bg-white px-4 text-base"
        />

        <p className="mt-6 text-sm font-semibold">Ramo do negócio</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {RAMOS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => trocarRamo(r.id)}
              aria-pressed={ramoId === r.id}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium ${
                ramoId === r.id ? "bg-black text-white" : "border border-line bg-white hover:bg-paper"
              }`}
            >
              {ramoId === r.id && <Check size={15} />}
              {r.label}
            </button>
          ))}
        </div>

        <label className="mt-6 block text-sm font-semibold" htmlFor="snh-cidade">
          Cidade
        </label>
        <input
          id="snh-cidade"
          value={cidade}
          onChange={(e) => setCidade(e.target.value.slice(0, 60))}
          className="mt-1 h-12 w-full rounded-md border border-line bg-white px-4 text-base"
        />

        <p className="mt-6 text-sm font-semibold">Cor do site</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {CORES.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Usar a cor ${c}`}
              onClick={() => setCor(c)}
              className={`size-10 rounded-full border-2 ${cor === c ? "border-black" : "border-transparent"}`}
              style={{ backgroundColor: c }}
            />
          ))}
          <label className="ml-1 inline-flex h-10 cursor-pointer items-center rounded-full border border-line bg-white px-4 text-sm font-medium hover:bg-paper">
            Outra cor
            <input
              type="color"
              value={cor}
              onChange={(e) => setCor(e.target.value)}
              className="sr-only"
              aria-label="Escolher outra cor"
            />
          </label>
        </div>

        <p className="mt-6 text-sm font-semibold">Serviços e preços de exemplo — pode trocar pelos seus</p>
        <div className="mt-2 space-y-2">
          {servicos.map((s, i) => (
            <div key={i} className="flex gap-2">
              <input
                value={s.nome}
                aria-label={`Serviço ${i + 1}`}
                onChange={(e) =>
                  setServicos((prev) => prev.map((x, j) => (j === i ? { ...x, nome: e.target.value.slice(0, 50) } : x)))
                }
                className="h-11 min-w-0 flex-1 rounded-md border border-line bg-white px-3 text-sm"
              />
              <input
                value={s.preco}
                aria-label={`Preço do serviço ${i + 1}`}
                onChange={(e) =>
                  setServicos((prev) => prev.map((x, j) => (j === i ? { ...x, preco: e.target.value.slice(0, 30) } : x)))
                }
                className="h-11 w-36 rounded-md border border-line bg-white px-3 text-sm"
              />
              <button
                type="button"
                aria-label={`Remover serviço ${i + 1}`}
                onClick={() => setServicos((prev) => prev.filter((_, j) => j !== i))}
                className="grid size-11 shrink-0 place-items-center rounded-md border border-line bg-white text-danger hover:bg-paper"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
        {servicos.length < 8 && (
          <button
            type="button"
            onClick={() => setServicos((prev) => [...prev, { nome: "Novo serviço", preco: "R$ 0" }])}
            className="mt-2 inline-flex h-10 items-center gap-1.5 rounded-md border border-line bg-white px-4 text-sm font-medium hover:bg-paper"
          >
            <Plus size={15} /> Adicionar serviço
          </button>
        )}

        <div className="mt-6">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Enviar foto do negócio"
            onChange={(e) => onFoto(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-11 items-center gap-2 rounded-md border border-line bg-white px-4 text-sm font-semibold hover:bg-paper"
          >
            <Camera size={16} /> {foto ? "Trocar a foto do negócio" : "Usar uma foto do meu negócio (opcional)"}
          </button>
          <p className="mt-1 text-xs text-ink-mute">A foto fica só no seu aparelho nesta prévia, não é enviada para ninguém.</p>
        </div>
      </div>

      {/* Celular com a prévia */}
      <div className="flex flex-col items-center">
        <div className="w-full max-w-[340px] rounded-[2.6rem] bg-neutral-900 p-3 shadow-2xl">
          <div className="overflow-hidden rounded-[2rem] bg-white">
            <div className="relative" style={{ backgroundColor: cor }}>
              {foto && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={foto} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
              )}
              <div className="relative px-5 pb-6 pt-8 text-center text-white">
                <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-white/40" />
                <p className="text-xl font-bold leading-tight">{nomeExibido}</p>
                <p className="mt-1 text-sm text-white/85">{ramo.tagline}</p>
                <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-white/70">
                  {ramo.label}
                  {cidade.trim() ? ` · ${cidade.trim()}` : ""}
                </p>
              </div>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-widest text-ink-mute">Serviços</p>
              <ul className="mt-2 divide-y divide-line">
                {servicos.map((s, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                    <span className="font-medium">{s.nome || "Serviço"}</span>
                    <span className="shrink-0 font-bold" style={{ color: cor }}>
                      {s.preco}
                    </span>
                  </li>
                ))}
                {servicos.length === 0 && <li className="py-3 text-sm text-ink-soft">Adicione um serviço ao lado.</li>}
              </ul>
              <span
                className="mt-4 flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-bold text-white"
                style={{ backgroundColor: cor }}
              >
                <MessageCircle size={17} /> Pedir pelo WhatsApp
              </span>
              <p className="mt-3 text-center text-[11px] text-ink-mute">
                Prévia demonstrativa · valores de exemplo editáveis
              </p>
            </div>
          </div>
        </div>

        <a
          href={waLink}
          target="_blank"
          rel="noreferrer"
          className="mt-6 inline-flex w-full max-w-[340px] items-center justify-center gap-2 rounded-xl bg-[#128c4b] px-6 py-3.5 text-base font-bold text-white hover:bg-[#0e733d]"
        >
          <MessageCircle size={19} /> Quero este site no ar
        </a>
        <button
          type="button"
          onClick={compartilharImagem}
          className="mt-3 inline-flex w-full max-w-[340px] items-center justify-center gap-2 rounded-xl border-2 border-black bg-white px-6 py-3 text-sm font-bold hover:bg-paper"
        >
          <Share2 size={17} /> Gerar imagem para postar
        </button>
        <p className="mt-2 flex max-w-[340px] items-start gap-1.5 text-center text-xs text-ink-mute">
          <ImageDown size={14} className="mt-0.5 shrink-0" />
          A imagem sai com o seu negócio e a marca da Garcia Digital: “Olha como ficaria o meu site! E o seu, como
          ficaria?”
        </p>
        {aviso && (
          <p role="status" className="mt-3 max-w-[340px] rounded-md bg-accent-tint px-4 py-2 text-center text-sm font-medium text-accent-dark">
            {aviso}
          </p>
        )}
      </div>
    </div>
  );
}
