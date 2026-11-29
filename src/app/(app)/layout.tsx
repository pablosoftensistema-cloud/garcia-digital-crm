import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { cargoLabel, initials } from "@/lib/profile-label";
import { Sidebar } from "@/components/sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  if (profile.role === "client") redirect("/portal");
  return (
    <div className="flex min-h-screen">
      <Sidebar
        name={profile.full_name}
        cargo={cargoLabel(profile)}
        initials={initials(profile.full_name)}
        role={profile.role as "admin" | "employee"}
      />
      <main className="min-w-0 flex-1 px-8 py-8 print:p-0">{children}</main>
    </div>
  );
}
