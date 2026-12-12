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
  const duplicates = new Set(duplicatePhones);

  const stageOf = (l: BoardLead) => localStage[l.id] ?? l.stage;

  function drop(stage: string) {
    const id = dragId;
    setDragId(null);
    setOverStage(null);
    if (!id) return;
    const lead = leads.find((l) => l.id === id);
    if (!lead || stageOf(lead) === stage) return;
    setLocalStage((m) => ({ ...m, [id]: stage }));
    startTransition(async () => {
      await moveLeadStage(id, stage);
      router.refresh();
    });
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {STAGES.map((stage) => {
        const items = leads.filter((l) => stageOf(l) === stage.value);
        const total = items.reduce((s, l) => s + Number(l.estimated_value ?? 0), 0);
        return (
          <section key={stage.value} className="w-72 shrink-0" aria-label={stage.label}>
            <div className="mb-2 flex items-baseline justify-between px-1">
              <h2 className="text-sm font-semibold">
                {stage.label} <span className="font-normal text-ink-mute">({items.length})</span>
              </h2>
              {total > 0 && <span className="text-xs text-ink-mute">{formatBRL(total)}</span>}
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
  );
}
