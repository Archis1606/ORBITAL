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
      profiles: {
        Row: {
          id: string
          user_id: string
          display_name: string
          handle: string
          discipline_focus: 'astrophotography' | 'aviation' | 'photography'
          bio: string
          location: string
          avatar_url: string | null
          cover_url: string | null
          social_twitter: string | null
          social_instagram: string | null
          social_website: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          display_name: string
          handle: string
          discipline_focus?: 'astrophotography' | 'aviation' | 'photography'
          bio?: string
          location?: string
          avatar_url?: string | null
          cover_url?: string | null
          social_twitter?: string | null
          social_instagram?: string | null
          social_website?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          display_name?: string
          handle?: string
          discipline_focus?: 'astrophotography' | 'aviation' | 'photography'
          bio?: string
          location?: string
          avatar_url?: string | null
          cover_url?: string | null
          social_twitter?: string | null
          social_instagram?: string | null
          social_website?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      photos: {
        Row: {
          id: string
          user_id: string
          title: string
          caption: string | null
          discipline: 'astrophotography' | 'aviation' | 'photography'
          category: string | null
          category_tag: string | null
          tags: string[]
          storage_path: string | null
          storage_bucket: 'photos' | 'private-photos'
          image_url: string
          thumbnail_url: string | null
          width: number
          height: number
          camera: string | null
          optics: string | null
          exposure: string | null
          captured_at: string | null
          location_name: string | null
          latitude: number | null
          longitude: number | null
          allow_location_sharing: boolean
          // Astro fields
          astro_target: string | null
          astro_telescope: string | null
          astro_mount: string | null
          astro_filters: string | null
          astro_integration: string | null
          astro_bortle: number | null
          astro_notes: string | null
          // Aviation fields
          aviation_aircraft_type: string | null
          aviation_manufacturer: string | null
          aviation_airline: string | null
          aviation_airport_code: string | null
          aviation_airport_name: string | null
          aviation_country: string | null
          aviation_registration: string | null
          aviation_conditions: string | null
          // Status & stats
          status: 'published' | 'draft' | 'private'
          license: string
          featured: boolean
          views_count: number
          likes_count: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          caption?: string | null
          discipline: 'astrophotography' | 'aviation' | 'photography'
          category?: string | null
          category_tag?: string | null
          tags?: string[]
          storage_path?: string | null
          storage_bucket?: 'photos' | 'private-photos'
          image_url: string
          thumbnail_url?: string | null
          width?: number
          height?: number
          camera?: string | null
          optics?: string | null
          exposure?: string | null
          captured_at?: string | null
          location_name?: string | null
          latitude?: number | null
          longitude?: number | null
          allow_location_sharing?: boolean
          astro_target?: string | null
          astro_telescope?: string | null
          astro_mount?: string | null
          astro_filters?: string | null
          astro_integration?: string | null
          astro_bortle?: number | null
          astro_notes?: string | null
          aviation_aircraft_type?: string | null
          aviation_manufacturer?: string | null
          aviation_airline?: string | null
          aviation_airport_code?: string | null
          aviation_airport_name?: string | null
          aviation_country?: string | null
          aviation_registration?: string | null
          aviation_conditions?: string | null
          status?: 'published' | 'draft' | 'private'
          license?: string
          featured?: boolean
          views_count?: number
          likes_count?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          caption?: string | null
          discipline?: 'astrophotography' | 'aviation' | 'photography'
          category?: string | null
          category_tag?: string | null
          tags?: string[]
          storage_path?: string | null
          storage_bucket?: 'photos' | 'private-photos'
          image_url?: string
          thumbnail_url?: string | null
          width?: number
          height?: number
          camera?: string | null
          optics?: string | null
          exposure?: string | null
          captured_at?: string | null
          location_name?: string | null
          latitude?: number | null
          longitude?: number | null
          allow_location_sharing?: boolean
          astro_target?: string | null
          astro_telescope?: string | null
          astro_mount?: string | null
          astro_filters?: string | null
          astro_integration?: string | null
          astro_bortle?: number | null
          astro_notes?: string | null
          aviation_aircraft_type?: string | null
          aviation_manufacturer?: string | null
          aviation_airline?: string | null
          aviation_airport_code?: string | null
          aviation_airport_name?: string | null
          aviation_country?: string | null
          aviation_registration?: string | null
          aviation_conditions?: string | null
          status?: 'published' | 'draft' | 'private'
          license?: string
          featured?: boolean
          views_count?: number
          likes_count?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          id: string
          user_id: string
          photo_id: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          photo_id: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          photo_id?: string
          created_at?: string
        }
        Relationships: []
      }
      collections: {
        Row: {
          id: string
          user_id: string
          title: string
          description: string | null
          discipline: 'astrophotography' | 'aviation' | 'all'
          is_private: boolean
          cover_photo_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          description?: string | null
          discipline?: 'astrophotography' | 'aviation' | 'all'
          is_private?: boolean
          cover_photo_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          description?: string | null
          discipline?: 'astrophotography' | 'aviation' | 'all'
          is_private?: boolean
          cover_photo_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      collection_photos: {
        Row: {
          collection_id: string
          photo_id: string
          sort_order: number
          created_at: string
        }
        Insert: {
          collection_id: string
          photo_id: string
          sort_order?: number
          created_at?: string
        }
        Update: {
          collection_id?: string
          photo_id?: string
          sort_order?: number
          created_at?: string
        }
        Relationships: []
      }
      follows: {
        Row: {
          follower_id: string
          following_id: string
          created_at: string
        }
        Insert: {
          follower_id: string
          following_id: string
          created_at?: string
        }
        Update: {
          follower_id?: string
          following_id?: string
          created_at?: string
        }
        Relationships: []
      }
      photo_likes: {
        Row: { user_id: string; photo_id: string; created_at: string }
        Insert: { user_id: string; photo_id: string; created_at?: string }
        Update: { user_id?: string; photo_id?: string; created_at?: string }
        Relationships: []
      }
      comments: {
        Row: {
          id: string
          photo_id: string
          user_id: string
          parent_id: string | null
          content: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          photo_id: string
          user_id: string
          parent_id?: string | null
          content: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          photo_id?: string
          user_id?: string
          parent_id?: string | null
          content?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      friend_requests: {
        Row: {
          id: string
          sender_id: string
          receiver_id: string
          status: 'pending' | 'accepted' | 'rejected' | 'cancelled'
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          sender_id: string
          receiver_id: string
          status?: 'pending' | 'accepted' | 'rejected' | 'cancelled'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          sender_id?: string
          receiver_id?: string
          status?: 'pending' | 'accepted' | 'rejected' | 'cancelled'
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      conversations: {
        Row: { id: string; created_at: string }
        Insert: { id?: string; created_at?: string }
        Update: { id?: string; created_at?: string }
        Relationships: []
      }
      conversation_members: {
        Row: { conversation_id: string; user_id: string; last_read_at: string | null; created_at: string }
        Insert: { conversation_id: string; user_id: string; last_read_at?: string | null; created_at?: string }
        Update: { conversation_id?: string; user_id?: string; last_read_at?: string | null; created_at?: string }
        Relationships: []
      }
      messages: {
        Row: {
          id: string
          conversation_id: string
          sender_id: string
          content: string
          attachment_url: string | null
          created_at: string
          read_at: string | null
        }
        Insert: {
          id?: string
          conversation_id: string
          sender_id: string
          content: string
          attachment_url?: string | null
          created_at?: string
          read_at?: string | null
        }
        Update: {
          id?: string
          conversation_id?: string
          sender_id?: string
          content?: string
          attachment_url?: string | null
          created_at?: string
          read_at?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          id: string
          recipient_id: string
          actor_id: string | null
          type: 'like' | 'comment' | 'friend_request' | 'friend_accepted' | 'message'
          reference_id: string | null
          read_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          recipient_id: string
          actor_id?: string | null
          type: 'like' | 'comment' | 'friend_request' | 'friend_accepted' | 'message'
          reference_id?: string | null
          read_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          recipient_id?: string
          actor_id?: string | null
          type?: 'like' | 'comment' | 'friend_request' | 'friend_accepted' | 'message'
          reference_id?: string | null
          read_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      start_conversation: { Args: { other_user: string }; Returns: string }
    }
  }
}
