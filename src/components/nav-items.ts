import {
  LayoutDashboard, Users, Target, FileSignature, LifeBuoy, FolderOpen, Wallet, CalendarDays,
  ReceiptText, Package, MessageCircle, Megaphone, Crosshair, Search, ListTodo,
  MessagesSquare, DatabaseBackup, MonitorSmartphone, Store, TrendingUp, ShieldCheck, Bot, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; adminOnly?: boolean; module: string };

/** Menu principal do CRM (usado no menu lateral do computador e no menu "Mais" do celular). */
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Painel", module: "dashboard", icon: LayoutDashboard },
  { href: "/busca", label: "Busca", module: "busca", icon: Search },
  { href: "/tarefas", label: "Tarefas", module: "tarefas", icon: ListTodo },
  { href: "/clients", label: "Clientes", module: "clients", icon: Users },
  { href: "/leads", label: "Leads", module: "leads", icon: Target },
  { href: "/atacar-hoje", label: "Atacar hoje", module: "atacar-hoje", icon: Crosshair },
  { href: "/quotes", label: "Orçamentos", module: "quotes", icon: ReceiptText },
  { href: "/contracts", label: "Contratos", module: "contracts", icon: FileSignature },
  { href: "/tickets", label: "Chamados", module: "tickets", icon: LifeBuoy },
  { href: "/documents", label: "Documentos", module: "documents", icon: FolderOpen },
  { href: "/portal-clientes", label: "Portal do cliente", module: "portal-clientes", icon: MonitorSmartphone },
  { href: "/products", label: "Produtos", module: "products", icon: Package },
  { href: "/produtos-novos", label: "Produtos novos", module: "produtos-novos", icon: Store },
  { href: "/messages", label: "Mensagens", module: "messages", icon: MessageCircle },
  { href: "/modelos-whatsapp", label: "Modelos WhatsApp", module: "modelos-whatsapp", icon: MessagesSquare },
  { href: "/marketing", label: "Marketing", module: "marketing", icon: Megaphone },
  { href: "/crescimento", label: "Crescimento", module: "crescimento", icon: TrendingUp, adminOnly: true },
  { href: "/finance", label: "Financeiro", module: "finance", icon: Wallet, adminOnly: true },
  { href: "/agenda", label: "Agenda e relatórios", module: "agenda", icon: CalendarDays },
  { href: "/backup", label: "Exportação e backup", module: "backup", icon: DatabaseBackup, adminOnly: true },
  { href: "/usuarios", label: "Usuários", module: "usuarios", icon: ShieldCheck, adminOnly: true },
  { href: "/agente-instagram", label: "Agente Instagram", module: "agente-instagram", icon: Bot, adminOnly: true },
];
