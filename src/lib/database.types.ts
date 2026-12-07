export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      applications: {
        Row: {
          ai_open_questions: string[]
          ai_recommendation: string | null
          ai_strengths: string[]
          ai_summary: string | null
          client_id: string
          consent_given_at: string
          consent_version: string
          created_at: string
          earliest_start: string
          email: string
          employment_type: string
          experience_years: number
          first_name: string
          has_drivers_license: boolean
          has_nursing_exam: boolean
          id: string
          job_group: string
          job_id: string
          last_name: string
          message: string | null
          phone: string
          score: number | null
          scored_at: string | null
          scored_by: string | null
          scoring_status: string
          status: string
          updated_at: string
        }
        Insert: {
          ai_open_questions?: string[]
          ai_recommendation?: string | null
          ai_strengths?: string[]
          ai_summary?: string | null
          client_id: string
          consent_given_at: string
          consent_version: string
          created_at?: string
          earliest_start: string
          email: string
          employment_type: string
          experience_years: number
          first_name: string
          has_drivers_license: boolean
          has_nursing_exam: boolean
          id?: string
          job_group: string
          job_id: string
          last_name: string
          message?: string | null
          phone: string
          score?: number | null
          scored_at?: string | null
          scored_by?: string | null
          scoring_status?: string
          status?: string
          updated_at?: string
        }
        Update: {
          ai_open_questions?: string[]
          ai_recommendation?: string | null
          ai_strengths?: string[]
          ai_summary?: string | null
          client_id?: string
          consent_given_at?: string
          consent_version?: string
          created_at?: string
          earliest_start?: string
          email?: string
          employment_type?: string
          experience_years?: number
          first_name?: string
          has_drivers_license?: boolean
          has_nursing_exam?: boolean
          id?: string
          job_group?: string
          job_id?: string
          last_name?: string
          message?: string | null
          phone?: string
          score?: number | null
          scored_at?: string | null
          scored_by?: string | null
          scoring_status?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_job_id_client_id_fkey"
            columns: ["job_id", "client_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id", "client_id"]
          },
        ]
      }
      clients: {
        Row: {
          city: string
          created_at: string
          id: string
          name: string
          notification_email: string | null
          type: string
        }
        Insert: {
          city: string
          created_at?: string
          id?: string
          name: string
          notification_email?: string | null
          type: string
        }
        Update: {
          city?: string
          created_at?: string
          id?: string
          name?: string
          notification_email?: string | null
          type?: string
        }
        Relationships: []
      }
      jobs: {
        Row: {
          city: string
          client_id: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          job_group: string
          requirements: string
          title: string
        }
        Insert: {
          city: string
          client_id: string
          created_at?: string
          description: string
          id?: string
          is_active?: boolean
          job_group: string
          requirements: string
          title: string
        }
        Update: {
          city?: string
          client_id?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          job_group?: string
          requirements?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          category: string
          city: string
          dedupe_key: string | null
          employer_name: string
          first_seen_at: string
          id: string
          last_seen_at: string
          need_score: number | null
          open_positions: number
          reasoning: string | null
          region: string | null
          source: string
        }
        Insert: {
          category?: string
          city?: string
          dedupe_key?: string | null
          employer_name: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          need_score?: number | null
          open_positions: number
          reasoning?: string | null
          region?: string | null
          source: string
        }
        Update: {
          category?: string
          city?: string
          dedupe_key?: string | null
          employer_name?: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          need_score?: number | null
          open_positions?: number
          reasoning?: string | null
          region?: string | null
          source?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          application_id: string
          body: string
          channel: string
          client_id: string
          created_at: string
          created_by: string | null
          direction: string
          id: string
        }
        Insert: {
          application_id: string
          body: string
          channel: string
          client_id: string
          created_at?: string
          created_by?: string | null
          direction?: string
          id?: string
        }
        Update: {
          application_id?: string
          body?: string
          channel?: string
          client_id?: string
          created_at?: string
          created_by?: string | null
          direction?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_application_id_client_id_fkey"
            columns: ["application_id", "client_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id", "client_id"]
          },
        ]
      }
      profiles: {
        Row: {
          client_id: string | null
          created_at: string
          full_name: string
          id: string
          role: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          full_name: string
          id: string
          role?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          full_name?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_events: {
        Row: {
          bucket: string
          created_at: string
          id: number
        }
        Insert: {
          bucket: string
          created_at?: string
          id?: never
        }
        Update: {
          bucket?: string
          created_at?: string
          id?: never
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      log_contact: {
        Args: { p_application_id: string; p_body: string; p_channel: string }
        Returns: {
          application_id: string
          body: string
          channel: string
          client_id: string
          created_at: string
          created_by: string | null
          direction: string
          id: string
        }
        SetofOptions: {
          from: "*"
          to: "messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_rate_limit_event: {
        Args: {
          p_bucket: string
          p_max_global_per_day?: number
          p_max_per_bucket?: number
          p_window?: string
        }
        Returns: boolean
      }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

