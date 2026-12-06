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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      audio_comparisons: {
        Row: {
          baseline_end: number
          baseline_name: string
          baseline_path: string
          baseline_start: number
          created_at: string
          id: string
          performance_end: number
          performance_name: string
          performance_path: string
          performance_start: number
          result: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          baseline_end: number
          baseline_name: string
          baseline_path: string
          baseline_start: number
          created_at?: string
          id?: string
          performance_end: number
          performance_name: string
          performance_path: string
          performance_start: number
          result: NonNullable<Json>
          user_id: string
        }
        Update: {
          baseline_end?: number
          baseline_name?: string
          baseline_path?: string
          baseline_start?: number
          created_at?: string
          id?: string
          performance_end?: number
          performance_name?: string
          performance_path?: string
          performance_start?: number
          result?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      ear_training_progress: {
        Row: {
          attempts: number
          correct: number
          created_at: string
          exercise: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          correct?: number
          created_at?: string
          exercise: string
          id?: string
          user_id: string
        }
        Update: {
          attempts?: number
          correct?: number
          created_at?: string
          exercise?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      piece_skills: {
        Row: {
          emphasis: number
          note: string
          piece_id: string
          skill_id: string
        }
        ComputedFields: never
        Insert: {
          emphasis: number
          note: string
          piece_id: string
          skill_id: string
        }
        Update: {
          emphasis?: number
          note?: string
          piece_id?: string
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "piece_skills_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "pieces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "piece_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      pieces: {
        Row: {
          composer: string
          created_at: string
          default_tempo: number
          difficulty: string
          difficulty_rating: number
          genre: string
          id: string
          key_signature: string
          license: string
          musicxml_status: string
          musicxml_url: string | null
          source_url: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          composer: string
          created_at?: string
          default_tempo?: number
          difficulty: string
          difficulty_rating?: number
          genre: string
          id?: string
          key_signature: string
          license: string
          musicxml_status?: string
          musicxml_url?: string | null
          source_url?: string | null
          title: string
        }
        Update: {
          composer?: string
          created_at?: string
          default_tempo?: number
          difficulty?: string
          difficulty_rating?: number
          genre?: string
          id?: string
          key_signature?: string
          license?: string
          musicxml_status?: string
          musicxml_url?: string | null
          source_url?: string | null
          title?: string
        }
        Relationships: []
      }
      player_ratings: {
        Row: {
          baseline: number
          deviation: number
          moved_on: string
          moved_today: number
          rating: number
          scored_ceiling: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          baseline: number
          deviation: number
          moved_on?: string
          moved_today?: number
          rating: number
          scored_ceiling?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          baseline?: number
          deviation?: number
          moved_on?: string
          moved_today?: number
          rating?: number
          scored_ceiling?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      practice_plans: {
        Row: {
          created_at: string
          id: string
          plan: NonNullable<Json>
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          plan: NonNullable<Json>
          user_id: string
          week_start?: string
        }
        Update: {
          created_at?: string
          id?: string
          plan?: NonNullable<Json>
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      practice_sessions: {
        Row: {
          completed_items: NonNullable<Json>
          created_at: string
          day_index: number
          hard_note: string | null
          id: string
          minutes: number
          plan_id: string | null
          session_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_items?: NonNullable<Json>
          created_at?: string
          day_index: number
          hard_note?: string | null
          id?: string
          minutes?: number
          plan_id?: string | null
          session_date?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_items?: NonNullable<Json>
          created_at?: string
          day_index?: number
          hard_note?: string | null
          id?: string
          minutes?: number
          plan_id?: string | null
          session_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_sessions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "practice_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          daily_minutes: number | null
          display_name: string | null
          genre: string | null
          goal: string | null
          id: string
          input_method: string | null
          onboarded: boolean
          proficiency: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_minutes?: number | null
          display_name?: string | null
          genre?: string | null
          goal?: string | null
          id: string
          input_method?: string | null
          onboarded?: boolean
          proficiency?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          daily_minutes?: number | null
          display_name?: string | null
          genre?: string | null
          goal?: string | null
          id?: string
          input_method?: string | null
          onboarded?: boolean
          proficiency?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      rating_events: {
        Row: {
          created_at: string
          deviation_after: number
          evidence_key: string
          exercise_id: string | null
          id: string
          kind: string
          label: string | null
          outcome: number
          piece_id: string | null
          rating_after: number
          rating_before: number
          target_difficulty: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deviation_after: number
          evidence_key: string
          exercise_id?: string | null
          id?: string
          kind: string
          label?: string | null
          outcome: number
          piece_id?: string | null
          rating_after: number
          rating_before: number
          target_difficulty: number
          user_id: string
        }
        Update: {
          created_at?: string
          deviation_after?: number
          evidence_key?: string
          exercise_id?: string | null
          id?: string
          kind?: string
          label?: string | null
          outcome?: number
          piece_id?: string | null
          rating_after?: number
          rating_before?: number
          target_difficulty?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rating_events_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      scores: {
        Row: {
          accuracy: number | null
          correct_notes: number | null
          created_at: string
          exercise: string | null
          extra_notes: number | null
          id: string
          missed_notes: number | null
          piece_id: string | null
          scoring_method: string | null
          tempo: number | null
          timing_ms: number | null
          total_notes: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy?: number | null
          correct_notes?: number | null
          created_at?: string
          exercise?: string | null
          extra_notes?: number | null
          id?: string
          missed_notes?: number | null
          piece_id?: string | null
          scoring_method?: string | null
          tempo?: number | null
          timing_ms?: number | null
          total_notes?: number | null
          user_id: string
        }
        Update: {
          accuracy?: number | null
          correct_notes?: number | null
          created_at?: string
          exercise?: string | null
          extra_notes?: number | null
          id?: string
          missed_notes?: number | null
          piece_id?: string | null
          scoring_method?: string | null
          tempo?: number | null
          timing_ms?: number | null
          total_notes?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scores_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      skills: {
        Row: {
          category: string
          description: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          category: string
          description: string
          id: string
          name: string
        }
        Update: {
          category?: string
          description?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      theory_progress: {
        Row: {
          completed: boolean
          created_at: string
          id: string
          topic: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          id?: string
          topic: string
          user_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          id?: string
          topic?: string
          user_id?: string
        }
        Relationships: []
      }
      user_piece_skills: {
        Row: {
          emphasis: number
          note: string
          skill_id: string
          user_id: string
          user_piece_id: string
        }
        ComputedFields: never
        Insert: {
          emphasis: number
          note: string
          skill_id: string
          user_id: string
          user_piece_id: string
        }
        Update: {
          emphasis?: number
          note?: string
          skill_id?: string
          user_id?: string
          user_piece_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_piece_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_piece_skills_user_piece_id_fkey"
            columns: ["user_piece_id"]
            isOneToOne: false
            referencedRelation: "user_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_pieces: {
        Row: {
          composer: string | null
          created_at: string
          difficulty_rating: number | null
          file_path: string | null
          genre: string | null
          id: string
          musicxml_content: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          composer?: string | null
          created_at?: string
          difficulty_rating?: number | null
          file_path?: string | null
          genre?: string | null
          id?: string
          musicxml_content?: string | null
          title: string
          user_id: string
        }
        Update: {
          composer?: string | null
          created_at?: string
          difficulty_rating?: number | null
          file_path?: string | null
          genre?: string | null
          id?: string
          musicxml_content?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      user_skill_events: {
        Row: {
          created_at: string
          evidence_key: string
          level_after: number
          level_before: number
          skill_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evidence_key: string
          level_after: number
          level_before: number
          skill_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          evidence_key?: string
          level_after?: number
          level_before?: number
          skill_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_skill_events_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      user_skills: {
        Row: {
          level: number
          skill_id: string
          source: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          level: number
          skill_id: string
          source: string
          updated_at?: string
          user_id: string
        }
        Update: {
          level?: number
          skill_id?: string
          source?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
