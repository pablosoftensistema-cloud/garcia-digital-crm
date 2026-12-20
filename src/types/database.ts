export type UserRole = "admin" | "employee" | "client";

export type Profile = {
  id: string;
  full_name: string;
  role: UserRole;
  client_id: string | null;
  active: boolean;
  job_title: string | null;
  phone: string | null;
  // Usuários/permissões (migration 0020); opcionais antes da migration
  email?: string | null;
  department?: string | null;
  allowed_modules?: string[] | null;
};

export type Client = {
  id: string;
  type: "pf" | "pj";
  name: string;
  document: string | null;
  email: string | null;
  phone: string | null;
  zip: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  district: string | null;
  city: string | null;
  state: string | null;
  notes: string | null;
  status: "active" | "inactive";
  booking_slug: string | null;
  booking_enabled: boolean;
  booking_services: string | null;
  booking_open_hour: number;
  booking_close_hour: number;
  booking_lunch_start: number | null;
  booking_lunch_end: number | null;
  booking_professionals: string | null;
  booking_club_plans: string | null;
  // Lote 5 (migration 0015); opcionais para não quebrar antes da migration
  birth_date?: string | null;
  birthday_opt_in?: boolean;
  birthday_last_sent_year?: number | null;
  created_at: string;
  updated_at: string;
};

export type ClientRating = {
  client_id: string;
  score: number;
  stars: number;
  notes: string | null;
  updated_at: string;
};

export type LeadStage = "new" | "contacted" | "proposal" | "negotiation" | "won" | "lost";

export type Lead = {
  id: string;
  name: string;
  company: string | null;
  business_segment: string | null;
  proprietor_name: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  owner_id: string | null;
  stage: LeadStage;
  estimated_value: number | null;
  notes: string | null;
  client_id: string | null;
  // Lote 3 (migration 0013); opcionais para não quebrar antes da migration
  loss_reason?: string | null;
  loss_detail?: string | null;
  stage_changed_at?: string | null;
  won_at?: string | null;
  lost_at?: string | null;
  birth_date?: string | null;
  // Lote 7 (migration 0017); opcionais para não quebrar antes da migration
  channel?: string | null;
  partner_id?: string | null;
  created_at: string;
  updated_at: string;
};

// Lote 7 — Crescimento (migration 0017)
export type Partner = {
  id: string;
  name: string;
  business_name: string | null;
  phone: string | null;
  email: string | null;
  code: string;
  commission_note: string | null;
  notes: string | null;
  active: boolean;
  created_at: string;
};

export type PresentationBlock = {
  id: string;
  kind: "depoimento" | "trabalho" | "antes_depois";
  title: string | null;
  body: string | null;
  author_name: string | null;
  author_business: string | null;
  rating: number | null;
  image_url: string | null;
  image_before_url: string | null;
  image_after_url: string | null;
  link_url: string | null;
  enabled: boolean;
  position: number;
  created_at: string;
};

export type GrowthSettings = {
  id: boolean;
  remarketing_enabled: boolean;
  meta_pixel_id: string | null;
  google_ads_id: string | null;
  google_reviews_url: string | null;
  google_rating: number | null;
  google_reviews_count: number | null;
  video_enabled: boolean;
  video_title: string | null;
  video_url: string | null;
  promo_enabled: boolean;
  promo_title: string | null;
  promo_text: string | null;
  promo_ends_at: string | null;
  guarantee_enabled: boolean;
  guarantee_title: string | null;
  guarantee_text: string | null;
};

export type LeadTag = { id: string; name: string; color: string };

export type CrmTask = {
  id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: "baixa" | "normal" | "alta";
  status: "open" | "done";
  assignee_id: string | null;
  lead_id: string | null;
  client_id: string | null;
  created_by: string | null;
  completed_at: string | null;
  created_at: string;
};

export type MonthlyGoal = {
  id: string;
  month: string;
  leads_goal: number;
  sales_goal: number;
  sales_value_goal: number | null;
};

// Lote 4 (migration 0014); opcionais para não quebrar antes da migration
export type Payment = {
  id: string;
  client_id: string;
  contract_id: string | null;
  quote_id?: string | null;
  description: string | null;
  amount: number;
  due_date: string;
  paid_at: string | null;
  status: "pending" | "paid" | "overdue" | "cancelled";
  method?: string | null;
  discount_amount?: number;
  receipt_number?: string | null;
  created_at: string;
};

export type CompanyFinanceSettings = {
  pix_key: string | null;
  pix_receiver_name?: string | null;
  pix_city?: string | null;
  early_discount_percent?: number;
  early_discount_days?: number;
};

export type PaymentReminderLog = {
  id: string;
  payment_id: string;
  stage: "antes" | "vencimento" | "atraso_3" | "atraso_7" | "atraso_15" | "atraso_30";
  sent_at: string;
  sent_by: string | null;
};

