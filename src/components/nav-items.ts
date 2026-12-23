import {
  LayoutDashboard, Users, Target, FileSignature, Wallet, CalendarDays,
  ReceiptText, Package, MessageCircle, MonitorSmartphone, TrendingUp,
  ShieldCheck, type LucideIcon,
} from "lucide-react";

export type SectionTab = { href: string; label: string; module: string; adminOnly?: boolean };
export type NavItem = {
  href: string; label: string; icon: LucideIcon; adminOnly?: boolean; module: string;
  /** Abas irmãs dentro da seção (reorganização aprovada em 22/12/2026). */
  tabs?: SectionTab[];
};

/**
 * Grupos de abas: a tela principal e a tela que saiu do menu viram abas
 * uma da outra. As rotas antigas continuam existindo (links não quebram)
 * e cada aba respeita o módulo/permissão dela.
 */
export const SECTION_TABS = {
  painel: [
    { href: "/dashboard", label: "Painel", module: "dashboard" },
    { href: "/busca", label: "Busca", module: "busca" },
    { href: "/tarefas", label: "Tarefas", module: "tarefas" },
  ],
  leads: [
    { href: "/leads", label: "Leads", module: "leads" },
    { href: "/atacar-hoje", label: "Atacar hoje", module: "atacar-hoje" },
  ],
  contratos: [
    { href: "/contracts", label: "Contratos", module: "contracts" },
    { href: "/documents", label: "Documentos", module: "documents" },
  ],
  produtos: [
    { href: "/products", label: "Catálogo", module: "products" },
    { href: "/produtos-novos", label: "Produtos novos", module: "produtos-novos" },
  ],
  mensagens: [
    { href: "/messages", label: "Conversas", module: "messages" },
    { href: "/modelos-whatsapp", label: "Modelos WhatsApp", module: "modelos-whatsapp" },
  ],
  portal: [
    { href: "/portal-clientes", label: "Portal do cliente", module: "portal-clientes" },
    { href: "/tickets", label: "Chamados", module: "tickets" },
  ],
  crescimento: [
    { href: "/crescimento", label: "Crescimento", module: "crescimento" },
    { href: "/marketing", label: "Marketing 30 dias", module: "marketing" },
    { href: "/agente-instagram", label: "Agente Instagram", module: "agente-instagram", adminOnly: true },
  ],
  usuarios: [
    { href: "/usuarios", label: "Usuários", module: "usuarios", adminOnly: true },
    { href: "/backup", label: "Backup", module: "backup" },
  ],
} as const satisfies Record<string, SectionTab[]>;

/** Menu principal do CRM (usado no menu lateral do computador e no menu "Mais" do celular). */
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Painel", module: "dashboard", icon: LayoutDashboard, tabs: [...SECTION_TABS.painel] },
  { href: "/clients", label: "Clientes", module: "clients", icon: Users },
  { href: "/leads", label: "Leads", module: "leads", icon: Target, tabs: [...SECTION_TABS.leads] },
  { href: "/quotes", label: "Orçamentos", module: "quotes", icon: ReceiptText },
  { href: "/contracts", label: "Contratos", module: "contracts", icon: FileSignature, tabs: [...SECTION_TABS.contratos] },
  { href: "/portal-clientes", label: "Portal do cliente", module: "portal-clientes", icon: MonitorSmartphone, tabs: [...SECTION_TABS.portal] },
  { href: "/products", label: "Produtos", module: "products", icon: Package, tabs: [...SECTION_TABS.produtos] },
  { href: "/messages", label: "Mensagens", module: "messages", icon: MessageCircle, tabs: [...SECTION_TABS.mensagens] },
  { href: "/crescimento", label: "Crescimento", module: "crescimento", icon: TrendingUp, adminOnly: true, tabs: [...SECTION_TABS.crescimento] },
  { href: "/finance", label: "Financeiro", module: "finance", icon: Wallet, adminOnly: true },
  { href: "/agenda", label: "Agenda e relatórios", module: "agenda", icon: CalendarDays },
  { href: "/usuarios", label: "Usuários", module: "usuarios", icon: ShieldCheck, adminOnly: true, tabs: [...SECTION_TABS.usuarios] },
];

/**
 * Resolve um item do menu para quem está logado: item com abas aparece se a
 * pessoa tiver acesso a QUALQUER aba do grupo, e o clique abre a primeira
 * aba liberada para ela. Assim, quem só tem Documentos entra por Contratos
 * direto em Documentos, e quem só tem Marketing entra por Crescimento
 * direto em Marketing, sem liberar a aba que a pessoa não tem.
 */
export function resolveNavItem(
  item: NavItem,
  can: (module: string) => boolean,
  isAdmin = false,
): (NavItem & { activeHrefs: string[] }) | null {
  if (!item.tabs?.length) {
    return can(item.module) ? { ...item, activeHrefs: [item.href] } : null;
  }
  const first = item.tabs.find((t) => can(t.module) && (!t.adminOnly || isAdmin));
  if (!first) return null;
  return { ...item, href: first.href, activeHrefs: item.tabs.map((t) => t.href) };
}
