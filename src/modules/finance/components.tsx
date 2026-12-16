"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { MessageCircle, QrCode } from "lucide-react";
import { saveFinanceSettings } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Card } from "@/components/ui/card";
import { CopyTextButton } from "@/components/copy-text-button";
import { qrMatrix, qrSvgPath } from "@/lib/qr";
import { INSTALLMENT_OPTIONS, installmentPlan } from "@/lib/finance";
import { formatBRL, formatDate } from "@/lib/utils";

/** QR Pix desenhado localmente a partir do copia e cola (item 57). */
export function QrPix({ payload, size = 168 }: { payload: string; size?: number }) {
  const matrix = useMemo(() => qrMatrix(payload), [payload]);
  if (!matrix) {
    return (
      <p className="max-w-56 text-xs text-ink-soft">
        O código copia e cola ficou longo demais para o QR gerado aqui dentro.
        Use o Pix copia e cola ao lado — ele funciona do mesmo jeito.
      </p>
    );
  }
  const n = matrix.length;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`-4 -4 ${n + 8} ${n + 8}`}
      role="img"
      aria-label="QR Code Pix para pagamento"
      className="shrink-0 rounded-md border border-line bg-white"
    >
      <rect x={-4} y={-4} width={n + 8} height={n + 8} fill="#ffffff" />
      <path d={qrSvgPath(matrix)} fill="#111111" />
    </svg>
  );
}

/** Pix copia e cola (56) + QR (57), ou orientação para configurar a chave. */
export function PixBox({
  result,
  amount,
}: {
  result: { payload: string } | { error: string };
  amount: number;
}) {
  if ("error" in result) {
    return (
      <div className="rounded-md bg-warn-tint p-3 text-sm text-warn">
        <p>{result.error}</p>
        <Link href="#configuracao-pix" className="font-medium underline">
          Ir para a configuração do Pix
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-start gap-4">
      <QrPix payload={result.payload} />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <QrCode size={15} aria-hidden /> Pix de {formatBRL(amount)}
        </p>
        <p className="text-xs text-ink-soft">
          O cliente pode ler o QR ou colar o código no aplicativo do banco.
          O valor já vai preenchido.
        </p>
        <p className="break-all rounded-md bg-paper p-2 font-mono text-[11px] leading-relaxed text-ink-soft">
          {result.payload}
        </p>
        <CopyTextButton text={result.payload} label="Copiar Pix copia e cola" />
      </div>
    </div>
  );
}

/** Link pronto de WhatsApp com a mensagem já montada (itens 58 e 59). */
export function WhatsAppChargeLink({
  phone,
  message,
  label = "Enviar no WhatsApp",
}: {
  phone: string | null;
  message: string;
  label?: string;
}) {
  if (!phone) {
    return <span className="text-xs text-ink-mute">Cliente sem WhatsApp cadastrado</span>;
  }
  return (
    <a
      href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener"
      className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-sm font-medium hover:bg-paper"
    >
      <MessageCircle size={15} aria-hidden /> {label}
    </a>
  );
}

/** Pix/QR e lembrete só são montados quando o administrador abre (lista leve). */
export function ChargeToolsToggle({
  pix, amount, phone, message, note,
}: {
  pix: { payload: string } | { error: string };
  amount: number;
  phone: string | null;
  message: string;
  note?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="text-sm font-medium text-accent-dark hover:underline"
      >
        {open ? "Fechar" : "Pix copia e cola, QR e lembrete de WhatsApp"}
        {note ? ` (${note})` : ""}
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <PixBox result={pix} amount={amount} />
          <WhatsAppChargeLink phone={phone} message={message} label="Enviar cobrança no WhatsApp" />
        </div>
      )}
    </div>
  );
}

export type FinanceSettings = {
  pix_key: string | null;
  pix_receiver_name: string | null;
  pix_city: string | null;
  early_discount_percent: number;
  early_discount_days: number;
};

