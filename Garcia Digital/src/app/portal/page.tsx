import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/lib/auth-actions";
import { Card, Badge } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

export default async function PortalPage() {
  const profile = await requireProfile();
  if (profile.role !== "client") redirect("/dashboard");

  const supabase = await createClient();
  const { data: tickets } = await supabase
    .from("tickets")
    .select("id, protocol, title, status, created_at")
    .order("created_at", { ascending: false });

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Portal do cliente</h1>
          <p className="text-sm text-ink-soft">Olá, {profile.full_name}.</p>
        </div>
        <form action={signOut}><button className="text-sm text-ink-soft hover:text-ink">Sair</button></form>
      </div>
      <h2 className="mb-3 font-medium">Seus chamados</h2>
      <Card className="divide-y divide-line">
        {(tickets ?? []).length === 0 && <p className="p-4 text-sm text-ink-soft">Nenhum chamado aberto.</p>}
        {(tickets ?? []).map((t) => (
          <div key={t.id} className="flex items-center justify-between p-4">
            <div>
              <p className="text-sm font-medium">{t.title}</p>
              <p className="text-xs text-ink-mute">{t.protocol} · {formatDate(t.created_at)}</p>
            </div>
            <Badge tone="accent">{t.status}</Badge>
          </div>
        ))}
      </Card>
    </main>
  );
}
