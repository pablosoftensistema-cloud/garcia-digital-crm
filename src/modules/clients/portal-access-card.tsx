"use client";

import { useActionState } from "react";
import { KeyRound, MessageCircle } from "lucide-react";
import { grantPortalAccess, revokePortalAccess } from "./portal-actions";
import { waNumber } from "@/lib/contacts";
import { formatDocument } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/card";
import { CopyButton } from "@/modules/marketing/copy-button";

export function PortalAccessCard({
  clientId, clientName, clientPhone, hasAccess, active, origin,
}: { clientId: string; clientName: string; clientPhone: string | null; hasAccess: boolean; active: boolean; origin: string }) {
  const [grant, grantAction, granting] = useActionState(grantPortalAccess.bind(null, clientId), undefined);
  const [revoke, revokeAction, revoking] = useActionState(revokePortalAccess.bind(null, clientId), undefined);

  const message = grant?.password
    ? `Olá, ${clientName.split(" ")[0]}! Seu acesso ao painel da Garcia Digital está pronto.\n\nEndereço: ${origin}/login\nUsuário (CPF/CNPJ): ${grant.login}\nSenha provisória: ${grant.password}\n\nPor segurança, troque a senha no primeiro acesso, em Conta.`
    : "";
  const wa = waNumber(clientPhone);

  return (
    <Card className="p-6">
      <div className="mb-1 flex items-center gap-2">
        <KeyRound size={15} className="text-accent" />
        <h2 className="font-semibold">Acesso ao painel do cliente</h2>
      </div>
      <p className="mb-4 text-sm text-ink-soft">O cliente entra com CPF ou CNPJ e consulta mensalidades, contratos, chamados e documentos.</p>

      <div className="mb-4">
        {!hasAccess ? <Badge>Sem acesso</Badge> : active ? <Badge tone="accent">Acesso ativo</Badge> : <Badge tone="danger">Acesso bloqueado</Badge>}
      </div>

      <form action={grantAction}>
        <Button type="submit" variant={hasAccess ? "outline" : "primary"} disabled={granting}>
          {granting ? "Gerando..." : hasAccess ? (active ? "Gerar nova senha" : "Reativar com nova senha") : "Criar acesso"}
        </Button>
      </form>

      {grant?.error && <p role="alert" className="mt-3 text-sm text-danger">{grant.error}</p>}
      {grant?.password && (
        <div className="mt-4 space-y-3 rounded-md border border-accent/40 bg-accent-tint p-4 text-sm">
          <p className="font-medium text-accent-dark">{grant.ok} Anote agora: a senha não aparece de novo.</p>
          <p>Usuário: <strong>{formatDocument(grant.login)}</strong><br />Senha provisória: <strong className="font-mono">{grant.password}</strong></p>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={message} label="Copiar mensagem" />
            {wa && (
              <Button type="button" onClick={() => window.open(`https://wa.me/${wa}?text=${encodeURIComponent(message)}`, "_blank", "noopener")}>
                <MessageCircle size={15} /> Enviar por WhatsApp
              </Button>
            )}
          </div>
        </div>
      )}

      {hasAccess && active && (
        <form action={revokeAction} className="mt-3"
          onSubmit={(e) => { if (!window.confirm("Bloquear o acesso deste cliente ao painel?")) e.preventDefault(); }}>
          <button disabled={revoking} className="text-xs text-danger hover:underline">Bloquear acesso</button>
        </form>
      )}
      {revoke?.error && <p role="alert" className="mt-2 text-sm text-danger">{revoke.error}</p>}
      {revoke?.ok && <p role="status" className="mt-2 text-sm text-accent-dark">{revoke.ok}</p>}
    </Card>
  );
}