/** Configuração do Pix e do desconto antecipado — só administrador (56, 63). */
export function FinanceSettingsForm({ settings }: { settings: FinanceSettings }) {
  const [state, action, pending] = useActionState(saveFinanceSettings, undefined);
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label="Chave Pix"
          hint="CPF, CNPJ, e-mail, telefone com +55 (ex.: +5511999999999) ou chave aleatória. Sem chave, o Pix copia e cola e o QR não são gerados."
        >
          <Input name="pix_key" defaultValue={settings.pix_key ?? ""} placeholder="Cadastre a chave Pix da Garcia Digital" />
        </Field>
        <Field label="Nome do recebedor" hint="Nome que aparece no banco do cliente (até 25 letras no Pix).">
          <Input name="pix_receiver_name" defaultValue={settings.pix_receiver_name ?? ""} placeholder="Ex.: Garcia Digital" />
        </Field>
        <Field label="Cidade do recebedor" hint="Cidade exigida pelo padrão Pix (até 15 letras).">
          <Input name="pix_city" defaultValue={settings.pix_city ?? ""} placeholder="Ex.: São Paulo" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Desconto antecipado (%)" hint="0 desliga.">
            <Input
              name="early_discount_percent"
              inputMode="decimal"
              defaultValue={settings.early_discount_percent ? String(settings.early_discount_percent).replace(".", ",") : "0"}
            />
          </Field>
          <Field label="Pagando X dias antes" hint="Dias antes do vencimento.">
            <Input name="early_discount_days" type="number" min={0} max={90} defaultValue={settings.early_discount_days} />
          </Field>
        </div>
      </div>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-accent-dark">{state.ok}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando..." : "Salvar configuração do Pix"}
      </Button>
    </form>
  );
}

/** Simulador de parcelamento do orçamento (item 64) — cálculo sem juros. */
export function InstallmentSimulator({ total, monthly = 0 }: { total: number; monthly?: number }) {
  const [count, setCount] = useState(3);
  const plan = useMemo(() => installmentPlan(total, count), [total, count]);
  if (!(total > 0)) return null;
  return (
    <div className="space-y-2 rounded-md bg-paper p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-ink-soft">
          Parcelamento do total avulso
          <Select
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="w-24"
            aria-label="Número de parcelas"
          >
            {INSTALLMENT_OPTIONS.map((n) => (
              <option key={n} value={n}>{n}x</option>
            ))}
          </Select>
        </label>
        <span className="font-semibold">
          {count}x de {formatBRL(plan[0]?.amount ?? 0)}
          {plan.some((p) => p.amount !== plan[0].amount) && (
            <span className="font-normal text-ink-soft">
              {" "}(última de {formatBRL(plan[plan.length - 1].amount)})
            </span>
          )}
        </span>
      </div>
      <p className="text-xs text-ink-soft">
        Cálculo simples, sem juros: {formatBRL(total)} dividido em {count}{" "}
        {count === 1 ? "parcela" : "parcelas"} mensais.
        {monthly > 0 && <> A mensalidade de {formatBRL(monthly)}/mês é cobrada à parte.</>}
      </p>
    </div>
  );
}

/** Tabela de opções de parcelamento para a tela do orçamento (item 64). */
export function InstallmentTable({ total, firstDue }: { total: number; firstDue?: string }) {
  if (!(total > 0)) return null;
  return (
    <Card className="p-6">
      <h2 className="mb-1 font-semibold">Parcelamento do total avulso</h2>
      <p className="mb-3 text-sm text-ink-soft">
        Cálculo simples, sem juros, sobre {formatBRL(total)}
        {firstDue ? <> com a primeira parcela em {formatDate(firstDue)}</> : null}.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-ink-mute">
            <tr>
              <th className="pb-2 font-medium">Parcelas</th>
              <th className="pb-2 text-right font-medium">Valor da parcela</th>
              <th className="pb-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {INSTALLMENT_OPTIONS.map((n) => {
              const plan = installmentPlan(total, n, firstDue);
              const first = plan[0].amount;
              const last = plan[plan.length - 1].amount;
              return (
                <tr key={n}>
                  <td className="py-2">{n}x</td>
                  <td className="py-2 text-right">
                    {formatBRL(first)}
                    {last !== first && <span className="text-ink-soft"> (última {formatBRL(last)})</span>}
                  </td>
                  <td className="py-2 text-right">{formatBRL(total)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
