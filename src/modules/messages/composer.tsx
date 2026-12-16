"use client";

import { useMemo, useState } from "react";
import { Check, MessageCircle } from "lucide-react";
import { logMessage } from "./actions";
import { waNumber } from "@/lib/contacts";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Card, Badge } from "@/components/ui/card";

export type Recipient = { key: string; kind: "client" | "lead"; id: string; name: string; phone: string; greet?: string };

const templates = (origin: string) => [
  { label: "Apresentação", text: `Olá, {nome}! Aqui é da Garcia Digital. Preparei uma apresentação do que fazemos (sites, lojas virtuais, aplicativos e identidade visual): ${origin}/apresentacao` },
  { label: "Novidade", text: "Olá, {nome}! Aqui é da Garcia Digital. Temos novidades que podem ajudar o seu negócio. Posso te contar mais?" },
  { label: "Retorno", text: "Olá, {nome}! Tudo bem? Passando para saber se você teve a chance de ver nossa proposta. Fico à disposição." },
  { label: "Lembrete", text: "Olá, {nome}! Um lembrete amigável da Garcia Digital sobre o nosso combinado. Qualquer dúvida, é só chamar." },
];

export function MessageComposer({
  recipients, origin, initialMessage, templates: dbTemplates,
}: {
  recipients: Recipient[]; origin: string; initialMessage?: string;
  templates?: { label: string; text: string }[];
}) {
  const TEMPLATES = dbTemplates && dbTemplates.length > 0 ? dbTemplates : templates(origin);
  const [source, setSource] = useState("all");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState(initialMessage || TEMPLATES[0].text);
  const [step, setStep] = useState<"choose" | "send">("choose");
  const [opened, setOpened] = useState<Set<string>>(new Set());

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipients.filter((r) =>
      (source === "all" || r.kind === source) && (!q || r.name.toLowerCase().includes(q) || r.phone.includes(q)));
  }, [recipients, source, query]);

  const allPicked = visible.length > 0 && visible.every((r) => picked.has(r.key));
  const toggleAll = () => setPicked((p) => { const n = new Set(p); visible.forEach((r) => (allPicked ? n.delete(r.key) : n.add(r.key))); return n; });
  const toggle = (k: string) => setPicked((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const chosen = recipients.filter((r) => picked.has(r.key));

  const personalize = (r: Recipient) => message.replaceAll("{nome}", (r.greet || r.name).split(" ")[0]).replaceAll("{empresa}", r.name);
  const open = (r: Recipient) => {
    const num = waNumber(r.phone);
    if (!num) return;
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(personalize(r))}`, "_blank", "noopener");
    setOpened((o) => new Set(o).add(r.key));
    void logMessage(r.kind, r.id, personalize(r));
  };

  if (step === "send") {
    return (
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">Enviar para {chosen.length} {chosen.length === 1 ? "contato" : "contatos"}</h2>
          <Button variant="outline" onClick={() => setStep("choose")}>Voltar</Button>
        </div>
        <p className="mb-4 text-sm text-ink-soft">Clique em cada nome: o WhatsApp abre com a mensagem pronta e você só aperta enviar.</p>
        <ul className="divide-y divide-line">
          {chosen.map((r) => {
            const valid = !!waNumber(r.phone);
            const done = opened.has(r.key);
            return (
              <li key={r.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{r.name}</p>
                  <p className="truncate text-xs text-ink-mute">{personalize(r)}</p>
                </div>
                {valid ? (
                  <Button variant={done ? "outline" : "primary"} onClick={() => open(r)}>
                    {done ? <><Check size={15} /> Aberto, abrir de novo</> : <><MessageCircle size={15} /> Abrir WhatsApp</>}
                  </Button>
                ) : <Badge tone="danger">Telefone inválido</Badge>}
              </li>
            );
          })}
        </ul>
      </Card>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Select value={source} onChange={(e) => setSource(e.target.value)} className="max-w-40" aria-label="Origem">
            <option value="all">Todos</option><option value="client">Clientes</option><option value="lead">Leads</option>
          </Select>
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar" className="max-w-xs" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={allPicked} onChange={toggleAll} className="size-4 accent-accent" /> Selecionar {query || source !== "all" ? "os filtrados" : "todos"}
          </label>
        </div>
        <ul className="max-h-[32rem] divide-y divide-line overflow-y-auto rounded-md border border-line">
          {visible.length === 0 && <li className="p-4 text-sm text-ink-soft">Nenhum contato com telefone encontrado.</li>}
          {visible.map((r) => (
            <li key={r.key} className="flex items-center gap-3 px-3 py-2 text-sm">
              <input type="checkbox" checked={picked.has(r.key)} onChange={() => toggle(r.key)} aria-label={`Selecionar ${r.name}`} className="size-4 accent-accent" />
              <span className="min-w-0 flex-1 truncate font-medium">{r.name}</span>
              <Badge tone={r.kind === "client" ? "accent" : "neutral"}>{r.kind === "client" ? "Cliente" : "Lead"}</Badge>
              <span className="shrink-0 text-ink-soft">{r.phone}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="h-fit p-6">
        <h2 className="mb-3 font-semibold">Mensagem</h2>
        <div className="mb-3 flex flex-wrap gap-2">
          {TEMPLATES.map((t) => (
            <button key={t.label} type="button" onClick={() => setMessage(t.text)}
              className="rounded-md border border-line px-2.5 py-1 text-xs hover:bg-paper">{t.label}</button>
          ))}
        </div>
        <Textarea value={message} onChange={(e) => setMessage(e.target.value)} className="min-h-40" aria-label="Texto da mensagem" />
        <p className="mt-2 text-xs text-ink-mute">Use <code>{"{nome}"}</code> para colocar o primeiro nome de cada pessoa.</p>
        <p className="mt-3 rounded-md bg-warn-tint p-3 text-xs text-warn">Envie apenas para quem aceitou receber seus contatos. Disparos para quem não conhece sua empresa podem levar ao bloqueio do seu número.</p>
        <Button className="mt-4 w-full" disabled={chosen.length === 0 || !message.trim()} onClick={() => setStep("send")}>
          Continuar com {chosen.length} {chosen.length === 1 ? "contato" : "contatos"}
        </Button>
      </Card>
    </div>
  );
}
