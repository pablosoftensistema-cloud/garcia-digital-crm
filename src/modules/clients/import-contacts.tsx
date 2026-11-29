"use client";

import { useActionState, useMemo, useState } from "react";
import { importContacts } from "./import-actions";
import { normPhone, parseVcf, type Contact } from "@/lib/contacts";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Card } from "@/components/ui/card";

export function ImportContacts({ knownPhones, knownEmails }: { knownPhones: string[]; knownEmails: string[] }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [query, setQuery] = useState("");
  const [err, setErr] = useState("");
  const [dest, setDest] = useState("clients");
  const [state, action, pending] = useActionState(importContacts, undefined);

  const phones = useMemo(() => new Set(knownPhones), [knownPhones]);
  const emails = useMemo(() => new Set(knownEmails), [knownEmails]);
  const isDup = (c: Contact) =>
    (!!normPhone(c.phone) && phones.has(normPhone(c.phone))) || (!!c.email && emails.has(c.email.toLowerCase()));

  async function onFile(file?: File) {
    setErr(""); setContacts([]); setPicked(new Set());
    if (!file) return;
    const list = parseVcf(await file.text());
    if (list.length === 0) { setErr("Não encontrei contatos nesse arquivo. Use um arquivo .vcf exportado do celular."); return; }
    setContacts(list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR")));
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qd = q.replace(/\D/g, "");
    return contacts
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => !q || c.name.toLowerCase().includes(q) || (qd && normPhone(c.phone).includes(qd)) || c.email.toLowerCase().includes(q));
  }, [contacts, query]);

  const selectable = visible.filter(({ c }) => !isDup(c));
  const allPicked = selectable.length > 0 && selectable.every(({ i }) => picked.has(i));
  const toggleAll = () =>
    setPicked((p) => {
      const n = new Set(p);
      selectable.forEach(({ i }) => (allPicked ? n.delete(i) : n.add(i)));
      return n;
    });
  const toggle = (i: number) => setPicked((p) => { const n = new Set(p); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const chosen = [...picked].map((i) => contacts[i]);

  return (
    <div className="space-y-4">
      <Card className="p-6">
        <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-ink-soft">
          <li><strong>Android:</strong> app Contatos &gt; Configurações &gt; Exportar &gt; arquivo .vcf.</li>
          <li><strong>iPhone:</strong> iCloud.com &gt; Contatos &gt; selecionar todos &gt; Exportar vCard.</li>
          <li>Envie o arquivo abaixo, escolha quem importar e confirme. Nada é salvo antes de você confirmar.</li>
        </ol>
        <input type="file" accept=".vcf,text/vcard,text/x-vcard" onChange={(e) => onFile(e.target.files?.[0])}
          className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-paper file:px-3 file:py-2 file:text-sm" />
        {err && <p role="alert" className="mt-3 text-sm text-danger">{err}</p>}
      </Card>

      {contacts.length > 0 && (
        <Card className="p-6">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome, telefone ou e-mail" className="max-w-xs" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={allPicked} onChange={toggleAll} className="size-4 accent-accent" />
              Selecionar {query ? "os filtrados" : "todos"}
            </label>
            <span className="ml-auto text-sm text-ink-soft">{contacts.length} no arquivo · {picked.size} selecionados</span>
          </div>

          <ul className="mb-4 max-h-[28rem] divide-y divide-line overflow-y-auto rounded-md border border-line">
            {visible.length === 0 && <li className="p-4 text-sm text-ink-soft">Nenhum contato com essa busca.</li>}
            {visible.map(({ c, i }) => {
              const dup = isDup(c);
              return (
                <li key={i} className={`flex items-center gap-3 px-3 py-2 text-sm ${dup ? "opacity-50" : ""}`}>
                  <input type="checkbox" disabled={dup} checked={picked.has(i)} onChange={() => toggle(i)}
                    aria-label={`Selecionar ${c.name}`} className="size-4 accent-accent" />
                  <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                  <span className="shrink-0 text-ink-soft">{c.phone || c.email}</span>
                  {dup && <span className="shrink-0 text-xs text-warn">já cadastrado</span>}
                </li>
              );
            })}
          </ul>

          <form action={action} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="contacts" value={JSON.stringify(chosen)} />
            <label className="flex flex-col gap-1 text-xs text-ink-soft">Importar como
              <Select name="destination" value={dest} onChange={(e) => setDest(e.target.value)}>
                <option value="clients">Clientes</option>
                <option value="leads">Leads (potenciais clientes)</option>
              </Select>
            </label>
            <Button type="submit" disabled={pending || chosen.length === 0}>
              {pending ? "Importando..." : `Importar ${chosen.length} contatos`}
            </Button>
          </form>
          {state?.error && <p role="alert" className="mt-3 text-sm text-danger">{state.error}</p>}
          {state?.ok && <p role="status" className="mt-3 text-sm text-accent-dark">{state.ok}</p>}
        </Card>
      )}
    </div>
  );
}
