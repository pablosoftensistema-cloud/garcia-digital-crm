import { redirect } from "next/navigation";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { signOut } from "@/lib/auth-actions";
import { PortalNav } from "@/components/portal-nav";
import { FabrisiaChat } from "@/components/fabrisia/fabrisia-chat";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  if (profile.role !== "client") redirect("/dashboard");
  return (
    <div className="min-h-dvh">
      <header className="pt-safe bg-black text-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/portal" aria-label="Início">
            <img src="/logo.png" alt="Garcia Digital" className="h-11 w-auto sm:h-14" />
          </Link>
          <nav className="hidden flex-wrap items-center gap-x-5 gap-y-1 text-sm text-white/80 sm:flex">
            <Link href="/portal" className="hover:text-white">Início</Link>
            <Link href="/portal/projeto" className="hover:text-white">Meu projeto</Link>
            <Link href="/portal/chat" className="hover:text-white">Chat</Link>
            <Link href="/portal/mensalidades" className="hover:text-white">Mensalidades</Link>
            <Link href="/portal/produtos" className="hover:text-white">Meus produtos</Link>
            <Link href="/portal/novidades" className="hover:text-white">Novidades</Link>
            <Link href="/portal/indicar" className="hover:text-white">Indicar e avaliar</Link>
            <Link href="/portal/conta" className="hover:text-white">Conta</Link>
            <form action={signOut}><button className="hover:text-white">Sair</button></form>
          </nav>
        </div>
      </header>
      <main className="pb-nav mx-auto max-w-3xl px-4 pt-6 sm:pb-8 sm:pt-8">{children}</main>
      <PortalNav />
      <FabrisiaChat />
    </div>
  );
}
