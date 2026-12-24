export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      contact_requests: {
        Row: {
          created_at: string
          customer_name: string
          id: string
          message: string | null
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name: string
          id?: string
          message?: string | null
          phone: string
        }
        Update: {
          created_at?: string
          customer_name?: string
          id?: string
          message?: string | null
          phone?: string
        }
        Relationships: []
      }
      max_consents: {
        Row: {
          accepted: boolean
          created_at: string
          document_version: string
          kind: string
          update_key: string
          user_id: number
        }
        ComputedFields: never
        Insert: {
          accepted: boolean
          created_at?: string
          document_version: string
          kind: string
          update_key: string
          user_id: number
        }
        Update: {
          accepted?: boolean
          created_at?: string
          document_version?: string
          kind?: string
          update_key?: string
          user_id?: number
        }
        Relationships: []
      }
      max_reminders: {
        Row: {
          claimed_at: string | null
          due_at: string
          id: string
          ordinal: number
          request_id: string
          sent_at: string | null
          status: string
          user_id: number
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          due_at: string
          id?: string
          ordinal: number
          request_id: string
          sent_at?: string | null
          status?: string
          user_id: number
        }
        Update: {
          claimed_at?: string | null
          due_at?: string
          id?: string
          ordinal?: number
          request_id?: string
          sent_at?: string | null
          status?: string
          user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "max_reminders_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "contact_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      max_sessions: {
        Row: {
          customer_name: string
          last_update_at: number
          last_update_key: string
          legal_version: string | null
          offer_accepted_at: string | null
          phone: string
          privacy_accepted_at: string | null
          reminder_request_id: string | null
          reminders_opt_in: boolean
          step: string
          updated_at: string
          user_id: number
        }
        ComputedFields: never
        Insert: {
          customer_name?: string
          last_update_at?: number
          last_update_key?: string
          legal_version?: string | null
          offer_accepted_at?: string | null
          phone?: string
          privacy_accepted_at?: string | null
          reminder_request_id?: string | null
          reminders_opt_in?: boolean
          step?: string
          updated_at?: string
          user_id: number
        }
        Update: {
          customer_name?: string
          last_update_at?: number
          last_update_key?: string
          legal_version?: string | null
          offer_accepted_at?: string | null
          phone?: string
          privacy_accepted_at?: string | null
          reminder_request_id?: string | null
          reminders_opt_in?: boolean
          step?: string
          updated_at?: string
          user_id?: number
        }
        Relationships: []
      }
      max_updates: {
        Row: {
          created_at: string
          owner_sent: boolean
          owner_text: string | null
          reply: string
          reply_sent: boolean
          request_id: string | null
          update_at: number
          update_key: string
          user_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          owner_sent?: boolean
          owner_text?: string | null
          reply: string
          reply_sent?: boolean
          request_id?: string | null
          update_at: number
          update_key: string
          user_id: number
        }
        Update: {
          created_at?: string
          owner_sent?: boolean
          owner_text?: string | null
          reply?: string
          reply_sent?: boolean
          request_id?: string | null
          update_at?: number
          update_key?: string
          user_id?: number
        }
        Relationships: []
      }
      order_requests: {
        Row: {
          comment: string | null
          created_at: string
          customer_name: string
          id: string
          items: NonNullable<Json>
          phone: string
          total_rub: number
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          customer_name: string
          id?: string
          items: NonNullable<Json>
          phone: string
          total_rub: number
        }
        Update: {
          comment?: string | null
          created_at?: string
          customer_name?: string
          id?: string
          items?: NonNullable<Json>
          phone?: string
          total_rub?: number
        }
        Relationships: []
      }
      telegram_consents: {
        Row: {
          accepted: boolean
          chat_id: number
          created_at: string
          document_version: string
          kind: string
          update_id: number
        }
        ComputedFields: never
        Insert: {
          accepted: boolean
          chat_id: number
          created_at?: string
          document_version: string
          kind: string
          update_id: number
        }
        Update: {
          accepted?: boolean
          chat_id?: number
          created_at?: string
          document_version?: string
          kind?: string
          update_id?: number
        }
        Relationships: []
      }
      telegram_reminders: {
        Row: {
          chat_id: number
          claimed_at: string | null
          due_at: string
          id: string
          ordinal: number
          request_id: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          claimed_at?: string | null
          due_at: string
          id?: string
          ordinal: number
          request_id: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          chat_id?: number
          claimed_at?: string | null
          due_at?: string
          id?: string
          ordinal?: number
          request_id?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_reminders_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "contact_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_sessions: {
        Row: {
          chat_id: number
          customer_name: string
          last_update_id: number
          legal_version: string | null
          offer_accepted_at: string | null
          phone: string
          privacy_accepted_at: string | null
          reminder_request_id: string | null
          reminders_opt_in: boolean
          step: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          customer_name?: string
          last_update_id?: number
          legal_version?: string | null
          offer_accepted_at?: string | null
          phone?: string
          privacy_accepted_at?: string | null
          reminder_request_id?: string | null
          reminders_opt_in?: boolean
          step?: string
          updated_at?: string
        }
        Update: {
          chat_id?: number
          customer_name?: string
          last_update_id?: number
          legal_version?: string | null
          offer_accepted_at?: string | null
          phone?: string
          privacy_accepted_at?: string | null
          reminder_request_id?: string | null
          reminders_opt_in?: boolean
          step?: string
          updated_at?: string
        }
        Relationships: []
      }
      telegram_updates: {
        Row: {
          chat_id: number
          created_at: string
          owner_sent: boolean
          owner_text: string | null
          reply: string
          reply_sent: boolean
          request_id: string | null
          update_id: number
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          created_at?: string
          owner_sent?: boolean
          owner_text?: string | null
          reply: string
          reply_sent?: boolean
          request_id?: string | null
          update_id: number
        }
        Update: {
          chat_id?: number
          created_at?: string
          owner_sent?: boolean
          owner_text?: string | null
          reply?: string
          reply_sent?: boolean
          request_id?: string | null
          update_id?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_max_consent_step: {
        Args: {
          p_event: string
          p_expected_key: string
          p_name: string
          p_phone: string
          p_product: string
          p_reply: string
          p_step: string
          p_support?: string
          p_update_at: number
          p_update_key: string
          p_user_id: number
          p_version: string
        }
        Returns: Json
      }
      apply_max_step: {
        Args: {
          p_expected_key: string
          p_name: string
          p_phone: string
          p_product: string
          p_reply: string
          p_step: string
          p_update_at: number
          p_update_key: string
          p_user_id: number
        }
        Returns: Json
      }
      apply_telegram_consent_step: {
        Args: {
          p_chat_id: number
          p_event: string
          p_expected: number
          p_name: string
          p_phone: string
          p_product: string
          p_reply: string
          p_step: string
          p_support?: string
          p_update_id: number
          p_version: string
        }
        Returns: Json
      }
      apply_telegram_step: {
        Args: {
          p_chat_id: number
          p_expected: number
          p_name: string
          p_phone: string
          p_product: string
          p_reply: string
          p_step: string
          p_update_id: number
        }
        Returns: Json
      }
      claim_max_reminders: { Args: { p_limit?: number }; Returns: Json }
      claim_telegram_reminders: { Args: { p_limit?: number }; Returns: Json }
      finish_max_reminder: {
        Args: { p_id: string; p_sent: boolean }
        Returns: undefined
      }
      finish_telegram_reminder: {
        Args: { p_id: string; p_sent: boolean }
        Returns: undefined
      }
      max_reminder_is_active: { Args: { p_id: string }; Returns: boolean }
      purge_expired_requests: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      telegram_reminder_is_active: { Args: { p_id: string }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
