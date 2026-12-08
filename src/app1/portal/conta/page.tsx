import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/card";
import { PasswordForm } from "@/modules/profile/profile-forms";
import { formatDocument } from "@/lib/utils";

export default async function PortalAccountPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data: client } = profile.client_id
    ? await supabase.from("clients").select("name, document, email, phone").eq("id", profile.client_id).single()
    : { data: null };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Minha conta</h1>
      <Card className="p-6">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-ink-mute">Nome</dt><dd>{client?.name ?? profile.full_name}</dd></div>
          <div><dt className="text-xs text-ink-mute">CPF/CNPJ (seu usuário)</dt><dd>{formatDocument(client?.document)}</dd></div>
          <div><dt className="text-xs text-ink-mute">E-mail</dt><dd>{client?.email || "—"}</dd></div>
          <div><dt className="text-xs text-ink-mute">Telefone</dt><dd>{client?.phone || "—"}</dd></div>
        </dl>
        <p className="mt-4 text-xs text-ink-mute">Para alterar seus dados cadastrais, fale com a Garcia Digital.</p>
      </Card>
      <PasswordForm />
    </div>
  );
}
