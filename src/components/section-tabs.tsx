import Link from "next/link";
import { cn } from "@/lib/utils";
import { canAccessModule } from "@/lib/modules";
import type { SectionTab } from "./nav-items";

/**
 * Barra de abas no topo das telas agrupadas (Painel|Busca|Tarefas,
 * Leads|Atacar hoje, Contratos|Documentos, Portal|Chamados,
 * Produtos|Produtos novos, Mensagens|Modelos WhatsApp,
 * Crescimento|Marketing|Agente Instagram, Usuários|Backup). Cada aba só
 * aparece para quem tem o módulo dela liberado (aba adminOnly, só para
 * administrador); a rota de cada aba continua protegida pelo requireModule.
 */
export function SectionTabs({
  tabs,
  activeHref,
  profile,
}: {
  tabs: readonly SectionTab[];
  activeHref: string;
  profile: { role: string; allowed_modules?: string[] | null };
}) {
  const visible = tabs.filter((t) => canAccessModule(profile, t.module) && (!t.adminOnly || profile.role === "admin"));
  if (visible.length < 2) return null;
  return (
    <nav aria-label="Abas da seção" className="mb-6 flex gap-2 overflow-x-auto pb-1">
      {visible.map((t) => {
        const active = t.href === activeHref;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
              active
                ? "border-accent bg-accent text-white"
                : "border-line bg-white text-ink-soft hover:border-accent hover:text-accent-dark",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
