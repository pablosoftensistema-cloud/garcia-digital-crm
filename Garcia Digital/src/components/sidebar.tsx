"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Users, Target, FileSignature, LifeBuoy, FolderOpen, Wallet, CalendarDays, LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { signOut } from "@/lib/auth-actions";

const items = [
  { href: "/dashboard", label: "Painel", icon: LayoutDashboard },
  { href: "/clients", label: "Clientes", icon: Users },
  { href: "/leads", label: "Leads", icon: Target },
  { href: "/contracts", label: "Contratos", icon: FileSignature },
  { href: "/tickets", label: "Chamados", icon: LifeBuoy },
  { href: "/documents", label: "Documentos", icon: FolderOpen },
  { href: "/finance", label: "Financeiro", icon: Wallet, adminOnly: true },
  { href: "/agenda", label: "Agenda e relatórios", icon: CalendarDays },
];

export function Sidebar({ name, role }: { name: string; role: "admin" | "employee" }) {
  const pathname = usePathname();
  return (
    <aside className="flex w-60 shrink-0 flex-col bg-ink text-white">
      <div className="px-5 py-5">
        <p className="text-base font-semibold">Garcia Digital</p>
        <p className="text-xs text-white/60">Gestão e relacionamento</p>
      </div>
      <nav className="flex-1 space-y-0.5 px-3">
        {items.filter((i) => !i.adminOnly || role === "admin").map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                active ? "bg-white/12 font-medium text-white" : "text-white/70 hover:bg-white/8 hover:text-white",
              )}
            >
              <Icon size={17} /> {label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-4">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="mb-3 text-xs text-white/60">{role === "admin" ? "Administrador" : "Funcionário"}</p>
        <form action={signOut}>
          <button className="flex items-center gap-2 text-xs text-white/70 hover:text-white">
            <LogOut size={14} /> Sair
          </button>
        </form>
      </div>
    </aside>
  );
}
