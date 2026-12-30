"use client";

import { useCallback, useMemo, useState } from "react";
import {
  CalendarCheck,
  Check,
  LayoutTemplate,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Trash2,
  Bot,
  Store as StoreIcon,
} from "lucide-react";
import { AskFabrisiaButton } from "@/components/fabrisia/ask-button";
import { formatBRL } from "@/lib/utils";
import type { DemoSegmento } from "./demo-segments";
import { Vitrine } from "./vitrine";
import { BeforeAfter } from "./before-after";
import { LostOrdersSimulator } from "./lost-orders-simulator";
import { GuidedTour } from "./guided-tour";
import { PreviewForm } from "./preview-form";
import { ShareDemo } from "./share-demo";

type Tab = "agendamento" | "vitrine" | "loja" | "landing" | "crm" | "agente";

const SEGMENTS = {
  clinica: {
    label: "Clínica",
    business: "Clínica Vida Plena",
    services: [
      { name: "Consulta inicial", price: 180, minutes: 40 },
      { name: "Retorno", price: 90, minutes: 20 },
      { name: "Avaliação completa", price: 250, minutes: 60 },
    ],
    professionals: ["Dra. Ana", "Dr. Carlos"],
  },
  barbearia: {
    label: "Barbearia / Salão",
    business: "Barbearia do Zé",
    services: [
      { name: "Corte", price: 45, minutes: 30 },
      { name: "Barba", price: 35, minutes: 20 },
      { name: "Corte + barba", price: 70, minutes: 50 },
    ],
    professionals: ["Zé", "Rafa"],
  },
  oficina: {
    label: "Oficina",
    business: "Oficina Central",
    services: [
      { name: "Troca de óleo", price: 220, minutes: 40 },
      { name: "Revisão completa", price: 450, minutes: 120 },
      { name: "Alinhamento e balanceamento", price: 160, minutes: 60 },
    ],
    professionals: ["Equipe 1", "Equipe 2"],
  },
} as const;

type SegmentKey = keyof typeof SEGMENTS;
const TIMES = ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00"];
const OCCUPIED = new Set(["09:00", "14:00"]);

const PRODUCTS = [
  { id: "caderno", name: "Caderno pautado 200 folhas", price: 24.9, emoji: "📓" },
  { id: "caneta", name: "Kit canetas coloridas (12)", price: 39.9, emoji: "🖊️" },
  { id: "mochila", name: "Mochila escolar reforçada", price: 129.9, emoji: "🎒" },
  { id: "garrafa", name: "Garrafa térmica 750 ml", price: 59.9, emoji: "🍶" },
  { id: "estojo", name: "Estojo organizador", price: 34.9, emoji: "✏️" },
  { id: "papel", name: "Papel sulfite A4 (500 folhas)", price: 29.9, emoji: "📄" },
];

function nextDays(): { label: string; value: string }[] {
  const days: { label: string; value: string }[] = [];
  const fmt = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
  const full = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
  for (let i = 1; days.length < 7 && i < 14; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (d.getDay() === 0) continue;
    days.push({ label: fmt.format(d).replace(".", ""), value: full.format(d) });
  }
  return days;
}

function Cta({ question }: { question: string }) {
  return (
    <AskFabrisiaButton
      question={question}
      label="Quero um assim para o meu negócio"
      className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white shadow hover:bg-accent-dark"
    />
  );
}

