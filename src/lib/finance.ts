// Regras puras do Lote 4 (Financeiro, itens 56–65), servidor e navegador.
// Nada aqui inventa valor nem chave: sem chave Pix configurada pelo
// administrador, as funções retornam erro orientando configurar.

import { addMonths } from "@/lib/form";
import { formatBRL, formatDate } from "@/lib/utils";

export const cents = (n: number) => Math.round(n * 100) / 100;

// ───────── Datas ─────────
const dayMs = 86_400_000;
const parseDay = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
/** Dias de `from` até `to` (positivo se `to` está no futuro). */
export const diffDays = (from: string, to: string) =>
  Math.round((parseDay(to) - parseDay(from)) / dayMs);
export const addDays = (iso: string, days: number) =>
  new Date(parseDay(iso) + days * dayMs).toISOString().slice(0, 10);

// ───────── Pix copia e cola (BR Code) — item 56 ─────────
export type PixConfig = {
  key: string | null | undefined;
  receiverName: string | null | undefined;
  city: string | null | undefined;
};

const stripAccents = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Nome/cidade do recebedor no padrão BR Code: maiúsculas, sem acento, truncado. */
export const pixText = (s: string | null | undefined, max: number) =>
  stripAccents((s ?? "").trim())
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();

function validCpf(d: string) {
  if (/^(\d)\1{10}$/.test(d)) return false;
  const check = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return (rest === 10 ? 0 : rest) === Number(d[len]);
  };
  return check(9) && check(10);
}

function validCnpj(d: string) {
  if (/^(\d)\1{13}$/.test(d)) return false;
  const check = (len: number) => {
    let sum = 0;
    let weight = len - 7;
    for (let i = 0; i < len; i++) {
      sum += Number(d[i]) * weight--;
      if (weight < 2) weight = 9;
    }
    const rest = sum % 11;
    return (rest < 2 ? 0 : 11 - rest) === Number(d[len]);
  };
  return check(12) && check(13);
}

/**
 * Normaliza a chave Pix cadastrada: e-mail minúsculo, CPF/CNPJ só dígitos,
 * telefone no formato +55DDDNUMERO, chave aleatória (EVP) minúscula.
 * Retorna { key } ou { error } com orientação — nunca inventa chave.
 */
export function normalizePixKey(raw: string | null | undefined): { key: string } | { error: string } {
  const value = (raw ?? "").trim();
  if (!value) {
    return { error: "Chave Pix não configurada. Cadastre em Financeiro → Configuração do Pix (somente administrador)." };
  }
  if (value.includes("@")) {
    const email = value.toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ? { key: email }
      : { error: "A chave Pix de e-mail cadastrada parece inválida. Confira em Financeiro → Configuração do Pix." };
  }
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    return { key: value.toLowerCase() };
  }
  const digits = value.replace(/\D/g, "");
  if (value.startsWith("+")) {
    return digits.startsWith("55") && (digits.length === 12 || digits.length === 13)
      ? { key: `+${digits}` }
      : { error: "A chave Pix de telefone deve estar no formato +55DDDNUMERO. Confira em Financeiro → Configuração do Pix." };
  }
  if (digits.length === 14 && /^[\d.\-/ ]+$/.test(value)) {
    return validCnpj(digits)
      ? { key: digits }
      : { error: "A chave Pix de CNPJ cadastrada não passou na conferência dos dígitos. Confira em Financeiro → Configuração do Pix." };
  }
  if (digits.length === 11 && /^[\d.\- ]+$/.test(value)) {
    return validCpf(digits)
      ? { key: digits }
      : { error: "A chave Pix cadastrada (11 dígitos) não passou na conferência de CPF. Se for telefone, cadastre com +55 na frente (ex.: +5511999999999)." };
  }
  if (digits.length === 12 || digits.length === 13) {
    // Telefone com DDI mas sem o sinal de +
    return digits.startsWith("55")
      ? { key: `+${digits}` }
      : { error: "Não reconheci o formato da chave Pix cadastrada. Use CPF, CNPJ, e-mail, telefone com +55 ou chave aleatória." };
  }
  return { error: "Não reconheci o formato da chave Pix cadastrada. Use CPF, CNPJ, e-mail, telefone com +55 ou chave aleatória." };
}

