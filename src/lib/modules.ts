/** Módulos do CRM que o administrador pode liberar para cada funcionário. */

export type ModuleDef = { key: string; label: string; href: string; adminOnly?: boolean };

export const MODULES: ModuleDef[] = [
  { key: "dashboard", label: "Painel", href: "/dashboard" },
  { key: "busca", label: "Busca", href: "/busca" },
  { key: "tarefas", label: "Tarefas", href: "/tarefas" },
  { key: "clients", label: "Clientes", href: "/clients" },
  { key: "leads", label: "Leads", href: "/leads" },
  { key: "atacar-hoje", label: "Atacar hoje", href: "/atacar-hoje" },
  { key: "quotes", label: "Orçamentos", href: "/quotes" },
  { key: "contracts", label: "Contratos", href: "/contracts" },
  { key: "tickets", label: "Chamados", href: "/tickets" },
  { key: "documents", label: "Documentos", href: "/documents" },
  { key: "portal-clientes", label: "Portal do cliente", href: "/portal-clientes" },
  { key: "products", label: "Produtos", href: "/products" },
  { key: "produtos-novos", label: "Produtos novos", href: "/produtos-novos" },
  { key: "messages", label: "Mensagens", href: "/messages" },
  { key: "modelos-whatsapp", label: "Modelos WhatsApp", href: "/modelos-whatsapp" },
  { key: "marketing", label: "Marketing", href: "/marketing" },
  { key: "crescimento", label: "Crescimento", href: "/crescimento", adminOnly: true },
  { key: "finance", label: "Financeiro", href: "/finance", adminOnly: true },
  { key: "agenda", label: "Agenda e relatórios", href: "/agenda" },
  { key: "backup", label: "Exportação e backup", href: "/backup", adminOnly: true },
  { key: "company", label: "Dados da empresa", href: "/settings/company", adminOnly: true },
  { key: "usuarios", label: "Usuários", href: "/usuarios", adminOnly: true },
  { key: "agente-instagram", label: "Agente Instagram", href: "/agente-instagram", adminOnly: true },
];

export const MODULE_KEYS = MODULES.map((m) => m.key);
export const moduleLabel = (key: string) => MODULES.find((m) => m.key === key)?.label ?? key;

export const DEPARTMENTS = [
  "Vendedor",
  "Administrador",
  "Programação/Programador",
  "Suporte/Analista",
] as const;
export type Department = (typeof DEPARTMENTS)[number];

/** Módulos sugeridos ao escolher a função (Pablo pode marcar/desmarcar livremente). */
export const DEPARTMENT_DEFAULTS: Record<Department, string[]> = {
  Vendedor: ["dashboard", "busca", "tarefas", "clients", "leads", "atacar-hoje", "quotes", "contracts", "products", "produtos-novos", "messages", "modelos-whatsapp", "marketing", "agenda"],
  Administrador: [...MODULE_KEYS],
  "Programação/Programador": ["dashboard", "busca", "tarefas", "clients", "tickets", "documents", "portal-clientes", "products", "produtos-novos", "marketing", "agenda"],
  "Suporte/Analista": ["dashboard", "busca", "tarefas", "clients", "tickets", "documents", "portal-clientes", "messages", "modelos-whatsapp", "agenda"],
};

type AccessProfile = { role: string; allowed_modules?: string[] | null };

/** Admin vê tudo; allowed_modules null = todos (usuários antigos); Painel sempre liberado. */
export function canAccessModule(profile: AccessProfile, key: string): boolean {
  if (key === "dashboard") return profile.role !== "client";
  if (profile.role === "admin") return true;
  if (profile.role === "client") return false;
  if (profile.allowed_modules == null) return true;
  return profile.allowed_modules.includes(key);
}
