import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Badge } from "@/components/ui/card";
import { linkButtonClass } from "@/components/ui/button";
import { RatingCard } from "@/modules/clients/rating-card";
import { PortalAccessCard } from "@/modules/clients/portal-access-card";
import { BookingCard } from "@/modules/clients/booking-card";
import { getOrigin } from "@/lib/origin";
import { formatBRL, formatDate, formatDocument } from "@/lib/utils";
import type { Client, ClientRating } from "@/types/database";

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-ink-mute">{label}</dt>
      <dd className="text-sm">{value || "—"}</dd>
    </div>
  );
}

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile();
  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase.from("clients").select("*").eq("id", id).single();
  if (!data) notFound();
  const client = data as Client;

  // A avaliação só é consultada para administradores (o banco também bloqueia os demais).
  const isAdmin = profile.role === "admin";
  const origin = await getOrigin();
  const [{ data: contracts }, { data: tickets }, ratingRes, portalRes] = await Promise.all([
    supabase.from("contracts").select("id, title, status, monthly_value").eq("client_id", id).order("created_at", { ascending: false }).limit(5),
    supabase.from("tickets").select("id, protocol, title, status, created_at").eq("client_id", id).order("created_at", { ascending: false }).limit(5),
    isAdmin ? supabase.from("client_ratings").select("*").eq("client_id", id).maybeSingle() : Promise.resolve({ data: null }),
    isAdmin ? supabase.from("profiles").select("id, active").eq("client_id", id).eq("role", "client").maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const address = [client.street, client.number, client.complement, client.district, client.city, client.state]
    .filter(Boolean).join(", ");

  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{client.name}</h1>
          <p className="text-sm text-ink-soft">
            {client.type === "pj" ? "Pessoa jurídica" : "Pessoa física"} · cliente desde {formatDate(client.created_at)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/quotes/new?cliente=${id}`} className={linkButtonClass("outline")}>Novo orçamento</Link>
          <Link href={`/tickets/new?cliente=${id}`} className={linkButtonClass("outline")}>Novo chamado</Link>
          <Link href={`/documents?cliente=${id}`} className={linkButtonClass("outline")}>Documentos</Link>
          {isAdmin && <Link href={`/contracts/new?cliente=${id}`} className={linkButtonClass("outline")}>Novo contrato</Link>}
          <Link href={`/clients/${id}/edit`} className={linkButtonClass("outline")}><Pencil size={15} /> Editar</Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-6">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Row label="CPF ou CNPJ" value={formatDocument(client.document)} />
              <Row label="Situação" value={client.status === "active" ? "Ativo" : "Inativo"} />
              <Row label="E-mail" value={client.email} />
              <Row label="Telefone" value={client.phone} />
              <div className="sm:col-span-2"><Row label="Endereço" value={address ? `${address} · CEP ${client.zip ?? "—"}` : null} /></div>
              <div className="sm:col-span-2"><Row label="Observações" value={client.notes} /></div>
            </dl>
          </Card>

          <Card className="p-6">
            <h2 className="mb-3 font-semibold">Contratos</h2>
            {(contracts ?? []).length === 0 && <p className="text-sm text-ink-soft">Nenhum contrato vinculado.</p>}
            <ul className="divide-y divide-line">
              {(contracts ?? []).map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                  <span>{c.title}</span>
                  <span className="flex items-center gap-3">
                    <span className="text-ink-soft">{formatBRL(c.monthly_value)}/mês</span>
                    <Badge tone={c.status === "active" ? "accent" : "neutral"}>{c.status}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-6">
            <h2 className="mb-3 font-semibold">Chamados</h2>
            {(tickets ?? []).length === 0 && <p className="text-sm text-ink-soft">Nenhum chamado registrado.</p>}
            <ul className="divide-y divide-line">
              {(tickets ?? []).map((t) => (
                <li key={t.id} className="flex items-center justify-between py-2 text-sm">
                  <span>{t.protocol} · {t.title}</span>
                  <Badge>{t.status}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-6">
          <BookingCard clientId={id} origin={origin} slug={client.booking_slug} enabled={client.booking_enabled} services={client.booking_services}
            openHour={client.booking_open_hour ?? 8} closeHour={client.booking_close_hour ?? 18}
            lunchStart={client.booking_lunch_start ?? null} lunchEnd={client.booking_lunch_end ?? null}
            professionals={client.booking_professionals ?? null} clubPlans={client.booking_club_plans ?? null} />
        {isAdmin && (
          <>
            <RatingCard clientId={id} rating={(ratingRes.data as ClientRating | null) ?? null} />
            <PortalAccessCard
              clientId={id} clientName={client.name} clientPhone={client.phone} origin={origin}
              hasAccess={!!portalRes.data} active={!!portalRes.data?.active}
            />
          </>
        )}
        </div>
      </div>
    </div>
  );
}
