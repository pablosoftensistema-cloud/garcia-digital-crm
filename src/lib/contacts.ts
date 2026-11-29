// Funções puras (usadas no navegador e no servidor) para contatos, telefones e arquivos .vcf

export type Contact = { name: string; phone: string; email: string; org: string };

/** Telefone sem DDI, só dígitos — usado para detectar duplicados. */
export function normPhone(s: string | null | undefined) {
  let d = (s ?? "").replace(/\D/g, "");
  if (d.startsWith("55") && d.length >= 12) d = d.slice(2);
  return d.replace(/^0+/, "");
}

/** Número no formato do WhatsApp (DDI 55 + DDD + número), ou null se for curto demais. */
export function waNumber(s: string | null | undefined) {
  const d = (s ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length < 10) return null;
  if (d.startsWith("55") && d.length >= 12) return d;
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return d;
}

function decodeQP(value: string) {
  const bytes: number[] = [];
  const enc = new TextEncoder();
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(value.slice(i + 1, i + 3))) {
      bytes.push(parseInt(value.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(...enc.encode(value[i]));
    }
  }
  return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
}

/** Lê vCard 2.1/3.0/4.0 (Android, iPhone, Google Contatos). */
export function parseVcf(raw: string): Contact[] {
  const lines = raw.replace(/^\uFEFF/, "").split(/\r?\n/);
  const merged: string[] = [];
  for (const line of lines) {
    const prev = merged[merged.length - 1];
    if (prev !== undefined && /QUOTED-PRINTABLE/i.test(prev) && prev.endsWith("=")) {
      merged[merged.length - 1] = prev.slice(0, -1) + line;          // quebra suave do QP
    } else if (prev !== undefined && /^[ \t]/.test(line)) {
      merged[merged.length - 1] = prev + line.slice(1);              // linha dobrada
    } else {
      merged.push(line);
    }
  }

  const out: Contact[] = [];
  let cur: Partial<Contact> & { n?: string } | null = null;
  for (const line of merged) {
    const up = line.toUpperCase();
    if (up === "BEGIN:VCARD") { cur = {}; continue; }
    if (up === "END:VCARD") {
      if (cur) {
        const name = (cur.name || cur.n || cur.org || "").trim();
        const phone = (cur.phone || "").trim();
        const email = (cur.email || "").trim();
        if (name && (phone || email)) out.push({ name, phone, email, org: (cur.org || "").trim() });
      }
      cur = null; continue;
    }
    if (!cur) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const head = line.slice(0, idx);
    let value = line.slice(idx + 1);
    if (/QUOTED-PRINTABLE/i.test(head)) value = decodeQP(value);
    const prop = head.split(";")[0].toUpperCase().replace(/^ITEM\d+\./, "");
    if (prop === "FN" && !cur.name) cur.name = value;
    else if (prop === "N" && !cur.n) cur.n = value.split(";").filter(Boolean).reverse().join(" ");
    else if (prop === "TEL" && !cur.phone) cur.phone = value;
    else if (prop === "EMAIL" && !cur.email) cur.email = value;
    else if (prop === "ORG" && !cur.org) cur.org = value.split(";").join(" ");
  }
  return out;
}
