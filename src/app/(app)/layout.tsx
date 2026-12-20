import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { cargoLabel, initials } from "@/lib/profile-label";
import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { createClient } from "@/lib/supabase/server";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";
import { Notifications } from "@/modules/crm-forte/components";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  if (profile.role === "client") redirect("/portal");
  const role = profile.role as "admin" | "employee";

  // Pedidos de orçamento do formulário (Instagram etc.) que ainda não foram atendidos
  const supabase = await createClient();
  const [{ count }, { count: ticketCount }] = await Promise.all([
    supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("from_form", true)
      .eq("stage", "new"),
    supabase
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
  ]);
  const newLeads = count ?? 0;
  const newTickets = ticketCount ?? 0;
  return (
    <div className="min-h-dvh md:flex">
      <Sidebar
        name={profile.full_name}
        cargo={cargoLabel(profile)}
        initials={initials(profile.full_name)}
        role={role}
        allowedModules={profile.allowed_modules ?? null}
        newLeads={newLeads}
        newTickets={newTickets}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav
          name={profile.full_name}
          cargo={cargoLabel(profile)}
          initials={initials(profile.full_name)}
          role={role}
          allowedModules={profile.allowed_modules ?? null}
          newLeads={newLeads}
          newTickets={newTickets}
        />
        <main className="pb-nav min-w-0 flex-1 px-4 pt-5 md:px-8 md:py-8 print:p-0">{children}</main>
      </div>
      <Notifications userId={profile.id} />
      <FabrisiaChat />
    </div>
  );
}
