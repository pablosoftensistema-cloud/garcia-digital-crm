"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Users, LogOut, Building2, UserCog, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { signOut } from "@/lib/auth-actions";
import { NAV_ITEMS as items, resolveNavItem } from "./nav-items";
import { canAccessModule } from "@/lib/modules";

export function Sidebar({
  name, cargo, initials, role, allowedModules = null, newLeads = 0, newTickets = 0,
}: { name: string; cargo: string; initials: string; role: "admin" | "employee"; allowedModules?: string[] | null; newLeads?: number; newTickets?: number }) {
  const can = (key: string) => canAccessModule({ role, allowed_modules: allowedModules }, key);
  const pathname = usePathname();
  const link = (href: string, label: string, Icon: typeof Users, badge = 0, activeHrefs: string[] = [href]) => {
    const active = activeHrefs.some((h) => pathname === h || pathname.startsWith(h + "/"));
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
      <form action="/busca" method="get" role="search" className="px-3 pt-1">
        <label className="relative block">
          <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/50" aria-hidden />
          <input
            name="q" placeholder="Buscar no CRM..." aria-label="Buscar em todo o CRM"
            className="h-9 w-full rounded-md border border-white/15 bg-white/10 pl-8 pr-3 text-sm text-white placeholder:text-white/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          />
        </label>
      </form>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pt-2">
        {items.map((i) => resolveNavItem(i, can, role === "admin")).filter((i): i is NonNullable<typeof i> => i !== null).map((i) => link(i.href, i.label, i.icon, i.activeHrefs.includes("/leads") ? newLeads : i.activeHrefs.includes("/tickets") ? newTickets : 0, i.activeHrefs))}
      </nav>
      <div className="space-y-0.5 border-t border-white/10 px-3 pt-3">
        {link("/profile", "Meu perfil", UserCog)}
        {can("company") && link("/settings/company", "Dados da empresa", Building2)}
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
