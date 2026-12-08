"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Wallet, UserRound, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { signOut } from "@/lib/auth-actions";

const TABS = [
  { href: "/portal", label: "Início", icon: Home, exact: true },
  { href: "/portal/mensalidades", label: "Mensalidades", icon: Wallet },
  { href: "/portal/conta", label: "Conta", icon: UserRound },
];

/** Barra de abas do portal do cliente no celular. */
export function PortalNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navegação do portal"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-black/95 backdrop-blur sm:hidden print:hidden"
    >
      <ul className="grid grid-cols-4">
        {TABS.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href || pathname.startsWith("/portal/tickets") || pathname === "/portal/new" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition active:scale-95",
                  active ? "text-white" : "text-white/55",
                )}
              >
                {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" />}
                <Icon size={21} strokeWidth={active ? 2.4 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
        <li>
          <form action={signOut}>
            <button className="flex h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-white/55 transition active:scale-95">
              <LogOut size={21} strokeWidth={1.8} />
              Sair
            </button>
          </form>
        </li>
      </ul>
    </nav>
  );
}
