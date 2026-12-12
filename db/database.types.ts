// Generated from the Ivan Auto Trading Platform Supabase project. Regenerate after schema changes.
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
      account_day_marks: {
        Row: {
          account_id: string
          created_at: string
          day: string
          start_equity: number
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          day: string
          start_equity: number
        }
        Update: {
          account_id?: string
          created_at?: string
          day?: string
          start_equity?: number
        }
        Relationships: [
          {
            foreignKeyName: "account_day_marks_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      alert_events: {
        Row: {
          created_at: string
          id: number
          message: string
          metric_id: string
          org_id: string
          reference_value: number | null
          rule_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          message: string
          metric_id: string
          org_id: string
          reference_value?: number | null
          rule_id: string
          value: number
        }
        Update: {
          created_at?: string
          id?: never
          message?: string
          metric_id?: string
          org_id?: string
          reference_value?: number | null
          rule_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "alert_events_metric_id_fkey"
            columns: ["metric_id"]
            isOneToOne: false
            referencedRelation: "metrics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alert_events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alert_events_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "alert_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      alert_rules: {
        Row: {
          channels: string[]
          condition: Database["public"]["Enums"]["alert_condition"]
          cooldown_minutes: number
          created_at: string
          created_by: string | null
          enabled: boolean
          id: string
          last_state: boolean
          last_triggered_at: string | null
          metric_id: string
          name: string
          org_id: string
          recipients: Database["public"]["Enums"]["alert_recipients"]
          threshold: number
          window_days: number
        }
        ComputedFields: never
        Insert: {
          channels?: string[]
          condition: Database["public"]["Enums"]["alert_condition"]
          cooldown_minutes?: number
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          last_state?: boolean
          last_triggered_at?: string | null
          metric_id: string
          name: string
          org_id: string
          recipients?: Database["public"]["Enums"]["alert_recipients"]
          threshold: number
          window_days?: number
        }
        Update: {
          channels?: string[]
          condition?: Database["public"]["Enums"]["alert_condition"]
          cooldown_minutes?: number
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          last_state?: boolean
          last_triggered_at?: string | null
          metric_id?: string
          name?: string
          org_id?: string
          recipients?: Database["public"]["Enums"]["alert_recipients"]
          threshold?: number
          window_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "alert_rules_metric_id_fkey"
            columns: ["metric_id"]
            isOneToOne: false
            referencedRelation: "metrics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alert_rules_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          org_id: string
          role?: Database["public"]["Enums"]["org_role"]
          token?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          org_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          created_at: string
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          org_id: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          org_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      metric_points: {
        Row: {
          id: number
          metric_id: string
          org_id: string
          recorded_at: string
          source: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          id?: never
          metric_id: string
          org_id: string
          recorded_at?: string
          source?: string | null
          value: number
        }
        Update: {
          id?: never
          metric_id?: string
          org_id?: string
          recorded_at?: string
          source?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "metric_points_metric_id_fkey"
            columns: ["metric_id"]
            isOneToOne: false
            referencedRelation: "metrics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metric_points_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      metrics: {
        Row: {
          created_at: string
          id: string
          key: string
          label: string
          org_id: string
          subject_id: string | null
          subject_type: string | null
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key: string
          label: string
          org_id: string
          subject_id?: string | null
          subject_type?: string | null
          unit?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          label?: string
          org_id?: string
          subject_id?: string | null
          subject_type?: string | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "metrics_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_deliveries: {
        Row: {
          attempts: number
          channel: string
          created_at: string
          id: number
          last_error: string | null
          notification_id: number
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          channel: string
          created_at?: string
          id?: never
          last_error?: string | null
          notification_id: number
          sent_at?: string | null
          status?: string
        }
        Update: {
          attempts?: number
          channel?: string
          created_at?: string
          id?: never
          last_error?: string | null
          notification_id?: number
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          alert_event_id: number | null
          body: string | null
          created_at: string
          id: number
          link: string | null
          org_id: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_event_id?: number | null
          body?: string | null
          created_at?: string
          id?: never
          link?: string | null
          org_id: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          alert_event_id?: number | null
          body?: string | null
          created_at?: string
          id?: never
          link?: string | null
          org_id?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_alert_event_id_fkey"
            columns: ["alert_event_id"]
            isOneToOne: false
            referencedRelation: "alert_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          account_id: string
          asset_class: Database["public"]["Enums"]["asset_class"] | null
          created_at: string
          id: string
          notional: number | null
          org_id: string
          placed_by: string | null
          price: number | null
          qty: number
          realized_pnl: number | null
          reject_reason: string | null
          side: Database["public"]["Enums"]["order_side"]
          source: Database["public"]["Enums"]["order_source"]
          status: Database["public"]["Enums"]["order_status"]
          symbol: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          asset_class?: Database["public"]["Enums"]["asset_class"] | null
          created_at?: string
          id?: string
          notional?: number | null
          org_id: string
          placed_by?: string | null
          price?: number | null
          qty: number
          realized_pnl?: number | null
          reject_reason?: string | null
          side: Database["public"]["Enums"]["order_side"]
          source?: Database["public"]["Enums"]["order_source"]
          status: Database["public"]["Enums"]["order_status"]
          symbol: string
        }
        Update: {
          account_id?: string
          asset_class?: Database["public"]["Enums"]["asset_class"] | null
          created_at?: string
          id?: string
          notional?: number | null
          org_id?: string
          placed_by?: string | null
          price?: number | null
          qty?: number
          realized_pnl?: number | null
          reject_reason?: string | null
          side?: Database["public"]["Enums"]["order_side"]
          source?: Database["public"]["Enums"]["order_source"]
          status?: Database["public"]["Enums"]["order_status"]
          symbol?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      positions: {
        Row: {
          account_id: string
          asset_class: Database["public"]["Enums"]["asset_class"]
          avg_price: number
          org_id: string
          qty: number
          realized_pnl: number
          symbol: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          asset_class: Database["public"]["Enums"]["asset_class"]
          avg_price?: number
          org_id: string
          qty?: number
          realized_pnl?: number
          symbol: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          asset_class?: Database["public"]["Enums"]["asset_class"]
          avg_price?: number
          org_id?: string
          qty?: number
          realized_pnl?: number
          symbol?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "positions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      risk_events: {
        Row: {
          actor: string | null
          created_at: string
          detail: NonNullable<Json>
          id: number
          kind: string
          org_id: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          kind: string
          org_id: string
        }
        Update: {
          actor?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          kind?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      risk_settings: {
        Row: {
          disabled_reason: string | null
          max_daily_loss: number
          max_order_notional: number
          max_orders_per_day: number
          max_quote_age_seconds: number
          org_id: string
          timezone: string
          trading_enabled: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          disabled_reason?: string | null
          max_daily_loss?: number
          max_order_notional?: number
          max_orders_per_day?: number
          max_quote_age_seconds?: number
          org_id: string
          timezone?: string
          trading_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          disabled_reason?: string | null
          max_daily_loss?: number
          max_order_notional?: number
          max_orders_per_day?: number
          max_quote_age_seconds?: number
          org_id?: string
          timezone?: string
          trading_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "risk_settings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      trading_accounts: {
        Row: {
          cash: number
          created_at: string
          id: string
          mode: string
          name: string
          org_id: string
          starting_cash: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cash: number
          created_at?: string
          id?: string
          mode?: string
          name?: string
          org_id: string
          starting_cash: number
          updated_at?: string
        }
        Update: {
          cash?: number
          created_at?: string
          id?: string
          mode?: string
          name?: string
          org_id?: string
          starting_cash?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trading_accounts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_events: {
        Row: {
          created_at: string
          event_type: string
          id: number
          metadata: NonNullable<Json>
          org_id: string
          quantity: number
          unit: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: never
          metadata?: NonNullable<Json>
          org_id: string
          quantity?: number
          unit?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: never
          metadata?: NonNullable<Json>
          org_id?: string
          quantity?: number
          unit?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "usage_events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      watchlist: {
        Row: {
          asset_class: Database["public"]["Enums"]["asset_class"]
          created_at: string
          id: string
          org_id: string
          symbol: string
        }
        ComputedFields: never
        Insert: {
          asset_class: Database["public"]["Enums"]["asset_class"]
          created_at?: string
          id?: string
          org_id: string
          symbol: string
        }
        Update: {
          asset_class?: Database["public"]["Enums"]["asset_class"]
          created_at?: string
          id?: string
          org_id?: string
          symbol?: string
        }
        Relationships: [
          {
            foreignKeyName: "watchlist_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invite: { Args: { p_token: string }; Returns: string }
      create_organization: {
        Args: { p_name: string; p_slug: string }
        Returns: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          slug: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "organizations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mark_trading_day: { Args: { p_org: string }; Returns: undefined }
      metric_series: {
        Args: { p_bucket?: string; p_days?: number; p_metric: string }
        Returns: {
          bucket: string
          first_value: number
          last_value: number
          max_value: number
          min_value: number
          points: number
        }[]
      }
      open_paper_account: {
        Args: { p_org: string; p_starting_cash: number }
        Returns: string
      }
      place_paper_order: {
        Args: {
          p_org: string
          p_qty: number
          p_side: Database["public"]["Enums"]["order_side"]
          p_source?: Database["public"]["Enums"]["order_source"]
          p_symbol: string
        }
        Returns: Json
      }
      record_metric: {
        Args: {
          p_key: string
          p_label: string
          p_org: string
          p_recorded_at?: string
          p_source?: string
          p_subject_id?: string
          p_subject_type?: string
          p_unit?: string
          p_value: number
        }
        Returns: string
      }
      reset_paper_account: {
        Args: { p_org: string; p_starting_cash: number }
        Returns: undefined
      }
      set_trading_enabled: {
        Args: { p_enabled: boolean; p_org: string; p_reason?: string }
        Returns: undefined
      }
      update_risk_settings: {
        Args: {
          p_max_daily_loss: number
          p_max_order_notional: number
          p_max_orders_per_day: number
          p_max_quote_age_seconds: number
          p_org: string
          p_timezone: string
        }
        Returns: undefined
      }
    }
    Enums: {
      alert_condition: "below" | "above" | "drops_by_pct" | "rises_by_pct"
      alert_recipients: "me" | "admins" | "everyone"
      asset_class: "crypto" | "forex" | "stock"
      order_side: "buy" | "sell"
      order_source: "manual" | "strategy"
      order_status: "filled" | "rejected"
      org_role: "owner" | "admin" | "member"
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
    Enums: {
      alert_condition: ["below", "above", "drops_by_pct", "rises_by_pct"],
      alert_recipients: ["me", "admins", "everyone"],
      asset_class: ["crypto", "forex", "stock"],
      order_side: ["buy", "sell"],
      order_source: ["manual", "strategy"],
      order_status: ["filled", "rejected"],
      org_role: ["owner", "admin", "member"],
    },
  },
} as const
