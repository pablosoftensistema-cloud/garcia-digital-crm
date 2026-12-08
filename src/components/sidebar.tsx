"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Users, LogOut, Building2, UserCog } from "lucide-react";
import { cn } from "@/lib/utils";
import { signOut } from "@/lib/auth-actions";
import { NAV_ITEMS as items } from "./nav-items";

export function Sidebar({
  name, cargo, initials, role, newLeads = 0,
}: { name: string; cargo: string; initials: string; role: "admin" | "employee"; newLeads?: number }) {
  const pathname = usePathname();
  const link = (href: string, label: string, Icon: typeof Users, badge = 0) => {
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
        {badge > 0 && (
          <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-[#F5B301] px-1.5 text-[11px] font-bold text-black">
            {badge}
          </span>
        )}
      </Link>
    );
  };

  return (
    <aside className="hidden w-60 shrink-0 flex-col bg-[#0B0F14] text-white md:flex print:hidden">
      <Link href="/dashboard" className="block px-5 pb-3 pt-5" aria-label="Garcia Digital — início">
        <img src="/logo.png" alt="Garcia Digital" className="h-auto w-36" />
      </Link>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pt-2">
        {items.filter((i) => !i.adminOnly || role === "admin").map((i) => link(i.href, i.label, i.icon, i.href === "/leads" ? newLeads : 0))}
      </nav>
      <div className="space-y-0.5 border-t border-white/10 px-3 pt-3">
        {link("/profile", "Meu perfil", UserCog)}
        {role === "admin" && link("/settings/company", "Dados da empresa", Building2)}
      </div>
      <div className="flex items-center gap-3 p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold">{initials}</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="truncate text-xs text-white/60">{cargo}</p>
        </div>
        <form action={signOut} className="ml-auto">
          <button aria-label="Sair" title="Sair" className="text-white/60 hover:text-white"><LogOut size={16} /></button>
        </form>
      </div>
    </aside>
  );
}
