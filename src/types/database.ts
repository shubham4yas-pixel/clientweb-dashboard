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
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
