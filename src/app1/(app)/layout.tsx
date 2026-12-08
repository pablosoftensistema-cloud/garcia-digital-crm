import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { cargoLabel, initials } from "@/lib/profile-label";
import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  if (profile.role === "client") redirect("/portal");
  const role = profile.role as "admin" | "employee";
  return (
    <div className="min-h-dvh md:flex">
      <Sidebar
        name={profile.full_name}
        cargo={cargoLabel(profile)}
        initials={initials(profile.full_name)}
        role={role}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav
          name={profile.full_name}
          cargo={cargoLabel(profile)}
          initials={initials(profile.full_name)}
          role={role}
        />
        <main className="pb-nav min-w-0 flex-1 px-4 pt-5 md:px-8 md:py-8 print:p-0">{children}</main>
      </div>
    </div>
  );
}
