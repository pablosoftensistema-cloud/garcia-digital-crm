"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { STAGES } from "./constants";
import { moveLeadStage } from "./actions";
import { formatBRL } from "@/lib/utils";
import { waNumber } from "@/lib/contacts";
import { LOSS_REASONS, stageProbabilityLabel, weightedValue } from "@/lib/crm-forte";
import { TagChip } from "@/modules/crm-forte/components";
import type { LeadTag } from "@/types/database";

export type BoardLead = {
  id: string;
  name: string;
  company: string | null;
  proprietor_name: string | null;
  phone: string | null;
  source: string | null;
  stage: string;
  owner_id: string | null;
  estimated_value: number | null;
  notes: string | null;
  updated_at: string;
  loss_reason?: string | null;
  tags?: LeadTag[];
};

function ageDays(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}
function ageLabel(iso: string): string {
  const days = ageDays(iso);
  if (days <= 0) return "hoje";
  if (days === 1) return "há 1 dia";
  return `há ${days} dias`;
}

export function LeadsBoard({
  leads,
  owners,
  duplicatePhones,
}: {
  leads: BoardLead[];
  owners: Record<string, string>;
  duplicatePhones: string[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<string | null>(null);
  const [localStage, setLocalStage] = useState<Record<string, string>>({});
  const [pendingLost, setPendingLost] = useState<string | null>(null);
  const [lossReason, setLossReason] = useState<string>(LOSS_REASONS[1]);
  const [lossDetail, setLossDetail] = useState("");
  const duplicates = new Set(duplicatePhones);

  const stageOf = (l: BoardLead) => localStage[l.id] ?? l.stage;

  function move(id: string, stage: string, reason?: string, detail?: string) {
    setLocalStage((m) => ({ ...m, [id]: stage }));
    startTransition(async () => {
      await moveLeadStage(id, stage, reason, detail);
      router.refresh();
    });
  }

  function drop(stage: string) {
    const id = dragId;
    setDragId(null);
    setOverStage(null);
    if (!id) return;
    const lead = leads.find((l) => l.id === id);
    if (!lead || stageOf(lead) === stage) return;
    if (stage === "lost") {
      // Motivo de perda (46): pergunta antes de mover.
      setPendingLost(id);
      return;
    }
    move(id, stage);
  }

  function confirmLost() {
    if (!pendingLost) return;
    const id = pendingLost;
    setPendingLost(null);
    move(id, "lost", lossReason, lossDetail.trim() || undefined);
    setLossDetail("");
  }

  const pendingLead = pendingLost ? leads.find((l) => l.id === pendingLost) : null;

  return (
    <>
    {pendingLead && (
      <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Motivo da perda">
        <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
          <h2 className="text-lg font-semibold">Por que {pendingLead.company ?? pendingLead.name} foi perdido?</h2>
          <p className="mb-4 text-sm text-ink-soft">O motivo fica registrado no funil e ajuda a enxergar onde as vendas escapam.</p>
          <label className="mb-3 flex flex-col gap-1.5">
            <span className="text-sm font-medium">Motivo da perda</span>
            <select value={lossReason} onChange={(e) => setLossReason(e.target.value)}
              className="h-11 rounded-md border border-line bg-white px-3 text-sm">
              {LOSS_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <label className="mb-4 flex flex-col gap-1.5">
            <span className="text-sm font-medium">Detalhe (opcional)</span>
            <input value={lossDetail} onChange={(e) => setLossDetail(e.target.value)}
              placeholder="Ex.: achou caro, volta no próximo trimestre"
              className="h-11 rounded-md border border-line bg-white px-3 text-sm" />
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={confirmLost}
              className="inline-flex h-10 items-center rounded-md bg-danger px-4 text-sm font-medium text-white hover:opacity-90">
              Marcar como perdido
            </button>
            <button type="button" onClick={() => setPendingLost(null)}
              className="inline-flex h-10 items-center rounded-md border border-line px-4 text-sm font-medium hover:bg-paper">
              Cancelar
            </button>
          </div>
        </div>
      </div>
    )}
    <div className="flex gap-4 overflow-x-auto pb-4">
      {STAGES.map((stage) => {
        const items = leads.filter((l) => stageOf(l) === stage.value);
        const total = items.reduce((s, l) => s + Number(l.estimated_value ?? 0), 0);
        const weighted = items.reduce((s, l) => s + weightedValue(l.estimated_value, stage.value), 0);
        return (
          <section key={stage.value} className="w-72 shrink-0" aria-label={stage.label}>
            <div className="mb-2 flex items-baseline justify-between px-1">
              <h2 className="text-sm font-semibold">
                {stage.label} <span className="font-normal text-ink-mute">({items.length})</span>
              </h2>
              {total > 0 && (
                <span className="text-right text-xs text-ink-mute" title={`Valor esperado ponderado: ${stageProbabilityLabel(stage.value)} de chance nesta etapa`}>
                  {formatBRL(total)}
                  <span className="block text-accent-dark">esperado {formatBRL(weighted)}</span>
                </span>
              )}
            </div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setOverStage(stage.value);
              }}
              onDragLeave={() => setOverStage((s) => (s === stage.value ? null : s))}
              onDrop={(e) => {
                e.preventDefault();
                drop(stage.value);
              }}
              className={`min-h-24 space-y-2 rounded-lg p-2 transition-colors ${
                overStage === stage.value ? "bg-accent-tint outline outline-2 outline-accent" : "bg-line/40"
              }`}
            >
              {items.length === 0 && (
                <p className="px-2 py-3 text-xs text-ink-mute">Nenhum lead neste estágio. Arraste um cartão para cá.</p>
              )}
              {items.map((l) => {
                const wa = waNumber(l.phone);
                const hasPrompt = (l.notes ?? "").includes("PROMPT DO PROJETO ACEITO");
                const stale = ageDays(l.updated_at) >= 7 && !["won", "lost"].includes(stageOf(l));
                const firstName = (l.proprietor_name || l.name).split(" ")[0];
                const waText = stale
                  ? `Olá, ${firstName}! Aqui é da Garcia Digital. Passando para saber se ainda faz sentido conversarmos sobre o seu projeto. Quer que eu te mande uma proposta?`
                  : `Olá, ${firstName}! Aqui é da Garcia Digital. Vi seu interesse e queria conversar sobre o seu projeto.`;
                return (
                  <Card
                    key={l.id}
                    draggable
                    onDragStart={(e) => {
                      setDragId(l.id);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", l.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverStage(null);
                    }}
                    className={`mb-2 cursor-grab p-3 transition-colors hover:border-accent active:cursor-grabbing ${
                      dragId === l.id ? "opacity-50" : ""
                    }`}
                  >
                    <Link href={`/leads/${l.id}`} className="block" draggable={false}>
                      <p className="truncate text-sm font-medium">{l.company ?? l.name}</p>
                      {l.company && <p className="truncate text-xs text-ink-soft">{l.name}</p>}
                      <span className="mt-1 flex flex-wrap gap-1">
                        {hasPrompt && (
                          <span className="rounded-full bg-accent-tint px-2 py-0.5 text-[11px] font-semibold text-accent-dark">
                            Prompt do projeto aceito
                          </span>
                        )}
                        {stale && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            Parado há {ageDays(l.updated_at)} dias
                          </span>
                        )}
                        {(l.tags ?? []).map((tag) => <TagChip key={tag.id} tag={tag} />)}
                        {stageOf(l) === "lost" && l.loss_reason && (
                          <span className="rounded-full bg-danger-tint px-2 py-0.5 text-[11px] font-semibold text-danger">
                            Perda: {l.loss_reason}
                          </span>
                        )}
                        {l.phone && duplicates.has(l.phone.replace(/\D/g, "")) && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-800">
                            Telefone duplicado
                          </span>
                        )}
                      </span>
                      <div className="mt-2 flex items-center justify-between text-xs text-ink-mute">
                        <span>{l.owner_id ? owners[l.owner_id] ?? "—" : "Sem responsável"}</span>
                        {l.estimated_value != null && <span>{formatBRL(Number(l.estimated_value))}</span>}
                      </div>
                      <p className="mt-1 text-xs text-ink-mute">
                        {l.source ? `${l.source} · ` : ""}atualizado {ageLabel(l.updated_at)}
                      </p>
                    </Link>
                    {wa && (
                      <a
                        href={`https://wa.me/${wa}?text=${encodeURIComponent(waText)}`}
                        target="_blank"
                        rel="noreferrer"
                        draggable={false}
                        className="mt-2 inline-flex h-8 items-center gap-1 rounded-md border border-line bg-white px-3 text-xs font-medium hover:bg-paper"
                      >
                        <MessageCircle size={13} aria-hidden /> {stale ? "WhatsApp de retorno" : "WhatsApp"}
                      </a>
                    )}
                  </Card>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
    </>
  );
}