export type Interaction = {
  id: string;
  kind: "call" | "meeting" | "email" | "whatsapp" | "note";
  summary: string;
  occurred_at: string;
  created_by: string | null;
};

// ───────── Lote 5 — Portal do cliente (migration 0015) ─────────
export type PortalProject = {
  id: string; client_id: string; title: string; description: string | null;
  status: "active" | "paused" | "done" | "cancelled";
  visible_to_client: boolean; created_at: string; updated_at: string;
};

export type PortalProjectStage = {
  id: string; project_id: string; title: string; description: string | null;
  status: "pending" | "in_progress" | "done"; position: number;
  due_date: string | null; completed_at: string | null; created_at: string;
};

export type PortalApproval = {
  id: string; client_id: string; project_id: string | null;
  document_id: string | null; title: string; description: string | null;
  preview_url: string | null;
  status: "pending" | "approved" | "changes_requested";
  client_comment: string | null; decided_at: string | null; created_at: string;
};

export type PortalMessage = {
  id: string; client_id: string; author_id: string | null;
  author_role: "client" | "staff"; body: string;
  read_by_staff_at: string | null; read_by_client_at: string | null;
  created_at: string;
};

export type PortalReferral = {
  id: string; referrer_client_id: string; referred_name: string;
  referred_phone: string; referred_email: string | null; notes: string | null;
  consent: boolean; status: "new" | "contacted" | "converted" | "rejected";
  lead_id: string | null; created_at: string;
};

export type PortalSatisfaction = {
  id: string; client_id: string; rating: number; comment: string | null;
  allow_contact: boolean; created_at: string;
};

export type PortalMaintenance = {
  id: string; client_id: string; title: string; description: string | null;
  scheduled_date: string; recurrence_months: number | null;
  status: "scheduled" | "done" | "cancelled"; done_at: string | null;
  created_at: string;
};

export type PortalAnnouncement = {
  id: string; title: string; body: string; link_url: string | null;
  link_label: string | null; published: boolean;
  published_at: string | null; expires_at: string | null; created_at: string;
};

export type PortalTrainingVideo = {
  id: string; title: string; description: string | null; video_url: string;
  position: number; published: boolean; created_at: string;
};

// ───────── Lote 6 — Produtos novos para vender (migration 0016) ─────────
export type ClientProductConfig = {
  client_id: string; slug: string; business_name: string;
  whatsapp_phone: string | null; greeting: string | null;
  services_text: string | null; knowledge_text: string | null;
  hours_text: string | null;
  assistant_enabled: boolean; menu_enabled: boolean; catalog_enabled: boolean;
  promo_enabled: boolean; loyalty_enabled: boolean; polls_enabled: boolean;
  gifts_enabled: boolean; assistant_monthly_fee: number | null;
  created_at: string; updated_at: string;
};

export type ClientCatalogItem = {
  id: string; client_id: string; kind: "menu" | "catalog" | "promo";
  category: string | null; name: string; description: string | null;
  price: number | null; promo_price: number | null; image_url: string | null;
  available: boolean; stock_quantity: number | null;
  starts_at: string | null; ends_at: string | null; position: number;
  created_at: string;
};

export type ClientOrder = {
  id: string; client_id: string; kind: "menu" | "catalog" | "promo";
  customer_name: string; customer_phone: string;
  items: { id: string; name: string; qty: number; unit_price: number | null }[];
  total: number | null; notes: string | null; consent: boolean;
  status: "new" | "confirmed" | "done" | "cancelled"; created_at: string;
};

export type ClientServiceOrder = {
  id: string; client_id: string; customer_name: string;
  customer_phone: string | null; equipment: string | null;
  plate_or_serial: string | null; problem: string | null;
  diagnosis: string | null; budget_amount: number | null;
  status: "received" | "diagnosing" | "waiting_approval" | "in_progress"
    | "ready" | "delivered" | "cancelled";
  promised_date: string | null; internal_notes: string | null;
  public_token: string; created_at: string;
};

export type ClientCustomerRecord = {
  id: string; client_id: string; customer_name: string;
  customer_phone: string | null; birth_date: string | null;
  kind: "clinic" | "salon" | "other"; alerts: string | null;
  preferences: string | null; notes: string | null;
  last_visit_at: string | null; next_return_at: string | null;
  created_at: string;
};

export type ClientInventoryItem = {
  id: string; client_id: string; sku: string | null; name: string;
  unit: string; quantity: number; min_quantity: number;
  cost_amount: number | null; supplier: string | null; created_at: string;
};

export type ClientLoyaltyCard = {
  id: string; client_id: string; customer_name: string;
  customer_phone: string; stamps: number; rewards_redeemed: number;
  consent: boolean; public_token: string; created_at: string;
};

export type ClientPoll = {
  id: string; client_id: string; question: string; enabled: boolean;
  show_results: boolean; ends_at: string | null; created_at: string;
};

export type ClientGiftList = {
  id: string; client_id: string; title: string; event_date: string | null;
  message: string | null; enabled: boolean; created_at: string;
};
