// ⚠️ 자동으로 만든 파일입니다. 직접 고치지 마세요.
//
// Supabase 데이터베이스의 표·함수 모양을 TypeScript 타입으로 옮긴 것입니다. (로드맵 Task 006-6, 2026-11-26)
// 데이터베이스를 바꾸면(supabase/migrations에 새 파일 추가) 이 파일도 다시 만들어야 합니다.
//  - 다시 만드는 방법: Supabase MCP의 generate_typescript_types 결과를 이 파일에 그대로 붙여 넣기
//
// 💡 쓰는 방법 (Task 007에서 Supabase 연결 코드를 만들 때):
//    createClient<Database>(주소, 키) 처럼 넘기면, supabase.from("letters") 같은 코드에서
//    칸 이름을 잘못 쓰면 빨간 줄로 알려 줍니다.
// 💡 손으로 쓴 타입은 types/domain.ts에 있습니다. (kind가 "friends" | "couple"처럼 더 좁게 적혀 있음)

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
      contact_messages: {
        Row: {
          category: string
          client_hash: string
          created_at: string
          id: string
          locale: string
          message: string
          reply_email: string | null
          user_id: string | null
        }
        Insert: {
          category: string
          client_hash: string
          created_at?: string
          id?: string
          locale?: string
          message: string
          reply_email?: string | null
          user_id?: string | null
        }
        Update: {
          category?: string
          client_hash?: string
          created_at?: string
          id?: string
          locale?: string
          message?: string
          reply_email?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      couple_answers: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          question_no: number
          unlock_at: string
          village_id: string
        }
        Insert: {
          author_id: string
          content: string
          created_at?: string
          id?: string
          question_no: number
          unlock_at: string
          village_id: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          question_no?: number
          unlock_at?: string
          village_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_answers_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "couple_answers_village_id_fkey"
            columns: ["village_id"]
            isOneToOne: false
            referencedRelation: "villages"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_letters: {
        Row: {
          client_hash: string
          content: string
          created_at: string
          id: string
          paper: string
          recipient_id: string
          sender_name: string
          village_id: string
        }
        Insert: {
          client_hash: string
          content: string
          created_at?: string
          id?: string
          paper?: string
          recipient_id: string
          sender_name: string
          village_id: string
        }
        Update: {
          client_hash?: string
          content?: string
          created_at?: string
          id?: string
          paper?: string
          recipient_id?: string
          sender_name?: string
          village_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_letters_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_letters_village_id_fkey"
            columns: ["village_id"]
            isOneToOne: false
            referencedRelation: "villages"
            referencedColumns: ["id"]
          },
        ]
      }
      letters: {
        Row: {
          content: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          opened_at: string | null
          paper: string
          recipient_id: string
          sender_id: string
          unlock_at: string
          village_id: string
        }
        Insert: {
          content: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          opened_at?: string | null
          paper?: string
          recipient_id: string
          sender_id: string
          unlock_at: string
          village_id: string
        }
        Update: {
          content?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          opened_at?: string | null
          paper?: string
          recipient_id?: string
          sender_id?: string
          unlock_at?: string
          village_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "letters_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "letters_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "letters_village_id_fkey"
            columns: ["village_id"]
            isOneToOne: false
            referencedRelation: "villages"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_logs: {
        Row: {
          id: string
          kind: string
          level: number | null
          sent_at: string
          user_id: string
          village_id: string
        }
        Insert: {
          id?: string
          kind: string
          level?: number | null
          sent_at?: string
          user_id: string
          village_id: string
        }
        Update: {
          id?: string
          kind?: string
          level?: number | null
          sent_at?: string
          user_id?: string
          village_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_logs_village_id_fkey"
            columns: ["village_id"]
            isOneToOne: false
            referencedRelation: "villages"
            referencedColumns: ["id"]
          },
        ]
      }
      purchases: {
        Row: {
          amount: number | null
          created_at: string
          currency: string | null
          id: string
          product: string
          stripe_session_id: string
          user_id: string
        }
        Insert: {
          amount?: number | null
          created_at?: string
          currency?: string | null
          id?: string
          product: string
          stripe_session_id: string
          user_id: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          currency?: string | null
          id?: string
          product?: string
          stripe_session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      residents: {
        Row: {
          character_parts: Json | null
          id: string
          joined_at: string
          nickname: string | null
          user_id: string
          village_id: string
        }
        Insert: {
          character_parts?: Json | null
          id?: string
          joined_at?: string
          nickname?: string | null
          user_id: string
          village_id: string
        }
        Update: {
          character_parts?: Json | null
          id?: string
          joined_at?: string
          nickname?: string | null
          user_id?: string
          village_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "residents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "residents_village_id_fkey"
            columns: ["village_id"]
            isOneToOne: false
            referencedRelation: "villages"
            referencedColumns: ["id"]
          },
        ]
      }
      story_links: {
        Row: {
          code: string
          created_at: string
          user_id: string
          village_id: string
        }
        Insert: {
          code: string
          created_at?: string
          user_id: string
          village_id: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
          village_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_links_village_id_fkey"
            columns: ["village_id"]
            isOneToOne: false
            referencedRelation: "villages"
            referencedColumns: ["id"]
          },
        ]
      }
      story_share_events: {
        Row: {
          created_at: string
          id: string
          kind: string | null
          user_id: string
          village_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind?: string | null
          user_id: string
          village_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
          village_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_share_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_share_events_village_id_fkey"
            columns: ["village_id"]
            isOneToOne: false
            referencedRelation: "villages"
            referencedColumns: ["id"]
          },
        ]
      }
      user_secrets: {
        Row: {
          kakao_message_token: string | null
          user_id: string
        }
        Insert: {
          kakao_message_token?: string | null
          user_id: string
        }
        Update: {
          kakao_message_token?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_secrets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          auth_provider: string
          created_at: string
          id: string
          line_notify_id: string | null
          name: string
          provider_user_id: string
          signup_invite_code: string | null
          signup_via: string | null
          signup_via_estimated: boolean
        }
        Insert: {
          auth_provider: string
          created_at?: string
          id: string
          line_notify_id?: string | null
          name: string
          provider_user_id: string
          signup_invite_code?: string | null
          signup_via?: string | null
          signup_via_estimated?: boolean
        }
        Update: {
          auth_provider?: string
          created_at?: string
          id?: string
          line_notify_id?: string | null
          name?: string
          provider_user_id?: string
          signup_invite_code?: string | null
          signup_via?: string | null
          signup_via_estimated?: boolean
        }
        Relationships: []
      }
      villages: {
        Row: {
          capacity: number
          couple_questions: number[] | null
          created_at: string
          created_by: string
          id: string
          invite_code: string
          kind: string
          max_decor_level: number
          name: string
          name_changed_by: string | null
          photo_save_count: number
          star_attached_at: string | null
        }
        Insert: {
          capacity: number
          couple_questions?: number[] | null
          created_at?: string
          created_by: string
          id?: string
          invite_code: string
          kind: string
          max_decor_level?: number
          name: string
          name_changed_by?: string | null
          photo_save_count?: number
          star_attached_at?: string | null
        }
        Update: {
          capacity?: number
          couple_questions?: number[] | null
          created_at?: string
          created_by?: string
          id?: string
          invite_code?: string
          kind?: string
          max_decor_level?: number
          name?: string
          name_changed_by?: string | null
          photo_save_count?: number
          star_attached_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "villages_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "villages_name_changed_by_fkey"
            columns: ["name_changed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_village: {
        Args: { p_capacity?: number; p_kind: string; p_name: string }
        Returns: {
          capacity: number
          couple_questions: number[] | null
          created_at: string
          created_by: string
          id: string
          invite_code: string
          kind: string
          max_decor_level: number
          name: string
          name_changed_by: string | null
          photo_save_count: number
          star_attached_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "villages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_letter: { Args: { p_letter: string }; Returns: undefined }
      guest_house_levels: {
        Args: { p_village: string }
        Returns: {
          level: number
          user_id: string
        }[]
      }
      join_village: { Args: { p_code: string }; Returns: string }
      letter_unlock_time: { Args: never; Returns: string }
      mark_letter_opened: { Args: { p_letter: string }; Returns: undefined }
      my_guest_letters: {
        Args: { p_village: string }
        Returns: {
          content: string
          created_at: string
          id: string
          paper: string
          sender_name: string
        }[]
      }
      my_house_letter_count: { Args: { p_village: string }; Returns: number }
      my_story_code: { Args: { p_village: string }; Returns: string }
      my_villages: {
        Args: never
        Returns: {
          capacity: number
          done_count: number
          id: string
          joined_at: string
          kind: string
          my_nickname: string
          name: string
          resident_count: number
        }[]
      }
      send_guest_letter: {
        Args: {
          p_client_hash: string
          p_code: string
          p_content: string
          p_paper: string
          p_sender_name: string
        }
        Returns: number
      }
      submit_contact_message: {
        Args: {
          p_category: string
          p_client_hash: string
          p_locale: string
          p_message: string
          p_reply_email: string | null
          p_user_id: string | null
        }
        Returns: string
      }
      set_ornament_design: {
        Args: { p_color: string; p_kind: string; p_pick2: number; p_pick3: number; p_pick4: number; p_slot: number; p_village: string }
        Returns: undefined
      }
      received_letters_locked: {
        Args: { p_village: string }
        Returns: {
          created_at: string
          id: string
        }[]
      }
      story_target: {
        Args: { p_code: string }
        Returns: {
          closed: boolean
          kind: string
          level: number
          recipient_name: string
        }[]
      }
      village_name_by_invite: {
        Args: { p_code: string }
        Returns: {
          kind: string
          name: string
        }[]
      }
      village_ornaments: {
        Args: { p_village: string }
        Returns: {
          color: string
          kind: string
          pick2: number
          pick3: number
          pick4: number
          slot: number
        }[]
      }
      record_invite_share: {
        Args: { p_kind: string; p_village: string }
        Returns: undefined
      }
      record_invite_step: {
        Args: { p_step: string; p_village: string }
        Returns: undefined
      }
      record_invite_guest_step: {
        Args: { p_code: string; p_step: string; p_visitor: string }
        Returns: undefined
      }
      redeem_promo_code: {
        Args: { p_code: string }
        Returns: string
      }
      record_invite_landing: {
        Args: { p_code: string; p_visitor: string }
        Returns: undefined
      }
      record_start_step: {
        Args: { p_step: string; p_detail: string; p_visitor: string }
        Returns: undefined
      }
      record_story_share: {
        Args: { p_kind?: string; p_village: string }
        Returns: undefined
      }
      record_story_view: {
        Args: { p_code: string; p_visitor: string }
        Returns: undefined
      }
      delete_village: { Args: { p_village: string }; Returns: undefined }
      prepare_account_deletion: { Args: { p_user: string }; Returns: undefined }
      rename_village: {
        Args: { p_name: string; p_village: string }
        Returns: string
      }
      set_village_capacity: {
        Args: { p_capacity: number; p_village: string }
        Returns: number
      }
      village_progress: {
        Args: { p_village: string }
        Returns: {
          capacity: number
          done_count: number
          resident_count: number
        }[]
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