function Scheduling({ initialSegment = "clinica" }: { initialSegment?: SegmentKey }) {
  const [segment, setSegment] = useState<SegmentKey>(initialSegment);
  const [service, setService] = useState(0);
  const [professional, setProfessional] = useState(0);
  const [day, setDay] = useState(0);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [done, setDone] = useState(false);
  const days = useMemo(nextDays, []);
  const seg = SEGMENTS[segment];
  const svc = seg.services[service];

  const waText = encodeURIComponent(
    `Olá, ${seg.business}! Quero agendar: ${svc.name} com ${seg.professionals[professional]}, ${days[day].value} às ${time ?? ""}. Meu nome é ${name || "..."}.`,
  );

  return (
    <div>
      <div className="flex gap-2" role="tablist" aria-label="Tipo de negócio">
        {(Object.keys(SEGMENTS) as SegmentKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setSegment(key);
              setService(0);
              setProfessional(0);
              setTime(null);
              setDone(false);
            }}
            className={`flex-1 rounded-full px-2 py-2 text-xs font-semibold ${
              segment === key ? "bg-black text-white" : "bg-white text-ink-soft border border-line"
            }`}
          >
            {SEGMENTS[key].label}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-white p-4 shadow-sm">
        <p className="text-lg font-semibold">{seg.business}</p>
        <p className="text-sm text-ink-soft">Agende em menos de 1 minuto, sem ligar.</p>

        <h3 className="mt-5 text-sm font-semibold">1. Escolha o serviço</h3>
        <div className="mt-2 space-y-2">
          {seg.services.map((s, i) => (
            <button
              key={s.name}
              type="button"
              onClick={() => setService(i)}
              className={`flex w-full items-center justify-between rounded-xl border px-3 py-3 text-left text-sm ${
                service === i ? "border-accent bg-accent-tint" : "border-line bg-white"
              }`}
            >
              <span>
                <span className="font-medium">{s.name}</span>
                <span className="block text-xs text-ink-mute">{s.minutes} min</span>
              </span>
              <span className="font-semibold">{formatBRL(s.price)}</span>
            </button>
          ))}
        </div>

        <h3 className="mt-5 text-sm font-semibold">2. Profissional</h3>
        <div className="mt-2 flex gap-2">
          {seg.professionals.map((p, i) => (
            <button
              key={p}
              type="button"
              onClick={() => setProfessional(i)}
              className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium ${
                professional === i ? "border-accent bg-accent-tint" : "border-line bg-white"
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <h3 className="mt-5 text-sm font-semibold">3. Dia</h3>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {days.map((d, i) => (
            <button
              key={d.value}
              type="button"
              onClick={() => setDay(i)}
              className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold capitalize ${
                day === i ? "border-accent bg-accent-tint" : "border-line bg-white"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <h3 className="mt-5 text-sm font-semibold">4. Horário</h3>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {TIMES.map((t) => {
            const occupied = OCCUPIED.has(t);
            return (
              <button
                key={t}
                type="button"
                disabled={occupied}
                onClick={() => setTime(t)}
                className={`rounded-xl border px-2 py-2.5 text-sm font-medium ${
                  occupied
                    ? "border-line bg-paper text-ink-mute line-through"
                    : time === t
                      ? "border-accent bg-accent text-white"
                      : "border-line bg-white"
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>
        <p className="mt-1 text-xs text-ink-mute">Horários riscados já estão ocupados — o cliente só vê o que está livre.</p>

        <h3 className="mt-5 text-sm font-semibold">5. Seu nome</h3>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex.: Maria Silva"
          className="mt-2 h-11 w-full rounded-xl border border-line px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        />

        {done ? (
          <div className="mt-5 rounded-xl bg-green-50 p-4 text-sm text-green-900" role="status">
            <p className="flex items-center gap-2 font-semibold">
              <Check size={18} /> Agendamento confirmado!
            </p>
            <p className="mt-1">
              {svc.name} com {seg.professionals[professional]}, {days[day].value} às {time}. No sistema real, a
              empresa recebe na hora e o cliente ganha lembrete automático.
            </p>
            <a
              href={`https://wa.me/?text=${waText}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex h-10 items-center rounded-lg bg-green-600 px-4 text-sm font-semibold text-white"
            >
              Enviar confirmação no WhatsApp
            </a>
          </div>
        ) : (
          <button
            type="button"
            disabled={!time || name.trim().length < 2}
            onClick={() => setDone(true)}
            className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-black text-sm font-semibold text-white disabled:opacity-40"
          >
            <CalendarCheck size={18} /> Confirmar agendamento
          </button>
        )}
      </div>
      <Cta question={`Vi a demonstração de agendamento para ${seg.label.toLowerCase()} e quero uma página de agendamento assim para o meu negócio. Pode me ajudar a montar o prompt do projeto?`} />
    </div>
  );
}

function Store({ empresa }: { empresa?: string }) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const items = PRODUCTS.filter((p) => cart[p.id]);
  const total = items.reduce((s, p) => s + p.price * cart[p.id], 0);
  const count = items.reduce((s, p) => s + cart[p.id], 0);
  const waText = encodeURIComponent(
    `Olá! Quero fazer um pedido:\n${items.map((p) => `• ${cart[p.id]}x ${p.name} — ${formatBRL(p.price * cart[p.id])}`).join("\n")}\nTotal: ${formatBRL(total)}`,
  );

  return (
    <div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <p className="text-lg font-semibold">{empresa || "Papelaria Central"}</p>
        <p className="text-sm text-ink-soft">Loja aberta 24 horas. Monte o pedido e envie pelo WhatsApp.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {PRODUCTS.map((p) => (
            <div key={p.id} className="rounded-xl border border-line p-3">
              <p className="text-3xl" aria-hidden>{p.emoji}</p>
              <p className="mt-2 min-h-10 text-sm font-medium leading-tight">{p.name}</p>
              <p className="mt-1 font-semibold">{formatBRL(p.price)}</p>
              {cart[p.id] ? (
                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label={`Diminuir ${p.name}`}
                    onClick={() => setCart((c) => ({ ...c, [p.id]: Math.max(0, c[p.id] - 1) }))}
                    className="grid size-8 place-items-center rounded-lg border border-line"
                  >
                    <Minus size={15} />
                  </button>
                  <span className="text-sm font-semibold">{cart[p.id]}</span>
                  <button
                    type="button"
                    aria-label={`Aumentar ${p.name}`}
                    onClick={() => setCart((c) => ({ ...c, [p.id]: c[p.id] + 1 }))}
                    className="grid size-8 place-items-center rounded-lg border border-line"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCart((c) => ({ ...c, [p.id]: 1 }))}
                  className="mt-2 flex h-9 w-full items-center justify-center gap-1 rounded-lg bg-black text-xs font-semibold text-white"
                >
                  <Plus size={14} /> Adicionar
                </button>
              )}
            </div>
          ))}
        </div>

        {count > 0 && (
          <div className="mt-4 rounded-xl bg-paper p-4">
            <p className="flex items-center justify-between text-sm font-semibold">
              <span className="flex items-center gap-2">
                <ShoppingCart size={16} /> Seu pedido ({count} {count === 1 ? "item" : "itens"})
              </span>
              <span>{formatBRL(total)}</span>
            </p>
            <div className="mt-2 space-y-1 text-sm text-ink-soft">
              {items.map((p) => (
                <p key={p.id} className="flex items-center justify-between">
                  <span>{cart[p.id]}x {p.name}</span>
                  <button
                    type="button"
                    aria-label={`Remover ${p.name}`}
                    onClick={() => setCart((c) => ({ ...c, [p.id]: 0 }))}
                    className="text-ink-mute hover:text-danger"
                  >
                    <Trash2 size={14} />
                  </button>
                </p>
              ))}
            </div>
            <a
              href={`https://wa.me/?text=${waText}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 flex h-11 items-center justify-center rounded-xl bg-green-600 text-sm font-semibold text-white"
            >
              Enviar pedido no WhatsApp
            </a>
          </div>
        )}
      </div>
      <Cta question="Vi a demonstração de loja virtual e quero uma loja assim para vender pela internet. Pode me ajudar a montar o prompt do projeto?" />
    </div>
  );
}

function Landing({ empresa }: { empresa?: string }) {
  const [sent, setSent] = useState(false);
  return (
    <div>
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <div className="bg-black px-5 py-8 text-center text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/60">{empresa || "Papelaria Central"}</p>
          <h3 className="mt-2 text-2xl font-semibold leading-tight">Material escolar completo, sem sair de casa</h3>
          <p className="mx-auto mt-2 max-w-xs text-sm text-white/70">
            Peça pelo WhatsApp e receba hoje. Volta às aulas sem fila e sem estresse.
          </p>
        </div>
        <div className="space-y-3 p-5 text-sm">
          {["Entrega no mesmo dia na cidade", "Parcele em até 3x sem juros", "Lista escolar montada para você"].map(
            (b) => (
              <p key={b} className="flex items-center gap-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-tint text-accent-dark">
                  <Check size={14} />
                </span>
                {b}
              </p>
            ),
          )}
          {sent ? (
            <p className="rounded-xl bg-green-50 p-4 font-medium text-green-900" role="status">
              Recebido! No sistema real, esse contato cairia direto no CRM da empresa como lead novo.
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
              className="space-y-2 pt-2"
            >
              <input
                required
                placeholder="Seu nome"
                className="h-11 w-full rounded-xl border border-line px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              />
              <input
                required
                inputMode="tel"
                placeholder="Seu WhatsApp com DDD"
                className="h-11 w-full rounded-xl border border-line px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              />
              <button type="submit" className="h-12 w-full rounded-xl bg-accent text-sm font-semibold text-white hover:bg-accent-dark">
                Quero receber a oferta
              </button>
              <p className="text-center text-xs text-ink-mute">Página focada em um objetivo: transformar visita em contato.</p>
            </form>
          )}
        </div>
      </div>
      <Cta question="Vi a demonstração de landing page e quero uma página assim para captar clientes. Pode me ajudar a montar o prompt do projeto?" />
    </div>
  );
}

function CrmTour() {
  const columns = [
    { title: "Novo", cards: ["Papelaria Central", "Clínica Vida Plena"] },
    { title: "Em contato", cards: ["Barbearia do Zé"] },
    { title: "Proposta", cards: ["Oficina Central"] },
    { title: "Ganho", cards: ["Loja da Maria"] },
  ];
  return (
    <div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <p className="text-lg font-semibold">Garcia CRM</p>
        <p className="text-sm text-ink-soft">A gestão por trás da página: nada se perde.</p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Leads novos", value: "12" },
            { label: "Agendamentos hoje", value: "8" },
            { label: "A receber", value: "R$ 4.250" },
          ].map((c) => (
            <div key={c.label} className="rounded-xl bg-paper p-3">
              <p className="text-lg font-semibold">{c.value}</p>
              <p className="text-[11px] text-ink-soft">{c.label}</p>
            </div>
          ))}
        </div>
        <h3 className="mt-5 text-sm font-semibold">Funil de negociações</h3>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {columns.map((col) => (
            <div key={col.title} className="w-36 shrink-0 rounded-xl bg-line/40 p-2">
              <p className="px-1 text-xs font-semibold">
                {col.title} <span className="font-normal text-ink-mute">({col.cards.length})</span>
              </p>
              {col.cards.map((card) => (
                <p key={card} className="mt-2 rounded-lg bg-white p-2 text-xs font-medium shadow-sm">
                  {card}
                </p>
              ))}
            </div>
          ))}
        </div>
        <div className="mt-4 space-y-2 text-sm">
          {[
            "Lead do site cai direto no funil, com responsável e valor estimado",
            "Orçamento vira contrato e cobrança com Pix",
            "Cliente acompanha tudo pelo portal, sem precisar ligar",
          ].map((b) => (
            <p key={b} className="flex items-start gap-2">
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent-tint text-accent-dark">
                <Check size={14} />
              </span>
              {b}
            </p>
          ))}
        </div>
      </div>
      <Cta question="Vi a demonstração do Garcia CRM e quero organizar minha empresa assim. Pode me ajudar a montar o prompt do projeto?" />
    </div>
  );
}


function InstagramAgentDemo() {
  const rows = [
    ["10h", "Post publicado", "Arte e legenda criadas no estilo da loja"],
    ["14h", "Comentário respondido", "\u201cVocês entregam no bairro?\u201d — respondido e direcionado ao WhatsApp"],
    ["17h", "Carrossel publicado", "3 telas com os produtos da semana"],
    ["21h", "Relatório do dia", "2 posts, 18 respostas e 1 negociação aguardando você"],
  ];
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-black p-5 text-white">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/60"><Bot size={15} /> Agente Virtual do Instagram</p>
        <h2 className="mt-2 text-lg font-semibold">Seu Instagram trabalhando sozinho</h2>
        <p className="mt-1 text-sm text-white/70">
          Ele cria post, carrossel e story, publica nos horários combinados, responde comentários e mensagens
          de quem chamou a loja e manda o relatório do dia. Você escolhe o nome e a voz — mulher ou homem.
          Não precisa ter Garcia CRM nem site.
        </p>
      </div>
      <div className="space-y-2">
        {rows.map(([hora, titulo, texto]) => (
          <div key={hora} className="flex gap-3 rounded-xl border border-line bg-white p-4 text-sm">
            <span className="font-semibold text-accent-dark">{hora}</span>
            <span><strong>{titulo}.</strong> <span className="text-ink-soft">{texto}</span></span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        {[["Pequena", "R$ 249/mês", "1 post/dia · 50 respostas"], ["Média", "R$ 499/mês", "até 3 posts · 120 respostas"], ["Grande", "R$ 899+/mês", "200+ respostas · 24h"]].map(([n, v, d]) => (
          <div key={n} className="rounded-xl border border-line bg-white p-3">
            <p className="font-semibold">{n}</p><p className="font-semibold text-accent-dark">{v}</p><p className="text-ink-soft">{d}</p>
          </div>
        ))}
      </div>
      <p className="text-center text-xs text-ink-soft">Entrada de R$ 150 ou sem entrada, dividida nas 6 primeiras mensalidades. Contrato mínimo de 6 meses.</p>
      <Cta question="Vi a demonstração do Agente Virtual do Instagram e quero um assim para o meu negócio. Pode me ajudar a escolher o plano?" />
    </div>
  );
}

const TABS: { key: Tab; label: string; icon: typeof CalendarCheck }[] = [
  { key: "agendamento", label: "Agendar", icon: CalendarCheck },
  { key: "vitrine", label: "Vitrine", icon: StoreIcon },
  { key: "loja", label: "Loja", icon: ShoppingBag },
  { key: "landing", label: "Landing", icon: LayoutTemplate },
  { key: "crm", label: "CRM", icon: Sparkles },
  { key: "agente", label: "Agente", icon: Bot },
];

export function DemoApp({
  empresa,
  channel,
  segmento,
  whatsappNumber,
}: {
  empresa?: string;
  channel?: string | null;
  segmento?: DemoSegmento | null;
  whatsappNumber?: string | null;
}) {
  function openTab(key: Tab) {
    setTab(key);
    // Item 91: registra o clique na aba para o painel administrativo.
    void fetch("/api/fabrisia/publico/evento", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "demo_aba", detail: key, channel: channel ?? "demonstracao" }),
    }).catch(() => {});
  }
  // Link com ?segmento= válido abre direto na Vitrine daquele segmento.
  const [tab, setTab] = useState<Tab>(segmento ? "vitrine" : "agendamento");
  const [tourStep, setTourStep] = useState<number | null>(null);
  const handleTourStep = useCallback((step: number | null) => setTourStep(step), []);
  const schedulingSegment: SegmentKey =
    segmento === "oficina" ? "oficina" : segmento === "beleza" ? "barbearia" : "clinica";
  return (
    <div className="mx-auto w-full max-w-md px-4 pb-28">
      <div className="sticky top-0 z-30 -mx-4 bg-paper/95 px-4 py-3 backdrop-blur">
        <div
          className={`grid grid-cols-6 gap-1 rounded-2xl border border-line bg-white p-1 shadow-sm ${
            tourStep === 0 ? "ring-2 ring-accent ring-offset-2 ring-offset-paper" : ""
          }`}
          role="tablist"
          aria-label="Demonstrações"
        >
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => openTab(key)}
              className={`flex flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-[11px] font-semibold ${
                tab === key ? "bg-black text-white" : "text-ink-soft"
              }`}
            >
              <Icon size={18} aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>
      <GuidedTour onStepChange={handleTourStep} />
      <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-900">
        Demonstração interativa — toque e teste como se fosse o seu cliente.
      </p>
      {tab === "agendamento" && <Scheduling initialSegment={schedulingSegment} />}
      {tab === "vitrine" && (
        <Vitrine empresa={empresa} segmento={segmento} whatsappNumber={whatsappNumber} />
      )}
      {tab === "loja" && <Store empresa={empresa} />}
      {tab === "landing" && <Landing empresa={empresa} />}
      {tab === "crm" && <CrmTour />}
      {tab === "agente" && <InstagramAgentDemo />}

      <BeforeAfter />
      <LostOrdersSimulator />
      <PreviewForm empresa={empresa} channel={channel} segmento={segmento} />
      <ShareDemo empresa={empresa} channel={channel} segmento={segmento} />
    </div>
  );
}
