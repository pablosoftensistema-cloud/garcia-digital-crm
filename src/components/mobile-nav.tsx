"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, LogOut, UserCog, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { signOut } from "@/lib/auth-actions";
import { NAV_ITEMS, resolveNavItem } from "./nav-items";
import { canAccessModule } from "@/lib/modules";
import { InstallPrompt } from "./pwa/install-prompt";

type Props = { name: string; cargo: string; initials: string; role: "admin" | "employee"; allowedModules?: string[] | null; newLeads?: number; newTickets?: number };

// Abas fixas da barra de baixo (as demais ficam no menu "Mais")
const TABS = ["/dashboard", "/clients", "/leads", "/agenda"];
const TAB_LABEL: Record<string, string> = { "/agenda": "Agenda" };
const EXTRA_TITLES: Record<string, string> = { "/profile": "Meu perfil", "/settings/company": "Dados da empresa", "/usuarios": "Usuários" };

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");
const isItemActive = (pathname: string, item: { href: string; activeHrefs?: string[] }) =>
  (item.activeHrefs ?? [item.href]).some((h) => isActive(pathname, h));

/** Celular: cabeçalho no topo + barra de abas embaixo + folha "Mais". Escondido no computador. */
export function MobileNav({ name, cargo, initials, role, allowedModules = null, newLeads = 0, newTickets = 0 }: Props) {
  const can = (key: string) => canAccessModule({ role, allowed_modules: allowedModules }, key);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const items = NAV_ITEMS.map((i) => resolveNavItem(i, can, role === "admin")).filter((i): i is NonNullable<typeof i> => i !== null);
  const tabs = TABS.map((href) => items.find((i) => i.activeHrefs.includes(href))).filter((i): i is NonNullable<typeof i> => i !== undefined);
  const rest = items.filter((i) => !TABS.some((href) => i.activeHrefs.includes(href)));

  const current = items.find((i) => isItemActive(pathname, i));
  const title =
    current?.label ??
    Object.entries(EXTRA_TITLES).find(([href]) => isActive(pathname, href))?.[1] ??
    "Garcia Digital";

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <header className="pt-safe sticky top-0 z-30 bg-black text-white md:hidden print:hidden">
        <div className="flex h-14 items-center gap-3 px-4">
          <Link href="/dashboard" aria-label="Garcia Digital — início" className="shrink-0">
            <img src="/icons/icon-192.png" alt="" className="size-8 rounded-lg" />
          </Link>
          <p className="min-w-0 flex-1 truncate text-base font-semibold">{title}</p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Abrir menu"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold active:opacity-80"
          >
            {initials}
          </button>
        </div>
      </header>

      <nav
        aria-label="Navegação principal"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-black/95 backdrop-blur md:hidden print:hidden"
      >
        <ul className="grid grid-cols-5">
          {tabs.map((t) => {
            const active = isItemActive(pathname, t);
            const Icon = t.icon;
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition active:scale-95",
                    active ? "text-white" : "text-white/55",
                  )}
                >
                  {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" />}
                  <span className="relative">
                    <Icon size={21} strokeWidth={active ? 2.4 : 1.8} />
                    {t.activeHrefs.includes("/leads") && newLeads > 0 && (
                      <span className="absolute -right-2.5 -top-1.5 grid min-w-4 place-items-center rounded-full bg-[#F5B301] px-1 text-[10px] font-bold leading-4 text-black">
                        {newLeads}
                      </span>
                    )}
                  </span>
                  {TAB_LABEL[t.href] ?? t.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Mais opções"
              className="flex h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-white/55 transition active:scale-95"
            >
              <Menu size={21} strokeWidth={1.8} />
              Mais
            </button>
          </li>
        </ul>
      </nav>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Fechar menu" className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="sheet-in pb-safe absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-2xl bg-white">
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line" />
            <div className="flex items-center gap-3 px-5 pb-2 pt-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-white">{initials}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{name}</p>
                <p className="truncate text-sm text-ink-soft">{cargo}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fechar" className="grid size-9 place-items-center rounded-full text-ink-soft active:bg-paper">
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 px-4 py-3">
              {rest.map((i) => {
                const Icon = i.icon;
                const active = isItemActive(pathname, i);
                return (
                  <Link
                    key={i.href}
                    href={i.href}
                    className={cn(
                      "flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl p-3 text-center text-xs font-medium active:scale-95",
                      active ? "bg-accent-tint text-accent-dark" : "bg-paper text-ink",
                    )}
                  >
                    <span className="relative">
                      <Icon size={22} className="text-accent" />
                      {((i.activeHrefs.includes("/tickets") && newTickets > 0) || (i.activeHrefs.includes("/leads") && newLeads > 0)) && (
                        <span className="absolute -right-3 -top-2 grid min-w-4 place-items-center rounded-full bg-[#F5B301] px-1 text-[10px] font-bold leading-4 text-black">
                          {i.activeHrefs.includes("/tickets") ? newTickets : newLeads}
                        </span>
                      )}
                    </span>
                    {i.label}
                  </Link>
                );
              })}
            </div>

            <div className="space-y-1 border-t border-line px-4 py-3">
              <Link href="/profile" className="flex h-12 items-center gap-3 rounded-lg px-2 text-sm active:bg-paper">
                <UserCog size={18} className="text-ink-soft" /> Meu perfil
              </Link>
              {can("company") && (
                <Link href="/settings/company" className="flex h-12 items-center gap-3 rounded-lg px-2 text-sm active:bg-paper">
                  <Building2 size={18} className="text-ink-soft" /> Dados da empresa
                </Link>
              )}
              <form action={signOut}>
                <button className="flex h-12 w-full items-center gap-3 rounded-lg px-2 text-sm text-danger active:bg-paper">
                  <LogOut size={18} /> Sair
                </button>
              </form>
            </div>

            <div className="px-4 pb-4">
              <InstallPrompt />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
