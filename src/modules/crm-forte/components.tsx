"use client";

// Componentes do Lote 3 que precisam de interação no navegador:
// modelos de WhatsApp (38), importação CSV (39), notificações (41/42)
// e quadro de assinatura (55).

import { useEffect, useMemo, useRef, useState, useActionState } from "react";
import Link from "next/link";
import { Bell, BellRing, Eraser, MessageCircle, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { CopyTextButton } from "@/components/copy-text-button";
import { waNumber, normPhone } from "@/lib/contacts";
import { parseCsv } from "@/lib/csv";
import {
  applyTemplate, normHeader, situationLabel, SIGNATURE_CONSENT,
  type WhatsappTemplate,
} from "@/lib/crm-forte";
import { importLeadsCsv, saveContractSignature, type ImportLeadRow } from "./actions";
import type { LeadTag } from "@/types/database";

// ───────── 38 · Modelos de WhatsApp por situação, com {nome} ─────────

export function WhatsappTemplatePicker({
  templates, phone, nome, empresa, apresentacao,
}: {
  templates: WhatsappTemplate[];
  phone: string | null;
  nome: string;
  empresa?: string | null;
  apresentacao?: string | null;
}) {
  const [picked, setPicked] = useState(templates[0]?.id ?? "");
  const template = templates.find((t) => t.id === picked) ?? templates[0];
  const message = template
    ? applyTemplate(template.body, { nome, empresa, apresentacao })
    : "";
  const wa = waNumber(phone);

  return (
    <div className="space-y-3">
      <Select value={picked} onChange={(e) => setPicked(e.target.value)} aria-label="Modelo de mensagem">
        {templates.map((t) => (
          <option key={t.id} value={t.id}>{situationLabel(t.situation)} — {t.title}</option>
        ))}
      </Select>
      <p className="whitespace-pre-wrap rounded-md bg-paper p-3 text-sm">{message}</p>
      <div className="flex flex-wrap gap-2">
        {wa ? (
          <a
            href={`https://wa.me/${wa}?text=${encodeURIComponent(message)}`}
            target="_blank" rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-white hover:bg-accent-dark"
          >
            <MessageCircle size={15} aria-hidden /> Abrir no WhatsApp
          </a>
        ) : (
          <p className="text-sm text-ink-soft">Sem telefone válido para abrir o WhatsApp.</p>
        )}
        <CopyTextButton text={message} label="Copiar mensagem" />
      </div>
      <p className="text-xs text-ink-mute">
        O envio é assistido: o WhatsApp abre com o texto pronto e você aperta enviar.
        Envie só para quem aceitou receber seus contatos.{" "}
        <Link href="/modelos-whatsapp" className="underline">Gerenciar modelos</Link>
      </p>
    </div>
  );
}

// ───────── 39 · Importação de leads por CSV, com aviso de duplicidade ─────────

const COLUMN_ALIASES: Record<keyof ImportLeadRow, string[]> = {
  name: ["nome", "nome do contato", "contato", "cliente", "name"],
  company: ["empresa", "razao social", "negocio", "company"],
  phone: ["telefone", "whatsapp", "celular", "fone", "phone", "numero"],
  email: ["email", "e mail"],
  source: ["origem", "fonte", "source", "canal"],
  segment: ["ramo", "segmento", "ramo da empresa", "area"],
  proprietor: ["proprietario", "dono", "responsavel pela empresa", "socio"],
  value: ["valor", "valor estimado", "estimativa", "orcamento"],
  notes: ["observacoes", "observacao", "notas", "obs", "comentario"],
};

function rowsFromCsv(raw: string): ImportLeadRow[] {
  const table = parseCsv(raw);
  if (table.length === 0) return [];
  const header = table[0].map(normHeader);
  const hasHeader = header.some((h) => Object.values(COLUMN_ALIASES).flat().includes(h));
  const indexOf = (key: keyof ImportLeadRow) =>
    hasHeader ? header.findIndex((h) => COLUMN_ALIASES[key].includes(h)) : -1;
  const idx = {
    name: indexOf("name"), company: indexOf("company"), phone: indexOf("phone"),
    email: indexOf("email"), source: indexOf("source"), segment: indexOf("segment"),
    proprietor: indexOf("proprietor"), value: indexOf("value"), notes: indexOf("notes"),
  };
  // Sem cabeçalho reconhecido: assume nome;telefone;email nas primeiras colunas.
  if (!hasHeader) { idx.name = 0; idx.phone = 1; idx.email = 2; }
  const cell = (row: string[], i: number) => (i >= 0 ? (row[i] ?? "").trim() : "");
  return (hasHeader ? table.slice(1) : table)
    .map((row) => ({
      name: cell(row, idx.name),
      company: cell(row, idx.company),
      phone: cell(row, idx.phone),
      email: cell(row, idx.email),
      source: cell(row, idx.source),
      segment: cell(row, idx.segment),
      proprietor: cell(row, idx.proprietor),
      value: cell(row, idx.value),
      notes: cell(row, idx.notes),
    }))
    .filter((r) => r.name || r.phone || r.email)
    .slice(0, 1000);
}

export function ImportLeadsCsv({
  existingPhones, existingEmails,
}: {
  existingPhones: string[];
  existingEmails: string[];
}) {
  const [state, action, pending] = useActionState(importLeadsCsv, undefined);
  const [rows, setRows] = useState<ImportLeadRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");

  const phones = useMemo(() => new Set(existingPhones), [existingPhones]);
  const emails = useMemo(() => new Set(existingEmails), [existingEmails]);

  const annotated = useMemo(() => {
    const seen = new Set<string>();
    return rows.map((r) => {
      const phone = normPhone(r.phone);
      const email = (r.email ?? "").toLowerCase().trim();
      const key = phone.length >= 10 ? `p:${phone}` : email ? `e:${email}` : "";
      let status: "novo" | "duplicado" | "sem-nome" = "novo";
      if (!r.name.trim()) status = "sem-nome";
      else if ((phone.length >= 10 && phones.has(phone)) || (email && emails.has(email)) || (key && seen.has(key))) {
        status = "duplicado";
      }
      if (key) seen.add(key);
      return { ...r, status };
    });
  }, [rows, phones, emails]);

  const novos = annotated.filter((r) => r.status === "novo").length;
  const duplicados = annotated.filter((r) => r.status === "duplicado").length;
  const semNome = annotated.filter((r) => r.status === "sem-nome").length;

  async function onFile(file: File | undefined) {
    setError("");
    if (!file) return;
    setFileName(file.name);
    try {
      const parsed = rowsFromCsv(await file.text());
      if (parsed.length === 0) setError("Não achei linhas nessa planilha. Confira se é um CSV com nome e telefone.");
      setRows(parsed);
    } catch {
      setError("Não consegui ler esse arquivo. Salve a planilha como CSV e tente de novo.");
    }
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h2 className="mb-2 font-semibold">1. Escolha a planilha (CSV)</h2>
        <p className="mb-4 text-sm text-ink-soft">
          No Excel ou Google Planilhas, use <strong>Salvar como / Baixar → CSV</strong>. Colunas reconhecidas:
          nome, empresa, telefone (ou whatsapp), e-mail, origem, ramo, proprietário, valor estimado e observações.
          Separador <code>;</code> ou <code>,</code>, até 1.000 linhas.
        </p>
        <input
          type="file" accept=".csv,text/csv" aria-label="Arquivo CSV de leads"
          onChange={(e) => void onFile(e.target.files?.[0])}
          className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-paper file:px-3 file:py-2 file:text-sm"
        />
        {fileName && <p className="mt-2 text-xs text-ink-mute">{fileName}</p>}
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </Card>

      {annotated.length > 0 && (
        <Card className="p-6">
          <h2 className="mb-2 font-semibold">2. Confira antes de importar</h2>
          <p className="mb-4 text-sm text-ink-soft">
            <strong>{novos}</strong> novo{novos === 1 ? "" : "s"}
            {duplicados > 0 && <> · <strong className="text-danger">{duplicados} duplicado{duplicados === 1 ? "" : "s"}</strong> (telefone ou e-mail já cadastrado, ou repetido na planilha)</>}
            {semNome > 0 && <> · {semNome} sem nome (será ignorado)</>}.
          </p>
          <div className="max-h-96 overflow-auto rounded-md border border-line">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-paper text-left text-xs text-ink-mute">
                <tr>
                  <th className="px-3 py-2 font-medium">Situação</th>
                  <th className="px-3 py-2 font-medium">Nome</th>
                  <th className="px-3 py-2 font-medium">Empresa</th>
                  <th className="px-3 py-2 font-medium">Telefone</th>
                  <th className="px-3 py-2 font-medium">E-mail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {annotated.slice(0, 200).map((r, i) => (
                  <tr key={i} className={r.status !== "novo" ? "bg-danger-tint/50" : undefined}>
                    <td className="px-3 py-2">
                      {r.status === "novo" && <span className="rounded bg-accent-tint px-2 py-0.5 text-xs font-medium text-accent-dark">Novo</span>}
                      {r.status === "duplicado" && <span className="rounded bg-danger-tint px-2 py-0.5 text-xs font-medium text-danger">Duplicado</span>}
                      {r.status === "sem-nome" && <span className="rounded bg-paper px-2 py-0.5 text-xs font-medium text-ink-soft">Sem nome</span>}
                    </td>
                    <td className="px-3 py-2">{r.name || "—"}</td>
                    <td className="px-3 py-2">{r.company || "—"}</td>
                    <td className="px-3 py-2">{r.phone || "—"}</td>
                    <td className="px-3 py-2">{r.email || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {annotated.length > 200 && (
            <p className="mt-2 text-xs text-ink-mute">Mostrando as primeiras 200 linhas de {annotated.length}; a importação vale para todas.</p>
          )}

          <form action={action} className="mt-5 space-y-3">
            <input type="hidden" name="rows" value={JSON.stringify(rows)} />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="consent" required className="mt-0.5 size-4 accent-accent" />
              <span>Esses contatos autorizaram o contato ou têm relação legítima com a empresa (LGPD). Não é lista comprada de terceiros.</span>
            </label>
            {duplicados > 0 && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="include_duplicates" className="mt-0.5 size-4 accent-accent" />
                <span>Importar também os {duplicados} duplicados mesmo assim (sem marcar, eles são ignorados).</span>
              </label>
            )}
            {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
            {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
            <Button type="submit" disabled={pending || novos === 0}>
              <Upload size={15} aria-hidden /> {pending ? "Importando..." : `Importar ${novos} lead${novos === 1 ? "" : "s"}`}
            </Button>
          </form>
        </Card>
      )}
      {annotated.length === 0 && state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
    </div>
  );
}

// ───────── 41/42 · Notificação de lead novo e chamado novo ─────────

type Notice = {
  kind: "lead" | "ticket";
  id: string;
  title: string;
  detail: string;
  href: string;
  at: string;
};

export function Notifications({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [toasts, setToasts] = useState<Notice[]>([]);
  const [permission, setPermission] = useState<string>("default");
  const cursor = useRef<string>(new Date().toISOString());
  const seen = useRef<Set<string>>(new Set());

  useEffect(() => {
    if ("Notification" in window) setPermission(Notification.permission);
    const stored = window.localStorage.getItem(`gd-notif-cursor-${userId}`);
    if (stored && !Number.isNaN(Date.parse(stored))) cursor.current = stored;

    let alive = true;
    async function poll(first: boolean) {
      try {
        const since = first
          ? new Date(Date.now() - 7 * 86400000).toISOString()
          : cursor.current;
        const res = await fetch(`/api/notificacoes?desde=${encodeURIComponent(since)}`, {
          headers: { accept: "application/json" },
        });
        if (!res.ok || !alive) return;
        const data = (await res.json()) as { notices: Notice[]; serverTime: string };
        const fresh = data.notices.filter((n) => !seen.current.has(`${n.kind}:${n.id}`));
        fresh.forEach((n) => seen.current.add(`${n.kind}:${n.id}`));
        if (fresh.length > 0) {
          setNotices((prev) => [...fresh, ...prev].slice(0, 30));
          if (!first) {
            setToasts((prev) => [...fresh, ...prev].slice(0, 4));
            if ("Notification" in window && Notification.permission === "granted") {
              for (const n of fresh.slice(0, 3)) {
                try {
                  const notif = new Notification(
                    n.kind === "lead" ? "Lead novo na Garcia Digital" : "Chamado novo na Garcia Digital",
                    { body: `${n.title} — ${n.detail}`, tag: `${n.kind}-${n.id}` },
                  );
                  notif.onclick = () => { window.focus(); window.location.href = n.href; };
                } catch { /* navegador sem suporte: fica o aviso no painel */ }
              }
            }
          }
        }
        cursor.current = data.serverTime;
        window.localStorage.setItem(`gd-notif-cursor-${userId}`, data.serverTime);
      } catch { /* sem rede: tenta no próximo ciclo */ }
    }

    void poll(true);
    const timer = window.setInterval(() => void poll(false), 60_000);
    const onVisible = () => { if (document.visibilityState === "visible") void poll(false); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId]);

  const unread = toasts.length;

  return (
    <div className="print:hidden">
      <div className="fixed bottom-24 left-4 z-40 flex flex-col items-start gap-2 md:bottom-6 md:left-[17rem]">
        {toasts.map((n) => (
          <div key={`${n.kind}:${n.id}`} role="status" className="w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-white p-3 shadow-lg">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent-dark">
              {n.kind === "lead" ? "Lead novo" : "Chamado novo"}
            </p>
            <p className="mt-0.5 truncate text-sm font-medium">{n.title}</p>
            <p className="truncate text-xs text-ink-soft">{n.detail}</p>
            <div className="mt-2 flex gap-2">
              <Link href={n.href} className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-xs font-medium text-white hover:bg-accent-dark">
                Abrir
              </Link>
              <button
                type="button" aria-label="Dispensar aviso"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== n.id))}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-3 text-xs hover:bg-paper"
              >
                <X size={13} aria-hidden /> Dispensar
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => { setOpen((v) => !v); setToasts([]); }}
          aria-label="Notificações de leads e chamados novos"
          className="relative grid size-11 place-items-center rounded-full border border-line bg-white shadow-md hover:bg-paper"
        >
          <Bell size={19} aria-hidden />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-[#F5B301] px-1 text-[11px] font-bold text-black">
              {unread}
            </span>
          )}
        </button>
      </div>

      {open && (
        <div className="fixed bottom-40 left-4 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-white p-4 shadow-xl md:bottom-20 md:left-[17rem]">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Leads e chamados recentes</h2>
            <button type="button" aria-label="Fechar notificações" onClick={() => setOpen(false)} className="text-ink-soft hover:text-ink">
              <X size={16} aria-hidden />
            </button>
          </div>
          {permission === "default" && "Notification" in window && (
            <button
              type="button"
              onClick={() => void Notification.requestPermission().then(setPermission)}
              className="mb-3 inline-flex h-9 items-center gap-2 rounded-md border border-line px-3 text-xs font-medium hover:bg-paper"
            >
              <BellRing size={14} aria-hidden /> Avisar também pelo navegador
            </button>
          )}
          {permission === "denied" && (
            <p className="mb-3 text-xs text-ink-mute">
              Avisos do navegador bloqueados neste aparelho; os avisos continuam aparecendo aqui no painel.
            </p>
          )}
          {notices.length === 0 ? (
            <p className="text-sm text-ink-soft">Nenhum lead ou chamado novo nos últimos 7 dias.</p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-y-auto">
              {notices.map((n) => (
                <li key={`${n.kind}:${n.id}`}>
                  <Link href={n.href} onClick={() => setOpen(false)} className="block rounded-md border border-line p-2.5 hover:bg-paper">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-accent-dark">
                      {n.kind === "lead" ? "Lead novo" : "Chamado novo"} ·{" "}
                      {new Date(n.at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </p>
                    <p className="truncate text-sm font-medium">{n.title}</p>
                    <p className="truncate text-xs text-ink-soft">{n.detail}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[11px] text-ink-mute">Confere a cada minuto enquanto o CRM estiver aberto. Sem serviço pago.</p>
        </div>
      )}
    </div>
  );
}

// ───────── 55 · Assinatura desenhada na tela do celular ─────────

export function SignaturePad({
  contractId, defaultName, defaultDocument,
}: {
  contractId: string;
  defaultName: string;
  defaultDocument: string | null;
}) {
  const [state, action, pending] = useActionState(saveContractSignature.bind(null, contractId), undefined);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const [dataUrl, setDataUrl] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.strokeStyle = "#14202B";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = point(e);
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || !last.current) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const p = point(e);
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
    setHasInk(true);
  }

  function end() {
    drawing.current = false;
    last.current = null;
    if (canvasRef.current) setDataUrl(canvasRef.current.toDataURL("image/png"));
  }

  function clear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, rect.width, rect.height);
    setHasInk(false);
    setDataUrl("");
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="signature_data" value={dataUrl} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome de quem assina">
          <Input name="signer_name" required defaultValue={defaultName} autoComplete="name" />
        </Field>
        <Field label="CPF ou CNPJ de quem assina" hint="Opcional, mas ajuda a identificar.">
          <Input name="signer_document" defaultValue={defaultDocument ?? ""} inputMode="numeric" />
        </Field>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium">Assinatura — desenhe com o dedo ou a caneta</p>
        <canvas
          ref={canvasRef}
          aria-label="Quadro para desenhar a assinatura"
          className="h-44 w-full touch-none rounded-md border-2 border-dashed border-line bg-white"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onPointerLeave={end}
        />
        <div className="mt-2 flex items-center justify-between">
          <p className="text-xs text-ink-mute">{hasInk ? "Assinatura desenhada." : "Quadro vazio."}</p>
          <button type="button" onClick={clear} className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-3 text-xs hover:bg-paper">
            <Eraser size={13} aria-hidden /> Limpar e assinar de novo
          </button>
        </div>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="consent" required className="mt-0.5 size-4 accent-accent" />
        <span>{SIGNATURE_CONSENT}</span>
      </label>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending || !hasInk} className="w-full sm:w-auto">
        {pending ? "Registrando assinatura..." : "Registrar assinatura"}
      </Button>
      <p className="text-xs text-ink-mute">
        Assinatura eletrônica simples: ficam guardados o desenho, nome, documento informado,
        data/hora, aparelho e a declaração acima. Não é assinatura com certificado ICP-Brasil/gov.br.
      </p>
    </form>
  );
}

// ───────── 45/51 · Formulários com retorno (etiqueta nova, anexo no lead) ─────────

import { createLeadTag, createTask as createTaskAction, uploadLeadAttachment } from "./actions";
import { TAG_COLORS } from "@/lib/crm-forte";

export function CreateTagForm({ leadId }: { leadId: string }) {
  const [state, action, pending] = useActionState(createLeadTag, undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="lead_id" value={leadId} />
      <Field label="Nova etiqueta">
        <Input name="name" placeholder="Ex.: Urgente" maxLength={40} />
      </Field>
      <Field label="Cor">
        <Select name="color" defaultValue={TAG_COLORS[3]} aria-label="Cor da etiqueta">
          {TAG_COLORS.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </Field>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Criando..." : "Criar e aplicar"}
      </Button>
      {state?.error && <p role="alert" className="w-full text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="w-full text-sm text-accent-dark">{state.ok}</p>}
    </form>
  );
}

export function LeadAttachmentForm({ leadId }: { leadId: string }) {
  const [state, action, pending] = useActionState(uploadLeadAttachment.bind(null, leadId), undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <Field label="Arquivo (foto, PDF ou áudio, até 10 MB)">
        <input
          name="file" type="file" accept="image/*,application/pdf,audio/*"
          aria-label="Arquivo do anexo"
          className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-paper file:px-3 file:py-2 file:text-sm"
        />
      </Field>
      <Field label="Nome do anexo" hint="Opcional. Se vazio, usa o nome do arquivo.">
        <Input name="name" placeholder="Ex.: foto da fachada, proposta antiga" />
      </Field>
      <Field label="Transcrição do áudio" hint="Cole aqui o texto do áudio (do WhatsApp ou ditado). Pode enviar só a transcrição, sem arquivo.">
        <Textarea name="transcript" placeholder="Transcrição da mensagem de voz..." />
      </Field>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Enviando..." : "Adicionar anexo"}
      </Button>
    </form>
  );
}

export function TaskForm({
  staff, leadId, clientId, defaultAssignee,
}: {
  staff: { id: string; full_name: string }[];
  leadId?: string;
  clientId?: string;
  defaultAssignee?: string;
}) {
  const [state, action, pending] = useActionState(
    createTaskAction,
    undefined,
  );
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      {leadId && <input type="hidden" name="lead_id" value={leadId} />}
      {clientId && <input type="hidden" name="client_id" value={clientId} />}
      <Field label="Nova tarefa">
        <Input name="title" required placeholder="Ex.: Ligar para fechar a proposta" maxLength={200} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Prazo">
          <Input name="due_date" type="date" />
        </Field>
        <Field label="Responsável">
          <Select name="assignee_id" defaultValue={defaultAssignee ?? ""}>
            <option value="">Eu mesmo</option>
            {staff.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </Select>
        </Field>
        <Field label="Prioridade">
          <Select name="priority" defaultValue="normal">
            <option value="baixa">Baixa</option>
            <option value="normal">Normal</option>
            <option value="alta">Alta</option>
          </Select>
        </Field>
      </div>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Criando..." : "Criar tarefa"}
      </Button>
    </form>
  );
}

// ───────── 45 · Etiqueta colorida (chip) ─────────

export function TagChip({ tag }: { tag: LeadTag }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
      style={{ backgroundColor: tag.color }}
    >
      {tag.name}
    </span>
  );
}


// ───────── 38/44 · Formulários com retorno (modelo, meta) ─────────

import { saveMonthlyGoal, saveWhatsappTemplate } from "./actions";
import { TEMPLATE_SITUATIONS } from "@/lib/crm-forte";
import type { MonthlyGoal } from "@/types/database";

export function WhatsappTemplateForm({
  template,
}: {
  template?: { id: string; situation: string; title: string; body: string; active: boolean };
}) {
  const [state, action, pending] = useActionState(
    saveWhatsappTemplate.bind(null, template?.id ?? null),
    undefined,
  );
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <Field label="Situação">
        <Select name="situation" defaultValue={template?.situation ?? "outra"}>
          {TEMPLATE_SITUATIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </Field>
      <Field label="Nome do modelo">
        <Input name="title" required defaultValue={template?.title ?? ""} maxLength={80}
          placeholder={template ? undefined : "Ex.: Cobrança gentil"} />
      </Field>
      <Field label="Texto da mensagem" className="sm:col-span-2">
        <Textarea name="body" required defaultValue={template?.body ?? ""} maxLength={1500}
          placeholder={template ? undefined : "Olá, {nome}! ..."} />
      </Field>
      {template && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={template.active} className="size-4 accent-accent" />
          Modelo ativo (aparece para a equipe)
        </label>
      )}
      <div className="flex items-center gap-3 sm:justify-end">
        <Button type="submit" variant={template ? "outline" : "primary"} disabled={pending}>
          {pending ? "Salvando..." : template ? "Salvar modelo" : "Criar modelo"}
        </Button>
      </div>
      {state?.error && <p role="alert" className="text-sm text-danger sm:col-span-2">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-accent-dark sm:col-span-2">{state.ok}</p>}
    </form>
  );
}

export function MonthlyGoalForm({ monthValue, goal }: { monthValue: string; goal: MonthlyGoal | null }) {
  const [state, action, pending] = useActionState(saveMonthlyGoal, undefined);
  return (
    <form action={action} className="mt-5 grid gap-3 border-t border-line pt-4 sm:grid-cols-4">
      <input type="hidden" name="month" value={monthValue} />
      <Field label="Meta de leads">
        <Input name="leads_goal" type="number" min={0} defaultValue={goal?.leads_goal ?? ""} placeholder="Ex.: 40" />
      </Field>
      <Field label="Meta de vendas">
        <Input name="sales_goal" type="number" min={0} defaultValue={goal?.sales_goal ?? ""} placeholder="Ex.: 8" />
      </Field>
      <Field label="Meta de valor (R$)">
        <Input name="sales_value_goal" inputMode="decimal"
          defaultValue={goal?.sales_value_goal != null ? String(goal.sales_value_goal).replace(".", ",") : ""}
          placeholder="Opcional" />
      </Field>
      <div className="flex items-end">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Salvando..." : "Salvar meta"}
        </Button>
      </div>
      {state?.error && <p role="alert" className="text-sm text-danger sm:col-span-4">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-accent-dark sm:col-span-4">{state.ok}</p>}
    </form>
  );
}