/** CRC16-CCITT (polinômio 0x1021, inicial 0xFFFF), o do BR Code. */
export function crc16Ccitt(text: string): string {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

const tlv = (id: string, value: string) =>
  `${id}${String(value.length).padStart(2, "0")}${value}`;

/** Identificador da transação (txid): alfanumérico, até 25 caracteres. */
export const pixTxid = (paymentId: string) =>
  `GD${paymentId.replace(/[^A-Za-z0-9]/g, "")}`.slice(0, 25);

/**
 * Pix copia e cola (BR Code estático) gerado localmente, com valor.
 * Sem chave/nome/cidade configurados, retorna erro orientando configurar.
 */
export function pixPayload(
  config: PixConfig,
  amount: number,
  txid: string,
): { payload: string } | { error: string } {
  const normalized = normalizePixKey(config.key);
  if ("error" in normalized) return normalized;
  const name = pixText(config.receiverName, 25);
  if (!name) {
    return { error: "Nome do recebedor do Pix não configurado. Cadastre em Financeiro → Configuração do Pix (somente administrador)." };
  }
  const city = pixText(config.city, 15);
  if (!city) {
    return { error: "Cidade do recebedor do Pix não configurada. Cadastre em Financeiro → Configuração do Pix (somente administrador)." };
  }
  if (!(amount > 0)) return { error: "Valor da cobrança inválido para gerar o Pix." };

  const merchantAccount = tlv("00", "br.gov.bcb.pix") + tlv("01", normalized.key);
  const cleanTxid = txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const body =
    tlv("00", "01") +
    tlv("26", merchantAccount) +
    tlv("52", "0000") +
    tlv("53", "986") +
    tlv("54", cents(amount).toFixed(2)) +
    tlv("58", "BR") +
    tlv("59", name) +
    tlv("60", city) +
    tlv("62", tlv("05", cleanTxid)) +
    "6304";
  return { payload: body + crc16Ccitt(body) };
}

// ───────── Desconto por pagamento antecipado — item 63 ─────────
export type EarlyDiscountConfig = {
  percent: number; // 0 = desligado
  daysBefore: number; // pagar pelo menos X dias antes do vencimento
};

export type EarlyDiscount = {
  eligible: boolean;
  percent: number;
  discount: number;
  net: number;
  deadline: string; // último dia para aproveitar
};

export function earlyDiscount(
  amount: number,
  dueDate: string,
  payDate: string,
  config: EarlyDiscountConfig,
): EarlyDiscount {
  const percent = Math.min(Math.max(Number(config.percent) || 0, 0), 100);
  const daysBefore = Math.max(Math.trunc(Number(config.daysBefore) || 0), 0);
  const deadline = addDays(dueDate, -daysBefore);
  const eligible = percent > 0 && amount > 0 && diffDays(payDate, deadline) >= 0;
  const discount = eligible ? Math.min(cents((amount * percent) / 100), cents(amount)) : 0;
  return { eligible, percent, discount, net: cents(amount - discount), deadline };
}

// ───────── Parcelamento de orçamento — item 64 ─────────
export type Installment = { number: number; amount: number; dueDate: string | null };

/** Divide o total em parcelas iguais (centavos do resto nas primeiras), sem juros. */
export function installmentPlan(total: number, count: number, firstDue?: string): Installment[] {
  const n = Math.min(Math.max(Math.trunc(count) || 1, 1), 24);
  const totalCents = Math.round(Math.max(total, 0) * 100);
  const base = Math.floor(totalCents / n);
  const rest = totalCents - base * n;
  return Array.from({ length: n }, (_, i) => ({
    number: i + 1,
    amount: (base + (i < rest ? 1 : 0)) / 100,
    dueDate: firstDue ? addMonths(firstDue, i) : null,
  }));
}

export const INSTALLMENT_OPTIONS = [1, 2, 3, 4, 5, 6, 8, 10, 12] as const;

// ───────── Fluxo de caixa do mês — item 61 ─────────
export type CashPayment = {
  amount: number;
  discount_amount?: number | null;
  due_date: string;
  paid_at: string | null;
  status: string;
};

export type CashExpense = {
  amount: number;
  due_date: string;
  paid_at: string | null;
  status: string;
};

export type CashWeek = {
  label: string; previsto: number; recebido: number;
  despesasPrevistas: number; despesasPagas: number; saldoAcumulado: number;
};

export function cashFlow(rows: CashPayment[], ym: string, expenses: CashExpense[] = []) {
  const inMonth = (d: string | null) => !!d && d.slice(0, 7) === ym;
  const valid = rows.filter((r) => r.status !== "cancelled");
  const previsto = cents(
    valid.filter((r) => inMonth(r.due_date)).reduce((s, r) => s + Number(r.amount), 0),
  );
  const recebido = cents(
    valid
      .filter((r) => r.status === "paid" && inMonth(r.paid_at))
      .reduce((s, r) => s + Number(r.amount) - Number(r.discount_amount ?? 0), 0),
  );
  const aReceber = cents(
    valid
      .filter((r) => r.status !== "paid" && inMonth(r.due_date))
      .reduce((s, r) => s + Number(r.amount), 0),
  );
  const descontos = cents(
    valid
      .filter((r) => r.status === "paid" && inMonth(r.paid_at))
      .reduce((s, r) => s + Number(r.discount_amount ?? 0), 0),
  );

  const buckets = [
    { label: "Dias 1–7", from: 1, to: 7 },
    { label: "Dias 8–14", from: 8, to: 14 },
    { label: "Dias 15–21", from: 15, to: 21 },
    { label: "Dia 22 até o fim", from: 22, to: 31 },
  ];
  const validExpenses = expenses.filter((e) => e.status !== "cancelled");
  const despesasPrevistas = cents(
    validExpenses.filter((e) => inMonth(e.due_date)).reduce((s, e) => s + Number(e.amount), 0),
  );
  const despesasPagas = cents(
    validExpenses
      .filter((e) => e.status === "paid" && inMonth(e.paid_at))
      .reduce((s, e) => s + Number(e.amount), 0),
  );
  const despesasAPagar = cents(
    validExpenses
      .filter((e) => e.status !== "paid" && inMonth(e.due_date))
      .reduce((s, e) => s + Number(e.amount), 0),
  );

  let acumulado = 0;
  const weeks: CashWeek[] = buckets.map((b) => {
    const day = (d: string) => Number(d.slice(8, 10));
    const p = cents(
      valid
        .filter((r) => inMonth(r.due_date) && day(r.due_date) >= b.from && day(r.due_date) <= b.to)
        .reduce((s, r) => s + Number(r.amount), 0),
    );
    const rec = cents(
      valid
        .filter(
          (r) =>
            r.status === "paid" &&
            inMonth(r.paid_at) &&
            day(r.paid_at!) >= b.from &&
            day(r.paid_at!) <= b.to,
        )
        .reduce((s, r) => s + Number(r.amount) - Number(r.discount_amount ?? 0), 0),
    );
    const despPrev = cents(
      validExpenses
        .filter((e) => inMonth(e.due_date) && day(e.due_date) >= b.from && day(e.due_date) <= b.to)
        .reduce((s, e) => s + Number(e.amount), 0),
    );
    const despPagas = cents(
      validExpenses
        .filter(
          (e) =>
            e.status === "paid" &&
            inMonth(e.paid_at) &&
            day(e.paid_at!) >= b.from &&
            day(e.paid_at!) <= b.to,
        )
        .reduce((s, e) => s + Number(e.amount), 0),
    );
    // Saldo de caixa do período: o que entrou menos as despesas efetivamente pagas.
    acumulado = cents(acumulado + rec - despPagas);
    return {
      label: b.label, previsto: p, recebido: rec,
      despesasPrevistas: despPrev, despesasPagas: despPagas, saldoAcumulado: acumulado,
    };
  });

  return {
    previsto,
    recebido,
    aReceber,
    descontos,
    despesasPrevistas,
    despesasPagas,
    despesasAPagar,
    /** Saldo do mês: recebido menos despesas pagas (caixa realizado). */
    saldoMes: cents(recebido - despesasPagas),
    /** Previsto líquido: previsto a receber menos despesas previstas do mês. */
    previstoLiquido: cents(previsto - despesasPrevistas),
    /** Quanto do previsto do mês já entrou (pode passar de 100% se pagaram adiantado/atrasado). */
    percentRecebido: previsto > 0 ? Math.round((recebido / previsto) * 100) : null,
    weeks,
  };
}

// ───────── Inadimplência: ranking — item 62 ─────────
export type OverdueRow = {
  client_id: string;
  clientName: string;
  amount: number;
  due_date: string;
};

export function delinquencyRanking(rows: OverdueRow[], today: string) {
  const byClient = new Map<
    string,
    { clientId: string; clientName: string; total: number; count: number; oldestDue: string; maxDaysLate: number }
  >();
  for (const r of rows) {
    const cur = byClient.get(r.client_id) ?? {
      clientId: r.client_id,
      clientName: r.clientName,
      total: 0,
      count: 0,
      oldestDue: r.due_date,
      maxDaysLate: 0,
    };
    cur.total = cents(cur.total + Number(r.amount));
    cur.count += 1;
    if (r.due_date < cur.oldestDue) cur.oldestDue = r.due_date;
    cur.maxDaysLate = Math.max(cur.maxDaysLate, diffDays(r.due_date, today));
    byClient.set(r.client_id, cur);
  }
  const ranking = [...byClient.values()].sort(
    (a, b) => b.total - a.total || b.maxDaysLate - a.maxDaysLate,
  );
  return {
    ranking,
    total: cents(ranking.reduce((s, r) => s + r.total, 0)),
    clients: ranking.length,
    charges: rows.length,
  };
}

// ───────── Receita recorrente por cliente — item 65 ─────────
export type RecurringContract = {
  client_id: string;
  clientName: string;
  monthly_value: number;
};

export function recurringByClient(contracts: RecurringContract[]) {
  const byClient = new Map<string, { clientId: string; clientName: string; monthly: number; contracts: number }>();
  for (const c of contracts) {
    const cur = byClient.get(c.client_id) ?? {
      clientId: c.client_id,
      clientName: c.clientName,
      monthly: 0,
      contracts: 0,
    };
    cur.monthly = cents(cur.monthly + Number(c.monthly_value));
    cur.contracts += 1;
    byClient.set(c.client_id, cur);
  }
  const rows = [...byClient.values()]
    .filter((r) => r.monthly > 0)
    .sort((a, b) => b.monthly - a.monthly);
  const total = cents(rows.reduce((s, r) => s + r.monthly, 0));
  return {
    rows: rows.map((r) => ({
      ...r,
      sharePercent: total > 0 ? Math.round((r.monthly / total) * 100) : 0,
      yearly: cents(r.monthly * 12),
    })),
    total,
    yearly: cents(total * 12),
    clients: rows.length,
  };
}

// ───────── Régua de cobrança + lembrete WhatsApp — itens 58 e 59 ─────────
export type ReminderStage = {
  key: string;
  label: string;
  tone: "neutral" | "accent" | "warn" | "danger";
};

/** Etapa atual da régua conforme a distância do vencimento. */
export function reminderStage(dueDate: string, today: string): ReminderStage {
  const diff = diffDays(today, dueDate); // positivo = ainda vai vencer
  if (diff >= 4) return { key: "programado", label: `Vence em ${diff} dias`, tone: "neutral" };
  if (diff >= 1) return { key: "antes", label: diff === 1 ? "Vence amanhã" : `Vence em ${diff} dias`, tone: "accent" };
  if (diff === 0) return { key: "vencimento", label: "Vence hoje", tone: "warn" };
  const late = -diff;
  if (late <= 2) return { key: "vencimento", label: late === 1 ? "1 dia de atraso" : `${late} dias de atraso`, tone: "warn" };
  if (late <= 6) return { key: "atraso_3", label: `${late} dias de atraso`, tone: "warn" };
  if (late <= 14) return { key: "atraso_7", label: `${late} dias de atraso`, tone: "danger" };
  if (late <= 29) return { key: "atraso_15", label: `${late} dias de atraso`, tone: "danger" };
  return { key: "atraso_30", label: `${late} dias de atraso`, tone: "danger" };
}

export const REMINDER_STEPS = [
  "3 dias antes do vencimento",
  "No dia do vencimento",
  "3 dias de atraso",
  "7 dias de atraso",
  "15 dias de atraso",
  "30 dias de atraso",
] as const;

export type ChargeMessageInput = {
  clientName: string;
  description: string | null;
  amount: number;
  dueDate: string;
  today: string;
  pixCode?: string | null;
  early?: EarlyDiscount | null;
};

/** Mensagem pronta de cobrança para WhatsApp (o administrador revisa e envia). */
export function chargeMessage(input: ChargeMessageInput): string {
  const first = input.clientName.trim().split(" ")[0] || input.clientName;
  const stage = reminderStage(input.dueDate, input.today);
  const what = input.description?.trim() || "sua mensalidade/serviço";
  const value = formatBRL(input.amount);
  const due = formatDate(input.dueDate);

  let opening: string;
  switch (stage.key) {
    case "antes":
    case "programado":
      opening = `Olá, ${first}! Tudo bem? Passando para lembrar que ${what} vence em ${due}, no valor de ${value}.`;
      break;
    case "vencimento":
      opening =
        input.today === input.dueDate
          ? `Olá, ${first}! Tudo bem? Hoje (${due}) vence ${what}, no valor de ${value}.`
          : `Olá, ${first}! Tudo bem? ${what} venceu em ${due}, no valor de ${value}. Consegue regularizar hoje?`;
      break;
    case "atraso_3":
      opening = `Olá, ${first}! Tudo bem? Notei que ${what}, de ${value}, venceu em ${due} e ainda está em aberto. Consegue pagar hoje? Se já pagou, me manda o comprovante, por favor.`;
      break;
    case "atraso_7":
      opening = `Olá, ${first}! ${what}, de ${value}, venceu em ${due} e segue em aberto. Para não interromper o serviço, preciso da regularização o quanto antes. Se estiver com alguma dificuldade, me chama para combinarmos.`;
      break;
    default:
      opening = `Olá, ${first}! ${what}, de ${value}, venceu em ${due} e continua em aberto. Precisamos regularizar para manter o serviço ativo. Me chama por aqui para resolvermos hoje, por favor.`;
  }

  const parts = [opening];
  if (input.early?.eligible && input.early.discount > 0) {
    parts.push(
      `Pagando até ${formatDate(input.early.deadline)}, você tem ${input.early.percent}% de desconto e sai por ${formatBRL(input.early.net)}.`,
    );
  }
  if (input.pixCode) {
    parts.push(`Pix copia e cola:\n${input.pixCode}`);
  }
  parts.push("Qualquer dúvida, é só chamar. Obrigado!");
  return parts.join("\n\n");
}

// ───────── Recibo — item 60 ─────────
export type ReceiptInput = {
  number: string;
  companyName: string;
  clientName: string;
  description: string | null;
  amount: number;
  discount: number;
  paidAt: string;
  dueDate: string;
};

export const receiptNumberFor = (paymentId: string, paidAt: string) =>
  `REC-${paidAt.slice(0, 4)}-${paymentId.replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toUpperCase()}`;

export function receiptText(r: ReceiptInput): string {
  const net = cents(r.amount - r.discount);
  const lines = [
    `RECIBO ${r.number}`,
    `${r.companyName}`,
    ``,
    `Recebemos de ${r.clientName} o valor de ${formatBRL(net)}` +
      (r.description ? ` referente a ${r.description}` : "") +
      `, com vencimento em ${formatDate(r.dueDate)}, pago em ${formatDate(r.paidAt)}.`,
  ];
  if (r.discount > 0) {
    lines.push(
      `Valor original: ${formatBRL(r.amount)} · desconto por pagamento antecipado: ${formatBRL(r.discount)} · valor recebido: ${formatBRL(net)}.`,
    );
  }
  lines.push(``, `Obrigado pela parceria!`);
  return lines.join("\n");
}

// ───────── Contas a pagar / despesas — resumo ─────────
export type ExpenseRow = CashExpense & { category?: string | null };

export function expenseSummary(rows: ExpenseRow[], ym: string, today: string) {
  const inMonth = (d: string | null) => !!d && d.slice(0, 7) === ym;
  const valid = rows.filter((e) => e.status !== "cancelled");
  const open = valid.filter((e) => e.status !== "paid");
  const sum = (list: ExpenseRow[]) => cents(list.reduce((s, e) => s + Number(e.amount), 0));
  const overdue = open.filter((e) => e.due_date < today);
  const dueToday = open.filter((e) => e.due_date === today);
  const dueNext7 = open.filter((e) => {
    const d = diffDays(today, e.due_date);
    return d > 0 && d <= 7;
  });
  const byCategory = new Map<string, number>();
  for (const e of valid.filter((x) => inMonth(x.due_date))) {
    const key = e.category ?? "outros";
    byCategory.set(key, cents((byCategory.get(key) ?? 0) + Number(e.amount)));
  }
  return {
    /** Despesas com vencimento no mês (previstas, pagas ou não). */
    previstasMes: sum(valid.filter((e) => inMonth(e.due_date))),
    /** Ainda a pagar com vencimento no mês. */
    aPagarMes: sum(open.filter((e) => inMonth(e.due_date))),
    /** Pagas no mês, pela data do pagamento. */
    pagasMes: sum(valid.filter((e) => e.status === "paid" && inMonth(e.paid_at))),
    vencidas: sum(overdue),
    vencidasCount: overdue.length,
    venceHoje: sum(dueToday),
    venceHojeCount: dueToday.length,
    proximos7: sum(dueNext7),
    proximos7Count: dueNext7.length,
    byCategory: [...byCategory.entries()]
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total),
  };
}
