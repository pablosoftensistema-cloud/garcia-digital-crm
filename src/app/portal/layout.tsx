import { redirect } from "next/navigation";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { signOut } from "@/lib/auth-actions";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  if (profile.role !== "client") redirect("/dashboard");
  return (
    <div className="min-h-screen">
      <header className="bg-black text-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/portal" aria-label="Início">
            <img src="/logo.png" alt="Garcia Digital" className="h-14 w-auto" />
          </Link>
          <nav className="flex items-center gap-5 text-sm text-white/80">
            <Link href="/portal" className="hover:text-white">Início</Link>
            <Link href="/portal/mensalidades" className="hover:text-white">Mensalidades</Link>
            <Link href="/portal/conta" className="hover:text-white">Conta</Link>
            <form action={signOut}><button className="hover:text-white">Sair</button></form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
}
