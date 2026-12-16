/**
 * Typed representations of the existing Supabase PostgreSQL tables used by ClientWeb.
 * Uses `type` aliases rather than `interface` so PostgREST GenericTable constraints
 * (`Record<string, unknown>`) resolve accurately across @supabase/supabase-js queries.
 */

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue | undefined }
  | JsonValue[];

export type ClientRecord = {
  id: string;
  business_name: string | null;
  whatsapp_phone_number_id: string | null;
  created_at: string;
  ai_instructions: string | null;
};

export type ClientSettingsRecord = {
  client_id: string;
  business_type: string | null;
  response_scope: string | null;
  fallback_message: string | null;
  enabled_features: JsonValue;
  settings: { [key: string]: JsonValue | undefined } | null;
  created_at: string;
  updated_at: string;
};

export type WhatsappMessageRecord = {
  client_id: string;
  wa_id: string;
  role: string;
  content: string | null;
  wa_message_id: string | null;
  created_at: string;
};

export type CustomerMemoryRecord = {
  id: string;
  client_id: string;
  wa_id: string;
  memory: JsonValue;
  metadata: { [key: string]: JsonValue | undefined } | null;
  created_at: string;
  updated_at: string;
};

export type BusinessUserRecord = {
  id: string;
  user_id: string;
  client_id: string;
  role: string;
  created_at: string;
};

export type PlatformAdminRecord = {
  user_id: string;
  notes: string | null;
  created_at: string;
};

export type DemoLeadNotificationStatus =
  | "pending"
  | "sent"
  | "failed"
  | "not_configured";

export type DemoLeadStatus = "new" | "contacted" | "archived";

export type DemoLeadRecord = {
  id: string;
  reference_id: string;
  name: string;
  business_name: string;
  work_email: string;
  whatsapp_number: string | null;
  business_type: string;
  automation_goal: string;
  notification_status: DemoLeadNotificationStatus;
  notification_attempts: number;
  notification_error: string | null;
  notification_sent_at: string | null;
  email_provider_id: string | null;
  lead_status: DemoLeadStatus;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      clients: {
        Row: ClientRecord;
        Insert: Partial<ClientRecord> & { id: string };
        Update: Partial<Omit<ClientRecord, "id" | "created_at">>;
        Relationships: [];
      };
      client_settings: {
        Row: ClientSettingsRecord;
        Insert: Partial<ClientSettingsRecord> & { client_id: string };
        Update: Partial<Omit<ClientSettingsRecord, "client_id" | "created_at">>;
        Relationships: [];
      };
      whatsapp_messages: {
        Row: WhatsappMessageRecord;
        Insert: WhatsappMessageRecord;
        Update: Partial<WhatsappMessageRecord>;
        Relationships: [];
      };
      customer_memory: {
        Row: CustomerMemoryRecord;
        Insert: Partial<CustomerMemoryRecord> & {
          client_id: string;
          wa_id: string;
        };
        Update: Partial<
          Omit<CustomerMemoryRecord, "id" | "client_id" | "created_at">
        >;
        Relationships: [];
      };
      business_users: {
        Row: BusinessUserRecord;
        Insert: Partial<BusinessUserRecord> & {
          user_id: string;
          client_id: string;
        };
        Update: Partial<Omit<BusinessUserRecord, "id" | "created_at">>;
        Relationships: [];
      };
      demo_leads: {
        Row: DemoLeadRecord;
        Insert: Partial<DemoLeadRecord> & {
          reference_id: string;
          name: string;
          business_name: string;
          work_email: string;
          business_type: string;
          automation_goal: string;
        };
        Update: Partial<Omit<DemoLeadRecord, "id" | "reference_id" | "created_at">>;
        Relationships: [];
      };
      platform_admins: {
        Row: PlatformAdminRecord;
        Insert: Partial<PlatformAdminRecord> & { user_id: string };
        Update: Partial<Omit<PlatformAdminRecord, "user_id" | "created_at">>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_platform_lead_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
