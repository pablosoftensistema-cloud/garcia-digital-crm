// Conjuntos exportáveis no backup (40). Lista fechada: a rota de backup
// só lê estas tabelas, nunca um nome vindo da URL sem conferir aqui.

export const BACKUP_DATASETS = [
  { table: "clients", label: "Clientes" },
  { table: "leads", label: "Leads" },
  { table: "interactions", label: "Histórico de conversas" },
  { table: "quotes", label: "Orçamentos" },
  { table: "quote_items", label: "Itens dos orçamentos" },
  { table: "contracts", label: "Contratos" },
  { table: "contract_signatures", label: "Assinaturas de contratos" },
  { table: "tickets", label: "Chamados" },
  { table: "ticket_messages", label: "Mensagens dos chamados" },
  { table: "payments", label: "Financeiro (cobranças)" },
  { table: "payment_reminder_log", label: "Financeiro (régua de cobrança)" },
  { table: "products", label: "Produtos e serviços" },
  { table: "appointments", label: "Agenda" },
  { table: "documents", label: "Documentos e anexos (registros)" },
  { table: "crm_tasks", label: "Tarefas" },
  { table: "lead_tags", label: "Etiquetas" },
  { table: "lead_tag_links", label: "Etiquetas dos leads" },
  { table: "lead_stage_history", label: "Histórico de etapas dos leads" },
  { table: "whatsapp_templates", label: "Modelos de WhatsApp" },
  { table: "monthly_goals", label: "Metas mensais" },
  { table: "portal_projects", label: "Portal (projetos)" },
  { table: "portal_project_stages", label: "Portal (etapas dos projetos)" },
  { table: "portal_approvals", label: "Portal (aprovações de telas)" },
  { table: "portal_messages", label: "Portal (chat com clientes)" },
  { table: "portal_referrals", label: "Portal (indicações)" },
  { table: "portal_satisfaction", label: "Portal (pesquisa de satisfação)" },
  { table: "portal_maintenance", label: "Portal (retornos de manutenção)" },
  { table: "portal_announcements", label: "Portal (mural de novidades)" },
  { table: "portal_training_videos", label: "Portal (treinamentos em vídeo)" },
  { table: "company_settings", label: "Dados da empresa" },
  { table: "profiles", label: "Usuários da equipe" },
] as const;

export type BackupTable = (typeof BACKUP_DATASETS)[number]["table"];
