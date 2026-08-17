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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      achievement_unlocks: {
        Row: {
          code: string
          unlocked_at: string
          user_id: string
        }
        Insert: {
          code: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          code?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "achievement_unlocks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      authors: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          id: string
          is_featured: boolean
          name: string
          poster_url: string | null
          role: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          id?: string
          is_featured?: boolean
          name: string
          poster_url?: string | null
          role?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          id?: string
          is_featured?: boolean
          name?: string
          poster_url?: string | null
          role?: string | null
        }
        Relationships: []
      }
      blog_posts: {
        Row: {
          author_id: string
          body: string
          comment_count: number
          created_at: string
          credited_author_id: string | null
          excerpt: string | null
          id: string
          published_at: string | null
          slug: string
          thumbnail_url: string | null
          title: string
        }
        Insert: {
          author_id: string
          body: string
          comment_count?: number
          created_at?: string
          credited_author_id?: string | null
          excerpt?: string | null
          id?: string
          published_at?: string | null
          slug: string
          thumbnail_url?: string | null
          title: string
        }
        Update: {
          author_id?: string
          body?: string
          comment_count?: number
          created_at?: string
          credited_author_id?: string | null
          excerpt?: string | null
          id?: string
          published_at?: string | null
          slug?: string
          thumbnail_url?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_posts_credited_author_id_fkey"
            columns: ["credited_author_id"]
            isOneToOne: false
            referencedRelation: "authors"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_flags: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          reason: string
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
        }
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          reason: string
          reporter_id: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comment_flags_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_flags_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_flags_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_upvotes: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          comment_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_upvotes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_upvotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          client_ref_id: string | null
          comment_type: Database["public"]["Enums"]["comment_type"]
          created_at: string
          deleted_at: string | null
          depth: number
          id: string
          image_url: string | null
          is_accepted_answer: boolean
          parent_id: string | null
          reply_count: number
          target_id: string
          target_type: Database["public"]["Enums"]["comment_target_type"]
          updated_at: string
          upvotes: number
        }
        Insert: {
          author_id: string
          body: string
          client_ref_id?: string | null
          comment_type?: Database["public"]["Enums"]["comment_type"]
          created_at?: string
          deleted_at?: string | null
          depth?: number
          id?: string
          image_url?: string | null
          is_accepted_answer?: boolean
          parent_id?: string | null
          reply_count?: number
          target_id: string
          target_type: Database["public"]["Enums"]["comment_target_type"]
          updated_at?: string
          upvotes?: number
        }
        Update: {
          author_id?: string
          body?: string
          client_ref_id?: string | null
          comment_type?: Database["public"]["Enums"]["comment_type"]
          created_at?: string
          deleted_at?: string | null
          depth?: number
          id?: string
          image_url?: string | null
          is_accepted_answer?: boolean
          parent_id?: string | null
          reply_count?: number
          target_id?: string
          target_type?: Database["public"]["Enums"]["comment_target_type"]
          updated_at?: string
          upvotes?: number
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          sender_hash: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          sender_hash: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          sender_hash?: string
        }
        Relationships: []
      }
      event_feedback: {
        Row: {
          comment: string | null
          created_at: string
          event_id: string
          id: string
          is_hidden: boolean
          rating: number
          updated_at: string
          user_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          event_id: string
          id?: string
          is_hidden?: boolean
          rating: number
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          event_id?: string
          id?: string
          is_hidden?: boolean
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_feedback_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_question_stars: {
        Row: {
          created_at: string
          event_id: string
          registration_id: string
          starred_by: string | null
        }
        Insert: {
          created_at?: string
          // Relaxed by hand (npm run types:patch). NOT NULL but filled by the event_question_stars_fill_event trigger, so callers must not send it.
          event_id?: string
          registration_id: string
          starred_by?: string | null
        }
        Update: {
          created_at?: string
          event_id?: string
          registration_id?: string
          starred_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_question_stars_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_question_stars_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_question_stars_starred_by_fkey"
            columns: ["starred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_registrations: {
        Row: {
          attendance: Database["public"]["Enums"]["event_attendance"]
          college: string | null
          confirmation_email_sent_at: string | null
          created_at: string
          email: string | null
          event_id: string
          full_name: string
          id: string
          note: string | null
          payment_status: Database["public"]["Enums"]["event_payment_status"]
          phone: string | null
          review_email_sent_at: string | null
          user_id: string
        }
        Insert: {
          attendance?: Database["public"]["Enums"]["event_attendance"]
          college?: string | null
          confirmation_email_sent_at?: string | null
          created_at?: string
          email?: string | null
          event_id: string
          full_name: string
          id?: string
          note?: string | null
          payment_status?: Database["public"]["Enums"]["event_payment_status"]
          phone?: string | null
          review_email_sent_at?: string | null
          user_id: string
        }
        Update: {
          attendance?: Database["public"]["Enums"]["event_attendance"]
          college?: string | null
          confirmation_email_sent_at?: string | null
          created_at?: string
          email?: string | null
          event_id?: string
          full_name?: string
          id?: string
          note?: string | null
          payment_status?: Database["public"]["Enums"]["event_payment_status"]
          phone?: string | null
          review_email_sent_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          banner_url: string | null
          capacity: number | null
          created_at: string
          created_by: string
          description: string | null
          ends_at: string | null
          exam_category_id: string | null
          feedback_count: number
          host_author_id: string | null
          id: string
          is_featured: boolean
          is_online: boolean
          online_url: string | null
          payment_instructions: string | null
          poster_url: string | null
          price: number | null
          rating_sum: number
          registration_closes_at: string | null
          registration_count: number
          registration_opens_at: string | null
          slug: string
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          summary: string | null
          title: string
          updated_at: string
          venue: string | null
        }
        Insert: {
          banner_url?: string | null
          capacity?: number | null
          created_at?: string
          created_by: string
          description?: string | null
          ends_at?: string | null
          exam_category_id?: string | null
          feedback_count?: number
          host_author_id?: string | null
          id?: string
          is_featured?: boolean
          is_online?: boolean
          online_url?: string | null
          payment_instructions?: string | null
          poster_url?: string | null
          price?: number | null
          rating_sum?: number
          registration_closes_at?: string | null
          registration_count?: number
          registration_opens_at?: string | null
          slug: string
          starts_at: string
          status?: Database["public"]["Enums"]["event_status"]
          summary?: string | null
          title: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          banner_url?: string | null
          capacity?: number | null
          created_at?: string
          created_by?: string
          description?: string | null
          ends_at?: string | null
          exam_category_id?: string | null
          feedback_count?: number
          host_author_id?: string | null
          id?: string
          is_featured?: boolean
          is_online?: boolean
          online_url?: string | null
          payment_instructions?: string | null
          poster_url?: string | null
          price?: number | null
          rating_sum?: number
          registration_closes_at?: string | null
          registration_count?: number
          registration_opens_at?: string | null
          slug?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["event_status"]
          summary?: string | null
          title?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_exam_category_id_fkey"
            columns: ["exam_category_id"]
            isOneToOne: false
            referencedRelation: "exam_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_host_author_id_fkey"
            columns: ["host_author_id"]
            isOneToOne: false
            referencedRelation: "authors"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_categories: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      flashcards: {
        Row: {
          created_at: string
          due_at: string
          ease: number
          id: string
          interval_days: number
          lapses: number
          question_id: string
          reps: number
          user_id: string
        }
        Insert: {
          created_at?: string
          due_at?: string
          ease?: number
          id?: string
          interval_days?: number
          lapses?: number
          question_id: string
          reps?: number
          user_id: string
        }
        Update: {
          created_at?: string
          due_at?: string
          ease?: number
          id?: string
          interval_days?: number
          lapses?: number
          question_id?: string
          reps?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flashcards_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flashcards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_answers: {
        Row: {
          answered_at: string
          chosen_index: number
          elapsed_ms: number
          is_correct: boolean
          points: number
          question_index: number
          quiz_id: string
          user_id: string
        }
        Insert: {
          answered_at?: string
          chosen_index: number
          elapsed_ms: number
          is_correct: boolean
          points: number
          question_index: number
          quiz_id: string
          user_id: string
        }
        Update: {
          answered_at?: string
          chosen_index?: number
          elapsed_ms?: number
          is_correct?: boolean
          points?: number
          question_index?: number
          quiz_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_answers_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "live_quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_answers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_participants: {
        Row: {
          correct: number
          joined_at: string
          quiz_id: string
          score: number
          user_id: string
        }
        Insert: {
          correct?: number
          joined_at?: string
          quiz_id: string
          score?: number
          user_id: string
        }
        Update: {
          correct?: number
          joined_at?: string
          quiz_id?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_participants_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "live_quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_quizzes: {
        Row: {
          code: string
          created_at: string
          current_index: number
          exam_category_id: string | null
          host_id: string
          id: string
          question_ids: string[]
          question_started_at: string | null
          seconds_per_question: number
          starts_at: string | null
          status: Database["public"]["Enums"]["live_quiz_status"]
          subject_ids: string[] | null
          title: string
        }
        Insert: {
          code: string
          created_at?: string
          current_index?: number
          exam_category_id?: string | null
          host_id: string
          id?: string
          question_ids: string[]
          question_started_at?: string | null
          seconds_per_question?: number
          starts_at?: string | null
          status?: Database["public"]["Enums"]["live_quiz_status"]
          subject_ids?: string[] | null
          title: string
        }
        Update: {
          code?: string
          created_at?: string
          current_index?: number
          exam_category_id?: string | null
          host_id?: string
          id?: string
          question_ids?: string[]
          question_started_at?: string | null
          seconds_per_question?: number
          starts_at?: string | null
          status?: Database["public"]["Enums"]["live_quiz_status"]
          subject_ids?: string[] | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_quizzes_exam_category_id_fkey"
            columns: ["exam_category_id"]
            isOneToOne: false
            referencedRelation: "exam_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_quizzes_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      material_likes: {
        Row: {
          created_at: string
          material_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          material_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          material_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_likes_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          comment_count: number
          content_text: string | null
          created_at: string
          created_by: string
          credited_author_id: string | null
          description: string | null
          exam_category_id: string | null
          external_url: string | null
          id: string
          is_paid: boolean
          like_count: number
          material_type: Database["public"]["Enums"]["material_type"]
          price: number | null
          status: Database["public"]["Enums"]["material_status"]
          storage_path: string | null
          subject_id: string | null
          thumbnail_url: string | null
          title: string
          updated_at: string
          year_applicable: number | null
        }
        Insert: {
          comment_count?: number
          content_text?: string | null
          created_at?: string
          created_by: string
          credited_author_id?: string | null
          description?: string | null
          exam_category_id?: string | null
          external_url?: string | null
          id?: string
          is_paid?: boolean
          like_count?: number
          material_type: Database["public"]["Enums"]["material_type"]
          price?: number | null
          status?: Database["public"]["Enums"]["material_status"]
          storage_path?: string | null
          subject_id?: string | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          year_applicable?: number | null
        }
        Update: {
          comment_count?: number
          content_text?: string | null
          created_at?: string
          created_by?: string
          credited_author_id?: string | null
          description?: string | null
          exam_category_id?: string | null
          external_url?: string | null
          id?: string
          is_paid?: boolean
          like_count?: number
          material_type?: Database["public"]["Enums"]["material_type"]
          price?: number | null
          status?: Database["public"]["Enums"]["material_status"]
          storage_path?: string | null
          subject_id?: string | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          year_applicable?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "materials_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_credited_author_id_fkey"
            columns: ["credited_author_id"]
            isOneToOne: false
            referencedRelation: "authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_exam_category_id_fkey"
            columns: ["exam_category_id"]
            isOneToOne: false
            referencedRelation: "exam_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          href: string | null
          id: string
          kind: Database["public"]["Enums"]["notification_kind"]
          read_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          href?: string | null
          id?: string
          kind: Database["public"]["Enums"]["notification_kind"]
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          href?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["notification_kind"]
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      player_identities: {
        Row: {
          avatar_url: string | null
          created_at: string
          handle: string
          is_anonymous: boolean
          public_name: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          handle: string
          is_anonymous?: boolean
          public_name: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          handle?: string
          is_anonymous?: boolean
          public_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_identities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          alias: string | null
          avatar_url: string | null
          created_at: string
          display_name: string | null
          handle: string | null
          id: string
          is_anonymous: boolean
          role: Database["public"]["Enums"]["user_role"]
        }
        Insert: {
          alias?: string | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          handle?: string | null
          id: string
          is_anonymous?: boolean
          role?: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          alias?: string | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          handle?: string | null
          id?: string
          is_anonymous?: boolean
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: []
      }
      psc_notices: {
        Row: {
          created_at: string
          discovered_at: string
          file_name: string | null
          file_url: string | null
          id: string
          psc_id: number
          slug: string | null
          title: string
          title_en: string | null
          title_np: string | null
          translated_at: string | null
          upload_date: string | null
          upload_date_bs: string | null
        }
        Insert: {
          created_at?: string
          discovered_at?: string
          file_name?: string | null
          file_url?: string | null
          id?: string
          psc_id: number
          slug?: string | null
          title: string
          title_en?: string | null
          title_np?: string | null
          translated_at?: string | null
          upload_date?: string | null
          upload_date_bs?: string | null
        }
        Update: {
          created_at?: string
          discovered_at?: string
          file_name?: string | null
          file_url?: string | null
          id?: string
          psc_id?: number
          slug?: string | null
          title?: string
          title_en?: string | null
          title_np?: string | null
          translated_at?: string | null
          upload_date?: string | null
          upload_date_bs?: string | null
        }
        Relationships: []
      }
      quiz_attempts: {
        Row: {
          answered_at: string | null
          chosen_index: number | null
          elapsed_ms: number | null
          id: string
          is_correct: boolean | null
          question_id: string
          question_rating_before: number | null
          served_at: string
          session_id: string
          shown_at: string | null
          user_id: string
          user_rating_after: number | null
          user_rating_before: number | null
        }
        Insert: {
          answered_at?: string | null
          chosen_index?: number | null
          elapsed_ms?: number | null
          id?: string
          is_correct?: boolean | null
          question_id: string
          question_rating_before?: number | null
          served_at?: string
          session_id: string
          shown_at?: string | null
          user_id: string
          user_rating_after?: number | null
          user_rating_before?: number | null
        }
        Update: {
          answered_at?: string | null
          chosen_index?: number | null
          elapsed_ms?: number | null
          id?: string
          is_correct?: boolean | null
          question_id?: string
          question_rating_before?: number | null
          served_at?: string
          session_id?: string
          shown_at?: string | null
          user_id?: string
          user_rating_after?: number | null
          user_rating_before?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "quiz_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_preferences: {
        Row: {
          daily_goal: number
          experience: string | null
          notify_cards_due: boolean
          notify_leaderboard: boolean
          notify_streak: boolean
          notify_vacancies: boolean
          onboarded_at: string | null
          primary_category_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          daily_goal?: number
          experience?: string | null
          notify_cards_due?: boolean
          notify_leaderboard?: boolean
          notify_streak?: boolean
          notify_vacancies?: boolean
          onboarded_at?: string | null
          primary_category_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          daily_goal?: number
          experience?: string | null
          notify_cards_due?: boolean
          notify_leaderboard?: boolean
          notify_streak?: boolean
          notify_vacancies?: boolean
          onboarded_at?: string | null
          primary_category_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_preferences_primary_category_id_fkey"
            columns: ["primary_category_id"]
            isOneToOne: false
            referencedRelation: "exam_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          correct_index: number
          created_at: string
          created_by: string
          exam_category_id: string
          explanation: string | null
          hint: string | null
          id: string
          options: string[]
          rating: number
          source: string | null
          status: Database["public"]["Enums"]["quiz_question_status"]
          stem: string
          subject_id: string | null
          times_answered: number
          times_correct: number
          times_served: number
          total_ms: number
          updated_at: string
        }
        Insert: {
          correct_index: number
          created_at?: string
          created_by: string
          exam_category_id: string
          explanation?: string | null
          hint?: string | null
          id?: string
          options: string[]
          rating?: number
          source?: string | null
          status?: Database["public"]["Enums"]["quiz_question_status"]
          stem: string
          subject_id?: string | null
          times_answered?: number
          times_correct?: number
          times_served?: number
          total_ms?: number
          updated_at?: string
        }
        Update: {
          correct_index?: number
          created_at?: string
          created_by?: string
          exam_category_id?: string
          explanation?: string | null
          hint?: string | null
          id?: string
          options?: string[]
          rating?: number
          source?: string | null
          status?: Database["public"]["Enums"]["quiz_question_status"]
          stem?: string
          subject_id?: string | null
          times_answered?: number
          times_correct?: number
          times_served?: number
          total_ms?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_questions_exam_category_id_fkey"
            columns: ["exam_category_id"]
            isOneToOne: false
            referencedRelation: "exam_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_questions_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_ratings: {
        Row: {
          best_streak: number
          correct: number
          current_streak: number
          exam_category_id: string
          rating: number
          solved: number
          total_ms: number
          updated_at: string
          user_id: string
        }
        Insert: {
          best_streak?: number
          correct?: number
          current_streak?: number
          exam_category_id: string
          rating?: number
          solved?: number
          total_ms?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          best_streak?: number
          correct?: number
          current_streak?: number
          exam_category_id?: string
          rating?: number
          solved?: number
          total_ms?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_ratings_exam_category_id_fkey"
            columns: ["exam_category_id"]
            isOneToOne: false
            referencedRelation: "exam_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_ratings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_sessions: {
        Row: {
          answered_count: number
          correct_count: number
          ended_at: string | null
          exam_category_id: string
          id: string
          rating_after: number | null
          rating_before: number | null
          started_at: string
          target_count: number
          user_id: string
        }
        Insert: {
          answered_count?: number
          correct_count?: number
          ended_at?: string | null
          exam_category_id: string
          id?: string
          rating_after?: number | null
          rating_before?: number | null
          started_at?: string
          target_count?: number
          user_id: string
        }
        Update: {
          answered_count?: number
          correct_count?: number
          ended_at?: string | null
          exam_category_id?: string
          id?: string
          rating_after?: number | null
          rating_before?: number | null
          started_at?: string
          target_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_sessions_exam_category_id_fkey"
            columns: ["exam_category_id"]
            isOneToOne: false
            referencedRelation: "exam_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_access: {
        Row: {
          granted_at: string
          granted_by: string | null
          note: string | null
          roadmap_id: string
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          note?: string | null
          roadmap_id: string
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          note?: string | null
          roadmap_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_access_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_access_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_nodes: {
        Row: {
          created_at: string
          description: string | null
          id: string
          kind: Database["public"]["Enums"]["roadmap_node_kind"]
          parent_id: string | null
          position: number
          roadmap_id: string
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["roadmap_node_kind"]
          parent_id?: string | null
          position?: number
          roadmap_id: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["roadmap_node_kind"]
          parent_id?: string | null
          position?: number
          roadmap_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_nodes_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "roadmap_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_nodes_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_progress: {
        Row: {
          node_id: string
          roadmap_id: string
          state: Database["public"]["Enums"]["roadmap_progress_state"]
          updated_at: string
          user_id: string
        }
        Insert: {
          node_id: string
          // Relaxed by hand (npm run types:patch). NOT NULL but derived from node_id by the roadmap_progress_fill_roadmap trigger.
          roadmap_id?: string
          state: Database["public"]["Enums"]["roadmap_progress_state"]
          updated_at?: string
          user_id: string
        }
        Update: {
          node_id?: string
          roadmap_id?: string
          state?: Database["public"]["Enums"]["roadmap_progress_state"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_progress_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "roadmap_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_progress_roadmap_id_fkey"
            columns: ["roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_resources: {
        Row: {
          blog_post_id: string | null
          created_at: string
          id: string
          label: string | null
          material_id: string | null
          node_id: string
          position: number
          url: string | null
        }
        Insert: {
          blog_post_id?: string | null
          created_at?: string
          id?: string
          label?: string | null
          material_id?: string | null
          node_id: string
          position?: number
          url?: string | null
        }
        Update: {
          blog_post_id?: string | null
          created_at?: string
          id?: string
          label?: string | null
          material_id?: string | null
          node_id?: string
          position?: number
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_resources_blog_post_id_fkey"
            columns: ["blog_post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_resources_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_resources_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "roadmap_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmaps: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          exam_category_id: string | null
          id: string
          node_count: number
          paid_from_position: number | null
          payment_instructions: string | null
          price: number | null
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["roadmap_status"]
          summary: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          exam_category_id?: string | null
          id?: string
          node_count?: number
          paid_from_position?: number | null
          payment_instructions?: string | null
          price?: number | null
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["roadmap_status"]
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          exam_category_id?: string | null
          id?: string
          node_count?: number
          paid_from_position?: number | null
          payment_instructions?: string | null
          price?: number | null
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["roadmap_status"]
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmaps_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmaps_exam_category_id_fkey"
            columns: ["exam_category_id"]
            isOneToOne: false
            referencedRelation: "exam_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      role_invitations: {
        Row: {
          created_at: string
          email: string
          invited_by: string | null
          role: Database["public"]["Enums"]["user_role"]
        }
        Insert: {
          created_at?: string
          email: string
          invited_by?: string | null
          role: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          created_at?: string
          email?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: [
          {
            foreignKeyName: "role_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      streams: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          event_id: string | null
          id: string
          starts_at: string
          status: Database["public"]["Enums"]["stream_status"]
          title: string
          updated_at: string
          url: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          event_id?: string | null
          id?: string
          starts_at: string
          status?: Database["public"]["Enums"]["stream_status"]
          title: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          event_id?: string | null
          id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["stream_status"]
          title?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "streams_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "streams_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          created_at: string
          exam_category_id: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          exam_category_id: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          exam_category_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "subjects_exam_category_id_fkey"
            columns: ["exam_category_id"]
            isOneToOne: false
            referencedRelation: "exam_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          expires_at: string | null
          granted_by: string | null
          note: string | null
          plan: string
          started_at: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          expires_at?: string | null
          granted_by?: string | null
          note?: string | null
          plan?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          expires_at?: string | null
          granted_by?: string | null
          note?: string | null
          plan?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vacancy_subscribers: {
        Row: {
          confirmed_at: string | null
          created_at: string
          email: string
          id: string
          notified_through: string | null
          sender_hash: string | null
          token: string
        }
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          email: string
          id?: string
          notified_through?: string | null
          sender_hash?: string | null
          token: string
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          email?: string
          id?: string
          notified_through?: string | null
          sender_hash?: string | null
          token?: string
        }
        Relationships: []
      }
      videos: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          position: number
          title: string
          updated_at: string
          url: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          position?: number
          title: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          position?: number
          title?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "videos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      achievements_earned:
        | {
            Args: { p_user: string }
            Returns: {
              code: string
            }[]
          }
        | {
            Args: { p_only?: string[]; p_user: string }
            Returns: {
              code: string
            }[]
          }
      achievements_evaluate: { Args: { p_user: string }; Returns: number }
      admin_bank_health: {
        Args: never
        Returns: {
          category_name: string
          draft: number
          exam_category_id: string
          median_rating: number
          published: number
          retired: number
          suspect: number
          total: number
          unseen: number
          unsubjected: number
        }[]
      }
      admin_bulk_question_status: {
        Args: { p_ids: string[]; p_status: string }
        Returns: number
      }
      admin_bulk_question_subject: {
        Args: { p_ids: string[]; p_subject: string }
        Returns: number
      }
      admin_grant_roadmap_access: {
        Args: { p_email: string; p_note?: string; p_roadmap_id: string }
        Returns: string
      }
      admin_grant_role_by_email: {
        Args: {
          p_email: string
          p_role: Database["public"]["Enums"]["user_role"]
        }
        Returns: string
      }
      admin_list_members: {
        Args: { p_query?: string }
        Returns: {
          avatar_url: string
          created_at: string
          display_name: string
          email: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
        }[]
      }
      admin_live_delete: { Args: { p_quiz_id: string }; Returns: undefined }
      admin_live_rooms: {
        Args: { p_limit?: number }
        Returns: {
          answers: number
          category_name: string
          code: string
          created_at: string
          current_index: number
          host_name: string
          id: string
          participants: number
          question_count: number
          seconds_per_question: number
          starts_at: string
          status: string
          title: string
          top_name: string
          top_score: number
        }[]
      }
      admin_question_page: {
        Args: {
          p_category?: string
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_status?: string
          p_subject?: string
        }
        Returns: {
          category_name: string
          count_capped: boolean
          created_at: string
          exam_category_id: string
          id: string
          rating: number
          status: string
          stem: string
          subject_id: string
          subject_name: string
          times_answered: number
          times_correct: number
          times_served: number
          total_count: number
        }[]
      }
      admin_roadmap_access_list: {
        Args: { p_roadmap_id: string }
        Returns: {
          display_name: string
          email: string
          granted_at: string
          note: string
          user_id: string
        }[]
      }
      can_read_participants: { Args: never; Returns: boolean }
      can_review_event: { Args: { p_event_id: string }; Returns: boolean }
      claim_role_invitation: {
        Args: { p_email: string; p_user_id: string }
        Returns: undefined
      }
      confirm_vacancy_subscription: {
        Args: { p_token: string }
        Returns: boolean
      }
      event_participants: {
        Args: {
          p_event_id: string
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_starred_only?: boolean
        }
        Returns: {
          attendance: Database["public"]["Enums"]["event_attendance"]
          attended_count: number
          college: string
          confirmation_email_sent_at: string
          created_at: string
          display_name: string
          email: string
          full_name: string
          id: string
          is_starred: boolean
          mail_pending_count: number
          no_show_count: number
          note: string
          payment_status: Database["public"]["Enums"]["event_payment_status"]
          phone: string
          starred_count: number
          total_count: number
          unpaid_count: number
        }[]
      }
      event_starred_count: { Args: { p_event_id: string }; Returns: number }
      flashcard_due: {
        Args: { p_limit?: number }
        Returns: {
          card_id: string
          correct_index: number
          due_at: string
          ease: number
          explanation: string
          hint: string
          interval_days: number
          options: string[]
          question_id: string
          reps: number
          stem: string
        }[]
      }
      flashcard_review: {
        Args: { p_card_id: string; p_grade: number }
        Returns: {
          next_due: string
          next_interval: number
        }[]
      }
      flashcard_save: { Args: { p_question_id: string }; Returns: string }
      has_roadmap_access: { Args: { p_roadmap_id: string }; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      is_premium: { Args: { p_user_id?: string }; Returns: boolean }
      leaderboard_neighbourhood: {
        Args: { p_exam_category_id: string; p_span?: number }
        Returns: {
          avatar_url: string
          correct: number
          display_name: string
          is_you: boolean
          rank: number
          rating: number
          solved: number
          user_id: string
        }[]
      }
      live_advance: { Args: { p_quiz_id: string }; Returns: undefined }
      live_answer: {
        Args: { p_choice: number; p_quiz_id: string }
        Returns: {
          correct_index: number
          explanation: string
          is_correct: boolean
          points: number
        }[]
      }
      live_create: {
        Args: {
          p_count?: number
          p_exam_category_id: string
          p_seconds?: number
          p_title: string
        }
        Returns: {
          code: string
          id: string
        }[]
      }
      live_create_scoped: {
        Args: {
          p_count?: number
          p_exam_category_id?: string
          p_seconds?: number
          p_subject_ids?: string[]
          p_title: string
        }
        Returns: {
          code: string
          id: string
        }[]
      }
      live_end: { Args: { p_quiz_id: string }; Returns: undefined }
      live_join: { Args: { p_code: string }; Returns: string }
      live_standings: {
        Args: { p_quiz_id: string }
        Returns: {
          correct: number
          display_name: string
          score: number
          user_id: string
        }[]
      }
      live_state: {
        Args: { p_quiz_id: string }
        Returns: {
          already_answered: boolean
          answered_count: number
          code: string
          current_index: number
          deadline: string
          is_host: boolean
          options: string[]
          participant_count: number
          seconds_per_question: number
          status: Database["public"]["Enums"]["live_quiz_status"]
          stem: string
          title: string
          total: number
        }[]
      }
      mark_registration_confirmation_sent: {
        Args: { p_registration_id: string }
        Returns: undefined
      }
      my_roadmap_progress: {
        Args: never
        Returns: {
          done: number
          learning: number
          roadmap_id: string
          settled: number
          skipped: number
        }[]
      }
      player_standings: {
        Args: { p_user: string }
        Returns: {
          best_streak: number
          category_name: string
          category_slug: string
          correct: number
          rank: number
          rated_players: number
          rating: number
          solved: number
        }[]
      }
      quiz_cap_ms: { Args: { p_ms: number }; Returns: number }
      quiz_dashboard: {
        Args: never
        Returns: {
          answer_streak: number
          best_category_id: string
          best_category_name: string
          best_category_slug: string
          correct: number
          daily_goal: number
          day_streak: number
          premium: boolean
          rank: number
          rated_players: number
          rating: number
          resume_answered: number
          resume_category_slug: string
          resume_session_id: string
          resume_target: number
          solved: number
          today_answered: number
          today_delta: number
          unread_notifications: number
        }[]
      }
      quiz_domains: {
        Args: never
        Returns: {
          id: string
          name: string
          question_count: number
          slug: string
        }[]
      }
      quiz_finish_session: {
        Args: { p_session_id: string }
        Returns: undefined
      }
      quiz_mark_shown: { Args: { p_attempt_id: string }; Returns: undefined }
      quiz_next_question: {
        Args: { p_session_id: string }
        Returns: {
          answered_count: number
          attempt_id: string
          hint: string
          options: string[]
          par_ms: number
          question_id: string
          question_rating: number
          source: string
          stem: string
          target_count: number
        }[]
      }
      quiz_start_session: {
        Args: { p_count?: number; p_exam_category_id: string }
        Returns: string
      }
      quiz_submit_answer: {
        Args: { p_attempt_id: string; p_choice: number }
        Returns: {
          answered_count: number
          correct_index: number
          elapsed_ms: number
          explanation: string
          is_correct: boolean
          new_rating: number
          rating_delta: number
          target_count: number
        }[]
      }
      quiz_timeseries: {
        Args: { p_days?: number }
        Returns: {
          accuracy: number
          answered: number
          correct: number
          day: string
          rating: number
        }[]
      }
      record_contact_message: {
        Args: { p_email: string; p_message: string; p_sender_hash: string }
        Returns: boolean
      }
      record_vacancy_subscription: {
        Args: { p_email: string; p_sender_hash: string }
        Returns: Json
      }
      roadmap_stage_position: { Args: { p_node_id: string }; Returns: number }
      unsubscribe_vacancy: { Args: { p_token: string }; Returns: boolean }
    }
    Enums: {
      comment_target_type: "material" | "blog_post"
      comment_type: "general" | "question" | "resource_suggestion"
      event_attendance: "registered" | "attended" | "no_show"
      event_payment_status: "unpaid" | "paid" | "waived"
      event_status: "draft" | "published" | "cancelled"
      live_quiz_status: "lobby" | "running" | "ended"
      material_status: "published" | "archived"
      material_type: "pdf" | "notes" | "link" | "video_link"
      notification_kind:
        | "achievement"
        | "cards_due"
        | "streak"
        | "leaderboard"
        | "vacancy"
        | "system"
      quiz_question_status: "draft" | "published" | "retired"
      roadmap_node_kind: "stage" | "topic" | "optional"
      roadmap_progress_state: "learning" | "done" | "skipped"
      roadmap_status: "draft" | "published" | "archived"
      stream_status: "scheduled" | "live" | "ended" | "cancelled"
      subscription_status: "none" | "active" | "expired" | "cancelled"
      user_role: "admin" | "user" | "event_viewer"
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
  public: {
    Enums: {
      comment_target_type: ["material", "blog_post"],
      comment_type: ["general", "question", "resource_suggestion"],
      event_attendance: ["registered", "attended", "no_show"],
      event_payment_status: ["unpaid", "paid", "waived"],
      event_status: ["draft", "published", "cancelled"],
      live_quiz_status: ["lobby", "running", "ended"],
      material_status: ["published", "archived"],
      material_type: ["pdf", "notes", "link", "video_link"],
      notification_kind: [
        "achievement",
        "cards_due",
        "streak",
        "leaderboard",
        "vacancy",
        "system",
      ],
      quiz_question_status: ["draft", "published", "retired"],
      roadmap_node_kind: ["stage", "topic", "optional"],
      roadmap_progress_state: ["learning", "done", "skipped"],
      roadmap_status: ["draft", "published", "archived"],
      stream_status: ["scheduled", "live", "ended", "cancelled"],
      subscription_status: ["none", "active", "expired", "cancelled"],
      user_role: ["admin", "user", "event_viewer"],
    },
  },
} as const
