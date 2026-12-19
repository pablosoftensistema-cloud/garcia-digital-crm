import {
  LayoutDashboard, Users, Target, FileSignature, LifeBuoy, FolderOpen, Wallet, CalendarDays,
  ReceiptText, Package, MessageCircle, Megaphone, Crosshair, Search, ListTodo,
  MessagesSquare, DatabaseBackup, MonitorSmartphone, Store, TrendingUp, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; adminOnly?: boolean };

/** Menu principal do CRM (usado no menu lateral do computador e no menu "Mais" do celular). */
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Painel", icon: LayoutDashboard },
  { href: "/busca", label: "Busca", icon: Search },
  { href: "/tarefas", label: "Tarefas", icon: ListTodo },
  { href: "/clients", label: "Clientes", icon: Users },
  { href: "/leads", label: "Leads", icon: Target },
  { href: "/atacar-hoje", label: "Atacar hoje", icon: Crosshair },
  { href: "/quotes", label: "Orçamentos", icon: ReceiptText },
  { href: "/contracts", label: "Contratos", icon: FileSignature },
  { href: "/tickets", label: "Chamados", icon: LifeBuoy },
  { href: "/documents", label: "Documentos", icon: FolderOpen },
  { href: "/portal-clientes", label: "Portal do cliente", icon: MonitorSmartphone },
  { href: "/products", label: "Produtos", icon: Package },
  { href: "/produtos-novos", label: "Produtos novos", icon: Store },
  { href: "/messages", label: "Mensagens", icon: MessageCircle },
  { href: "/modelos-whatsapp", label: "Modelos WhatsApp", icon: MessagesSquare },
  { href: "/marketing", label: "Marketing", icon: Megaphone },
  { href: "/crescimento", label: "Crescimento", icon: TrendingUp, adminOnly: true },
  { href: "/finance", label: "Financeiro", icon: Wallet, adminOnly: true },
  { href: "/agenda", label: "Agenda e relatórios", icon: CalendarDays },
  { href: "/backup", label: "Exportação e backup", icon: DatabaseBackup, adminOnly: true },
];
