// Supabase database types generated from schema
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      wedding_events: {
        Row: {
          id: string
          name: string
          date: string
          code: string
          created_at: string
          updated_at: string
          settings: Json
          is_active: boolean
          max_guests: number | null
          venue: string | null
          couple_names: string | null
          hashtag: string | null
          theme_id: string | null
        }
        Insert: {
          id?: string
          name: string
          date: string
          code: string
          created_at?: string
          updated_at?: string
          settings?: Json
          is_active?: boolean
          max_guests?: number | null
          venue?: string | null
          couple_names?: string | null
          hashtag?: string | null
          theme_id?: string | null
        }
        Update: {
          id?: string
          name?: string
          date?: string
          code?: string
          created_at?: string
          updated_at?: string
          settings?: Json
          is_active?: boolean
          max_guests?: number | null
          venue?: string | null
          couple_names?: string | null
          hashtag?: string | null
          theme_id?: string | null
        }
      }
      wedding_photos: {
        Row: {
          id: string
          event_id: string
          session_id: string
          filename: string
          original_filename: string
          file_path: string
          thumbnail_path: string | null
          metadata: Json
          effects_applied: Json | null
          created_at: string
          file_size: number
          mime_type: string
          width: number | null
          height: number | null
          processing_status: 'pending' | 'processing' | 'completed' | 'failed'
          guest_info: Json | null
        }
        Insert: {
          id?: string
          event_id: string
          session_id: string
          filename: string
          original_filename: string
          file_path: string
          thumbnail_path?: string | null
          metadata?: Json
          effects_applied?: Json | null
          created_at?: string
          file_size: number
          mime_type: string
          width?: number | null
          height?: number | null
          processing_status?: 'pending' | 'processing' | 'completed' | 'failed'
          guest_info?: Json | null
        }
        Update: {
          id?: string
          event_id?: string
          session_id?: string
          filename?: string
          original_filename?: string
          file_path?: string
          thumbnail_path?: string | null
          metadata?: Json
          effects_applied?: Json | null
          created_at?: string
          file_size?: number
          mime_type?: string
          width?: number | null
          height?: number | null
          processing_status?: 'pending' | 'processing' | 'completed' | 'failed'
          guest_info?: Json | null
        }
      }
      guest_sessions: {
        Row: {
          id: string
          event_id: string
          session_token: string
          guest_names: string[] | null
          device_info: Json | null
          created_at: string
          last_activity: string
          photo_count: number
          is_active: boolean
        }
        Insert: {
          id?: string
          event_id: string
          session_token: string
          guest_names?: string[] | null
          device_info?: Json | null
          created_at?: string
          last_activity?: string
          photo_count?: number
          is_active?: boolean
        }
        Update: {
          id?: string
          event_id?: string
          session_token?: string
          guest_names?: string[] | null
          device_info?: Json | null
          created_at?: string
          last_activity?: string
          photo_count?: number
          is_active?: boolean
        }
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