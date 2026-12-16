export type UserRole = "admin" | "employee" | "client";

export type Profile = {
  id: string;
  full_name: string;
  role: UserRole;
  client_id: string | null;
  active: boolean;
  job_title: string | null;
  phone: string | null;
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
  created_at: string;
  updated_at: string;
};

export type Interaction = {
  id: string;
  kind: "call" | "meeting" | "email" | "whatsapp" | "note";
  summary: string;
  occurred_at: string;
  created_by: string | null;
};
