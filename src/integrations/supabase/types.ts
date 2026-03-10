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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      academic_sessions: {
        Row: {
          created_at: string
          end_date: string
          id: string
          is_current: boolean | null
          name: string
          start_date: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          is_current?: boolean | null
          name: string
          start_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          is_current?: boolean | null
          name?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_palette_history: {
        Row: {
          generated_at: string | null
          id: string
          institute_id: string | null
          logo_url: string | null
          model_used: string | null
          palettes: Json | null
          selected_index: number | null
        }
        Insert: {
          generated_at?: string | null
          id?: string
          institute_id?: string | null
          logo_url?: string | null
          model_used?: string | null
          palettes?: Json | null
          selected_index?: number | null
        }
        Update: {
          generated_at?: string | null
          id?: string
          institute_id?: string | null
          logo_url?: string | null
          model_used?: string | null
          palettes?: Json | null
          selected_index?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_palette_history_institute_id_fkey"
            columns: ["institute_id"]
            isOneToOne: false
            referencedRelation: "institute_settings"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          is_pinned: boolean | null
          target_batch_id: string | null
          target_role: string | null
          title: string
          updated_at: string
        }
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_pinned?: boolean | null
          target_batch_id?: string | null
          target_role?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_pinned?: boolean | null
          target_batch_id?: string | null
          target_role?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_target_batch_id_fkey"
            columns: ["target_batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          batch_id: string
          created_at: string
          date: string
          id: string
          marked_by: string | null
          status: string
          student_id: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          date: string
          id?: string
          marked_by?: string | null
          status: string
          student_id: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          date?: string
          id?: string
          marked_by?: string | null
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_students: {
        Row: {
          batch_id: string
          enrolled_at: string
          id: string
          student_id: string
        }
        Insert: {
          batch_id: string
          enrolled_at?: string
          id?: string
          student_id: string
        }
        Update: {
          batch_id?: string
          enrolled_at?: string
          id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_students_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_teachers: {
        Row: {
          assigned_at: string
          batch_id: string
          id: string
          subject: string | null
          teacher_id: string
        }
        Insert: {
          assigned_at?: string
          batch_id: string
          id?: string
          subject?: string | null
          teacher_id: string
        }
        Update: {
          assigned_at?: string
          batch_id?: string
          id?: string
          subject?: string | null
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_teachers_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      batches: {
        Row: {
          batch_code: string | null
          capacity: number | null
          course_id: string | null
          created_at: string
          default_end_time: string | null
          default_start_time: string | null
          deleted_at: string | null
          end_date: string | null
          fee_amount: number | null
          id: string
          is_active: boolean | null
          name: string
          room_id: string | null
          schedule: string | null
          session: string | null
          session_id: string | null
          start_date: string | null
          updated_at: string
        }
        Insert: {
          batch_code?: string | null
          capacity?: number | null
          course_id?: string | null
          created_at?: string
          default_end_time?: string | null
          default_start_time?: string | null
          deleted_at?: string | null
          end_date?: string | null
          fee_amount?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          room_id?: string | null
          schedule?: string | null
          session?: string | null
          session_id?: string | null
          start_date?: string | null
          updated_at?: string
        }
        Update: {
          batch_code?: string | null
          capacity?: number | null
          course_id?: string | null
          created_at?: string
          default_end_time?: string | null
          default_start_time?: string | null
          deleted_at?: string | null
          end_date?: string | null
          fee_amount?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          room_id?: string | null
          schedule?: string | null
          session?: string | null
          session_id?: string | null
          start_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "batches_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batches_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "academic_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      course_subjects: {
        Row: {
          course_id: string
          created_at: string
          id: string
          subject_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          subject_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_subjects_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_subjects_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          category: string | null
          code: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          duration: string | null
          id: string
          image_url: string | null
          is_active: boolean | null
          name: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          duration?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          duration?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      dataset_metadata: {
        Row: {
          id: string
          scanned_at: string
          source: string
          subjects: Json
          topics: Json
          total_questions: number
          years: Json
        }
        Insert: {
          id?: string
          scanned_at?: string
          source?: string
          subjects?: Json
          topics?: Json
          total_questions?: number
          years?: Json
        }
        Update: {
          id?: string
          scanned_at?: string
          source?: string
          subjects?: Json
          topics?: Json
          total_questions?: number
          years?: Json
        }
        Relationships: []
      }
      demo_classes: {
        Row: {
          attended: boolean | null
          batch_id: string | null
          created_at: string
          created_by: string | null
          feedback: string | null
          id: string
          lead_id: string
          notes: string | null
          room_id: string | null
          scheduled_date: string
          scheduled_time: string
          status: string
          teacher_id: string | null
          updated_at: string
        }
        Insert: {
          attended?: boolean | null
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          feedback?: string | null
          id?: string
          lead_id: string
          notes?: string | null
          room_id?: string | null
          scheduled_date: string
          scheduled_time?: string
          status?: string
          teacher_id?: string | null
          updated_at?: string
        }
        Update: {
          attended?: boolean | null
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          feedback?: string | null
          id?: string
          lead_id?: string
          notes?: string | null
          room_id?: string | null
          scheduled_date?: string
          scheduled_time?: string
          status?: string
          teacher_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_classes_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_classes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_classes_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      discussion_replies: {
        Row: {
          author_id: string
          body: string
          created_at: string
          discussion_id: string
          id: string
          is_accepted: boolean | null
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          discussion_id: string
          id?: string
          is_accepted?: boolean | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          discussion_id?: string
          id?: string
          is_accepted?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "discussion_replies_discussion_id_fkey"
            columns: ["discussion_id"]
            isOneToOne: false
            referencedRelation: "discussions"
            referencedColumns: ["id"]
          },
        ]
      }
      discussions: {
        Row: {
          author_id: string
          batch_id: string
          body: string
          created_at: string
          id: string
          is_pinned: boolean | null
          is_resolved: boolean | null
          reply_count: number | null
          title: string
          updated_at: string
        }
        Insert: {
          author_id: string
          batch_id: string
          body: string
          created_at?: string
          id?: string
          is_pinned?: boolean | null
          is_resolved?: boolean | null
          reply_count?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          batch_id?: string
          body?: string
          created_at?: string
          id?: string
          is_pinned?: boolean | null
          is_resolved?: boolean | null
          reply_count?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discussions_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_attempts: {
        Row: {
          ai_analysis: string | null
          answers: Json | null
          auto_score: number | null
          created_at: string
          id: string
          is_submitted: boolean
          online_exam_id: string
          started_at: string
          student_id: string
          submitted_at: string | null
          tab_switch_count: number
          total_marks_obtained: number | null
        }
        Insert: {
          ai_analysis?: string | null
          answers?: Json | null
          auto_score?: number | null
          created_at?: string
          id?: string
          is_submitted?: boolean
          online_exam_id: string
          started_at?: string
          student_id: string
          submitted_at?: string | null
          tab_switch_count?: number
          total_marks_obtained?: number | null
        }
        Update: {
          ai_analysis?: string | null
          answers?: Json | null
          auto_score?: number | null
          created_at?: string
          id?: string
          is_submitted?: boolean
          online_exam_id?: string
          started_at?: string
          student_id?: string
          submitted_at?: string | null
          tab_switch_count?: number
          total_marks_obtained?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_attempts_online_exam_id_fkey"
            columns: ["online_exam_id"]
            isOneToOne: false
            referencedRelation: "online_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_questions: {
        Row: {
          correct_answer: string
          created_at: string
          display_order: number
          id: string
          marks: number
          online_exam_id: string
          options: Json | null
          question_text: string
          question_type: string
          topic: string | null
        }
        Insert: {
          correct_answer: string
          created_at?: string
          display_order?: number
          id?: string
          marks?: number
          online_exam_id: string
          options?: Json | null
          question_text: string
          question_type?: string
          topic?: string | null
        }
        Update: {
          correct_answer?: string
          created_at?: string
          display_order?: number
          id?: string
          marks?: number
          online_exam_id?: string
          options?: Json | null
          question_text?: string
          question_type?: string
          topic?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_questions_online_exam_id_fkey"
            columns: ["online_exam_id"]
            isOneToOne: false
            referencedRelation: "online_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_components: {
        Row: {
          amount: number
          created_at: string
          fee_structure_id: string
          id: string
          name: string
        }
        Insert: {
          amount?: number
          created_at?: string
          fee_structure_id: string
          id?: string
          name: string
        }
        Update: {
          amount?: number
          created_at?: string
          fee_structure_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_components_fee_structure_id_fkey"
            columns: ["fee_structure_id"]
            isOneToOne: false
            referencedRelation: "fee_structures"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_discounts: {
        Row: {
          created_at: string
          discount_type: string
          fee_structure_id: string
          id: string
          name: string
          value: number
        }
        Insert: {
          created_at?: string
          discount_type?: string
          fee_structure_id: string
          id?: string
          name: string
          value?: number
        }
        Update: {
          created_at?: string
          discount_type?: string
          fee_structure_id?: string
          id?: string
          name?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "fee_discounts_fee_structure_id_fkey"
            columns: ["fee_structure_id"]
            isOneToOne: false
            referencedRelation: "fee_structures"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_installments: {
        Row: {
          amount: number
          created_at: string
          discount_amount: number | null
          discount_reason: string | null
          due_date: string
          fee_structure_id: string
          id: string
          installment_number: number
          paid_amount: number | null
          status: string | null
          student_id: string
          updated_at: string
        }
        Insert: {
          amount?: number
          created_at?: string
          discount_amount?: number | null
          discount_reason?: string | null
          due_date: string
          fee_structure_id: string
          id?: string
          installment_number?: number
          paid_amount?: number | null
          status?: string | null
          student_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          discount_amount?: number | null
          discount_reason?: string | null
          due_date?: string
          fee_structure_id?: string
          id?: string
          installment_number?: number
          paid_amount?: number | null
          status?: string | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_installments_fee_structure_id_fkey"
            columns: ["fee_structure_id"]
            isOneToOne: false
            referencedRelation: "fee_structures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_installments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_payments: {
        Row: {
          amount: number
          collected_by: string | null
          created_at: string
          fee_installment_id: string | null
          id: string
          notes: string | null
          payment_date: string
          payment_mode: string | null
          receipt_number: string | null
          stripe_session_id: string | null
          student_id: string
        }
        Insert: {
          amount?: number
          collected_by?: string | null
          created_at?: string
          fee_installment_id?: string | null
          id?: string
          notes?: string | null
          payment_date?: string
          payment_mode?: string | null
          receipt_number?: string | null
          stripe_session_id?: string | null
          student_id: string
        }
        Update: {
          amount?: number
          collected_by?: string | null
          created_at?: string
          fee_installment_id?: string | null
          id?: string
          notes?: string | null
          payment_date?: string
          payment_mode?: string | null
          receipt_number?: string | null
          stripe_session_id?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_payments_fee_installment_id_fkey"
            columns: ["fee_installment_id"]
            isOneToOne: false
            referencedRelation: "fee_installments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_structures: {
        Row: {
          batch_id: string | null
          billing_type: string
          course_id: string | null
          created_at: string
          deleted_at: string | null
          duration_months: number
          id: string
          is_active: boolean | null
          monthly_amount: number
          name: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          batch_id?: string | null
          billing_type?: string
          course_id?: string | null
          created_at?: string
          deleted_at?: string | null
          duration_months?: number
          id?: string
          is_active?: boolean | null
          monthly_amount?: number
          name: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          batch_id?: string | null
          billing_type?: string
          course_id?: string | null
          created_at?: string
          deleted_at?: string | null
          duration_months?: number
          id?: string
          is_active?: boolean | null
          monthly_amount?: number
          name?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_structures_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_structures_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      hero_slides: {
        Row: {
          button_link: string | null
          button_text: string | null
          created_at: string | null
          display_order: number | null
          id: string
          image_url: string | null
          is_active: boolean | null
          subtitle: string | null
          title: string
          updated_at: string | null
        }
        Insert: {
          button_link?: string | null
          button_text?: string | null
          created_at?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          subtitle?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          button_link?: string | null
          button_text?: string | null
          created_at?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          subtitle?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      holidays: {
        Row: {
          created_at: string
          date: string
          description: string | null
          holiday_type: string | null
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          date: string
          description?: string | null
          holiday_type?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          date?: string
          description?: string | null
          holiday_type?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      institute_settings: {
        Row: {
          about_mission: string | null
          about_stats: Json | null
          about_story: string | null
          about_vision: string | null
          academic_year_end: string | null
          academic_year_start: string | null
          address: string | null
          address_line2: string | null
          city: string | null
          color_accent: string | null
          color_background: string | null
          color_error: string | null
          color_primary: string | null
          color_secondary: string | null
          color_success: string | null
          color_surface: string | null
          color_text_primary: string | null
          color_text_secondary: string | null
          color_warning: string | null
          country: string | null
          created_at: string
          currency: string | null
          currency_symbol: string | null
          description: string | null
          email: string | null
          email_enabled: boolean | null
          email_support: string | null
          established_year: number | null
          facebook_url: string | null
          favicon_url: string | null
          google_maps_embed: string | null
          grading_system: string | null
          gst_number: string | null
          gst_percentage: number | null
          id: string
          instagram_url: string | null
          institute_type: string | null
          late_fee_after_days: number | null
          late_fee_amount: number | null
          linkedin_url: string | null
          logo_dark_url: string | null
          logo_url: string | null
          max_marks: number | null
          name: string
          page_content: Json | null
          pan_number: string | null
          passing_marks: number | null
          phone: string | null
          phone_secondary: string | null
          pincode: string | null
          receipt_prefix: string | null
          registration_number: string | null
          selected_palette_id: string | null
          setup_completed: boolean | null
          setup_completed_at: string | null
          setup_step_reached: number | null
          sms_enabled: boolean | null
          state: string | null
          tagline: string | null
          telegram_url: string | null
          timezone: string | null
          twitter_url: string | null
          updated_at: string
          website: string | null
          whatsapp_enabled: boolean | null
          whatsapp_number: string | null
          working_days: string[] | null
          working_hours_end: string | null
          working_hours_start: string | null
          youtube_url: string | null
        }
        Insert: {
          about_mission?: string | null
          about_stats?: Json | null
          about_story?: string | null
          about_vision?: string | null
          academic_year_end?: string | null
          academic_year_start?: string | null
          address?: string | null
          address_line2?: string | null
          city?: string | null
          color_accent?: string | null
          color_background?: string | null
          color_error?: string | null
          color_primary?: string | null
          color_secondary?: string | null
          color_success?: string | null
          color_surface?: string | null
          color_text_primary?: string | null
          color_text_secondary?: string | null
          color_warning?: string | null
          country?: string | null
          created_at?: string
          currency?: string | null
          currency_symbol?: string | null
          description?: string | null
          email?: string | null
          email_enabled?: boolean | null
          email_support?: string | null
          established_year?: number | null
          facebook_url?: string | null
          favicon_url?: string | null
          google_maps_embed?: string | null
          grading_system?: string | null
          gst_number?: string | null
          gst_percentage?: number | null
          id?: string
          instagram_url?: string | null
          institute_type?: string | null
          late_fee_after_days?: number | null
          late_fee_amount?: number | null
          linkedin_url?: string | null
          logo_dark_url?: string | null
          logo_url?: string | null
          max_marks?: number | null
          name?: string
          page_content?: Json | null
          pan_number?: string | null
          passing_marks?: number | null
          phone?: string | null
          phone_secondary?: string | null
          pincode?: string | null
          receipt_prefix?: string | null
          registration_number?: string | null
          selected_palette_id?: string | null
          setup_completed?: boolean | null
          setup_completed_at?: string | null
          setup_step_reached?: number | null
          sms_enabled?: boolean | null
          state?: string | null
          tagline?: string | null
          telegram_url?: string | null
          timezone?: string | null
          twitter_url?: string | null
          updated_at?: string
          website?: string | null
          whatsapp_enabled?: boolean | null
          whatsapp_number?: string | null
          working_days?: string[] | null
          working_hours_end?: string | null
          working_hours_start?: string | null
          youtube_url?: string | null
        }
        Update: {
          about_mission?: string | null
          about_stats?: Json | null
          about_story?: string | null
          about_vision?: string | null
          academic_year_end?: string | null
          academic_year_start?: string | null
          address?: string | null
          address_line2?: string | null
          city?: string | null
          color_accent?: string | null
          color_background?: string | null
          color_error?: string | null
          color_primary?: string | null
          color_secondary?: string | null
          color_success?: string | null
          color_surface?: string | null
          color_text_primary?: string | null
          color_text_secondary?: string | null
          color_warning?: string | null
          country?: string | null
          created_at?: string
          currency?: string | null
          currency_symbol?: string | null
          description?: string | null
          email?: string | null
          email_enabled?: boolean | null
          email_support?: string | null
          established_year?: number | null
          facebook_url?: string | null
          favicon_url?: string | null
          google_maps_embed?: string | null
          grading_system?: string | null
          gst_number?: string | null
          gst_percentage?: number | null
          id?: string
          instagram_url?: string | null
          institute_type?: string | null
          late_fee_after_days?: number | null
          late_fee_amount?: number | null
          linkedin_url?: string | null
          logo_dark_url?: string | null
          logo_url?: string | null
          max_marks?: number | null
          name?: string
          page_content?: Json | null
          pan_number?: string | null
          passing_marks?: number | null
          phone?: string | null
          phone_secondary?: string | null
          pincode?: string | null
          receipt_prefix?: string | null
          registration_number?: string | null
          selected_palette_id?: string | null
          setup_completed?: boolean | null
          setup_completed_at?: string | null
          setup_step_reached?: number | null
          sms_enabled?: boolean | null
          state?: string | null
          tagline?: string | null
          telegram_url?: string | null
          timezone?: string | null
          twitter_url?: string | null
          updated_at?: string
          website?: string | null
          whatsapp_enabled?: boolean | null
          whatsapp_number?: string | null
          working_days?: string[] | null
          working_hours_end?: string | null
          working_hours_start?: string | null
          youtube_url?: string | null
        }
        Relationships: []
      }
      lead_follow_ups: {
        Row: {
          created_at: string
          created_by: string | null
          follow_up_type: string
          id: string
          lead_id: string
          next_follow_up: string | null
          notes: string | null
          outcome: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          follow_up_type?: string
          id?: string
          lead_id: string
          next_follow_up?: string | null
          notes?: string | null
          outcome?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          follow_up_type?: string
          id?: string
          lead_id?: string
          next_follow_up?: string | null
          notes?: string | null
          outcome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_follow_ups_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          assigned_to: string | null
          batch_preference: string | null
          board: string | null
          course_interested: string | null
          created_at: string
          created_by: string | null
          current_class: string | null
          current_school: string | null
          email: string | null
          father_name: string | null
          follow_up_date: string | null
          full_name: string
          id: string
          lost_reason: string | null
          mother_name: string | null
          notes: string | null
          phone: string
          previous_percentage: number | null
          referral_student_id: string | null
          source: string
          stage: string
          target_exam: string | null
          target_year: string | null
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          assigned_to?: string | null
          batch_preference?: string | null
          board?: string | null
          course_interested?: string | null
          created_at?: string
          created_by?: string | null
          current_class?: string | null
          current_school?: string | null
          email?: string | null
          father_name?: string | null
          follow_up_date?: string | null
          full_name: string
          id?: string
          lost_reason?: string | null
          mother_name?: string | null
          notes?: string | null
          phone: string
          previous_percentage?: number | null
          referral_student_id?: string | null
          source?: string
          stage?: string
          target_exam?: string | null
          target_year?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          assigned_to?: string | null
          batch_preference?: string | null
          board?: string | null
          course_interested?: string | null
          created_at?: string
          created_by?: string | null
          current_class?: string | null
          current_school?: string | null
          email?: string | null
          father_name?: string | null
          follow_up_date?: string | null
          full_name?: string
          id?: string
          lost_reason?: string | null
          mother_name?: string | null
          notes?: string | null
          phone?: string
          previous_percentage?: number | null
          referral_student_id?: string | null
          source?: string
          stage?: string
          target_exam?: string | null
          target_year?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_course_interested_fkey"
            columns: ["course_interested"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_referral_student_id_fkey"
            columns: ["referral_student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_chapters: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          description: string | null
          display_order: number
          id: string
          is_published: boolean
          subject_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          display_order?: number
          id?: string
          is_published?: boolean
          subject_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          display_order?: number
          id?: string
          is_published?: boolean
          subject_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_chapters_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_chapters_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_content: {
        Row: {
          chapter_id: string
          content_type: string
          created_at: string
          created_by: string | null
          description: string | null
          display_order: number
          duration_seconds: number | null
          file_url: string | null
          id: string
          is_published: boolean
          scheduled_date: string | null
          title: string
          updated_at: string
          video_url: string | null
        }
        Insert: {
          chapter_id: string
          content_type?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          display_order?: number
          duration_seconds?: number | null
          file_url?: string | null
          id?: string
          is_published?: boolean
          scheduled_date?: string | null
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          chapter_id?: string
          content_type?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          display_order?: number
          duration_seconds?: number | null
          file_url?: string | null
          id?: string
          is_published?: boolean
          scheduled_date?: string | null
          title?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lms_content_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "lms_chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_progress: {
        Row: {
          completed_at: string | null
          content_id: string
          created_at: string
          id: string
          status: string
          student_id: string
          time_spent_seconds: number
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          content_id: string
          created_at?: string
          id?: string
          status?: string
          student_id: string
          time_spent_seconds?: number
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          content_id?: string
          created_at?: string
          id?: string
          status?: string
          student_id?: string
          time_spent_seconds?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_progress_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "lms_content"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_popups: {
        Row: {
          created_at: string
          display_order: number
          id: string
          image_url: string
          is_active: boolean
          link_url: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          image_url: string
          is_active?: boolean
          link_url?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          image_url?: string
          is_active?: boolean
          link_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      mock_test_attempts: {
        Row: {
          ai_analysis: string | null
          answers: Json | null
          created_at: string
          id: string
          is_submitted: boolean
          mock_test_id: string
          started_at: string
          student_id: string
          submitted_at: string | null
          total_score: number | null
        }
        Insert: {
          ai_analysis?: string | null
          answers?: Json | null
          created_at?: string
          id?: string
          is_submitted?: boolean
          mock_test_id: string
          started_at?: string
          student_id: string
          submitted_at?: string | null
          total_score?: number | null
        }
        Update: {
          ai_analysis?: string | null
          answers?: Json | null
          created_at?: string
          id?: string
          is_submitted?: boolean
          mock_test_id?: string
          started_at?: string
          student_id?: string
          submitted_at?: string | null
          total_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "mock_test_attempts_mock_test_id_fkey"
            columns: ["mock_test_id"]
            isOneToOne: false
            referencedRelation: "mock_tests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mock_test_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_test_questions: {
        Row: {
          correct_answer: string
          created_at: string
          display_order: number
          id: string
          marks: number
          mock_test_id: string
          options: Json | null
          question_text: string
          question_type: string
          topic: string | null
        }
        Insert: {
          correct_answer: string
          created_at?: string
          display_order?: number
          id?: string
          marks?: number
          mock_test_id: string
          options?: Json | null
          question_text: string
          question_type?: string
          topic?: string | null
        }
        Update: {
          correct_answer?: string
          created_at?: string
          display_order?: number
          id?: string
          marks?: number
          mock_test_id?: string
          options?: Json | null
          question_text?: string
          question_type?: string
          topic?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mock_test_questions_mock_test_id_fkey"
            columns: ["mock_test_id"]
            isOneToOne: false
            referencedRelation: "mock_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_tests: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string
          description: string | null
          duration_minutes: number
          end_time: string | null
          id: string
          instructions: string | null
          is_published: boolean
          negative_marks: number | null
          room_id: string | null
          start_time: string | null
          status: string
          subject: string | null
          test_date: string | null
          title: string
          total_marks: number
          updated_at: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          created_by: string
          description?: string | null
          duration_minutes?: number
          end_time?: string | null
          id?: string
          instructions?: string | null
          is_published?: boolean
          negative_marks?: number | null
          room_id?: string | null
          start_time?: string | null
          status?: string
          subject?: string | null
          test_date?: string | null
          title: string
          total_marks?: number
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string
          description?: string | null
          duration_minutes?: number
          end_time?: string | null
          id?: string
          instructions?: string | null
          is_published?: boolean
          negative_marks?: number | null
          room_id?: string | null
          start_time?: string | null
          status?: string
          subject?: string | null
          test_date?: string | null
          title?: string
          total_marks?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mock_tests_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mock_tests_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean | null
          link: string | null
          message: string | null
          title: string
          type: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean | null
          link?: string | null
          message?: string | null
          title: string
          type?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean | null
          link?: string | null
          message?: string | null
          title?: string
          type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      online_exams: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string
          duration_minutes: number
          end_time: string | null
          id: string
          instructions: string | null
          is_published: boolean
          negative_marks: number | null
          require_camera: boolean
          require_microphone: boolean
          results_released: boolean
          start_time: string | null
          test_id: string | null
          updated_at: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          created_by: string
          duration_minutes?: number
          end_time?: string | null
          id?: string
          instructions?: string | null
          is_published?: boolean
          negative_marks?: number | null
          require_camera?: boolean
          require_microphone?: boolean
          results_released?: boolean
          start_time?: string | null
          test_id?: string | null
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string
          duration_minutes?: number
          end_time?: string | null
          id?: string
          instructions?: string | null
          is_published?: boolean
          negative_marks?: number | null
          require_camera?: boolean
          require_microphone?: boolean
          results_released?: boolean
          start_time?: string | null
          test_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "online_exams_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_exams_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      question_bank: {
        Row: {
          correct_answer: string
          created_at: string
          created_by: string
          difficulty: string
          explanation: string | null
          id: string
          is_shared: boolean
          marks: number
          options: Json | null
          question_text: string
          question_type: string
          source: string
          source_year: string | null
          sub_topic: string | null
          subject_id: string | null
          tags: string[] | null
          topic: string | null
          updated_at: string
        }
        Insert: {
          correct_answer: string
          created_at?: string
          created_by: string
          difficulty?: string
          explanation?: string | null
          id?: string
          is_shared?: boolean
          marks?: number
          options?: Json | null
          question_text: string
          question_type?: string
          source?: string
          source_year?: string | null
          sub_topic?: string | null
          subject_id?: string | null
          tags?: string[] | null
          topic?: string | null
          updated_at?: string
        }
        Update: {
          correct_answer?: string
          created_at?: string
          created_by?: string
          difficulty?: string
          explanation?: string | null
          id?: string
          is_shared?: boolean
          marks?: number
          options?: Json | null
          question_text?: string
          question_type?: string
          source?: string
          source_year?: string | null
          sub_topic?: string | null
          subject_id?: string | null
          tags?: string[] | null
          topic?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_bank_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      question_bank_usage: {
        Row: {
          created_at: string
          id: string
          online_exam_id: string
          question_bank_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          online_exam_id: string
          question_bank_id: string
        }
        Update: {
          created_at?: string
          id?: string
          online_exam_id?: string
          question_bank_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_bank_usage_online_exam_id_fkey"
            columns: ["online_exam_id"]
            isOneToOne: false
            referencedRelation: "online_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_bank_usage_question_bank_id_fkey"
            columns: ["question_bank_id"]
            isOneToOne: false
            referencedRelation: "question_bank"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          capacity: number
          created_at: string
          equipment: string[] | null
          floor: string | null
          id: string
          is_active: boolean | null
          name: string
          room_type: string
          updated_at: string
        }
        Insert: {
          capacity?: number
          created_at?: string
          equipment?: string[] | null
          floor?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          room_type?: string
          updated_at?: string
        }
        Update: {
          capacity?: number
          created_at?: string
          equipment?: string[] | null
          floor?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          room_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      setup_wizard_progress: {
        Row: {
          completed_steps: number[] | null
          current_step: number | null
          id: string
          institute_id: string | null
          last_saved_at: string | null
          step_data: Json | null
        }
        Insert: {
          completed_steps?: number[] | null
          current_step?: number | null
          id?: string
          institute_id?: string | null
          last_saved_at?: string | null
          step_data?: Json | null
        }
        Update: {
          completed_steps?: number[] | null
          current_step?: number | null
          id?: string
          institute_id?: string | null
          last_saved_at?: string | null
          step_data?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "setup_wizard_progress_institute_id_fkey"
            columns: ["institute_id"]
            isOneToOne: false
            referencedRelation: "institute_settings"
            referencedColumns: ["id"]
          },
        ]
      }
      student_documents: {
        Row: {
          document_type: string
          file_url: string | null
          id: string
          is_verified: boolean | null
          student_id: string
          uploaded_at: string
        }
        Insert: {
          document_type: string
          file_url?: string | null
          id?: string
          is_verified?: boolean | null
          student_id: string
          uploaded_at?: string
        }
        Update: {
          document_type?: string
          file_url?: string | null
          id?: string
          is_verified?: boolean | null
          student_id?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_documents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_streaks: {
        Row: {
          created_at: string
          current_streak: number
          id: string
          last_active_date: string | null
          longest_streak: number
          student_id: string
          total_content_completed: number
          total_tests_taken: number
          updated_at: string
          xp_points: number
        }
        Insert: {
          created_at?: string
          current_streak?: number
          id?: string
          last_active_date?: string | null
          longest_streak?: number
          student_id: string
          total_content_completed?: number
          total_tests_taken?: number
          updated_at?: string
          xp_points?: number
        }
        Update: {
          created_at?: string
          current_streak?: number
          id?: string
          last_active_date?: string | null
          longest_streak?: number
          student_id?: string
          total_content_completed?: number
          total_tests_taken?: number
          updated_at?: string
          xp_points?: number
        }
        Relationships: [
          {
            foreignKeyName: "student_streaks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          aadhaar: string | null
          address: string | null
          admission_date: string | null
          blood_group: string | null
          board: string | null
          created_at: string
          created_by: string | null
          current_class: string | null
          current_school: string | null
          date_of_birth: string | null
          deleted_at: string | null
          documents: Json | null
          email: string | null
          father_name: string | null
          gender: string | null
          id: string
          is_active: boolean | null
          lead_id: string | null
          medium: string | null
          mother_name: string | null
          name: string
          parent_user_id: string | null
          phone: string | null
          photo_url: string | null
          previous_percentage: number | null
          roll_number: string | null
          student_code: string | null
          student_user_id: string | null
          target_exam: string | null
          target_year: string | null
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          aadhaar?: string | null
          address?: string | null
          admission_date?: string | null
          blood_group?: string | null
          board?: string | null
          created_at?: string
          created_by?: string | null
          current_class?: string | null
          current_school?: string | null
          date_of_birth?: string | null
          deleted_at?: string | null
          documents?: Json | null
          email?: string | null
          father_name?: string | null
          gender?: string | null
          id?: string
          is_active?: boolean | null
          lead_id?: string | null
          medium?: string | null
          mother_name?: string | null
          name: string
          parent_user_id?: string | null
          phone?: string | null
          photo_url?: string | null
          previous_percentage?: number | null
          roll_number?: string | null
          student_code?: string | null
          student_user_id?: string | null
          target_exam?: string | null
          target_year?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          aadhaar?: string | null
          address?: string | null
          admission_date?: string | null
          blood_group?: string | null
          board?: string | null
          created_at?: string
          created_by?: string | null
          current_class?: string | null
          current_school?: string | null
          date_of_birth?: string | null
          deleted_at?: string | null
          documents?: Json | null
          email?: string | null
          father_name?: string | null
          gender?: string | null
          id?: string
          is_active?: boolean | null
          lead_id?: string | null
          medium?: string | null
          mother_name?: string | null
          name?: string
          parent_user_id?: string | null
          phone?: string | null
          photo_url?: string | null
          previous_percentage?: number | null
          roll_number?: string | null
          student_code?: string | null
          student_user_id?: string | null
          target_exam?: string | null
          target_year?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          code: string | null
          color: string | null
          course_id: string | null
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          updated_at: string
        }
        Insert: {
          code?: string | null
          color?: string | null
          course_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          color?: string | null
          course_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subjects_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      syllabus_plan: {
        Row: {
          batch_id: string
          chapter_id: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          id: string
          is_completed: boolean | null
          notes: string | null
          target_date: string
          updated_at: string
        }
        Insert: {
          batch_id: string
          chapter_id: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_completed?: boolean | null
          notes?: string | null
          target_date: string
          updated_at?: string
        }
        Update: {
          batch_id?: string
          chapter_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_completed?: boolean | null
          notes?: string | null
          target_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "syllabus_plan_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "syllabus_plan_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "lms_chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_details: {
        Row: {
          aadhaar: string | null
          bank_account: string | null
          bank_name: string | null
          created_at: string
          employee_id: string | null
          experience_years: number | null
          id: string
          joining_date: string | null
          pan: string | null
          payment_mode: string | null
          qualification: string | null
          salary_amount: number | null
          sub_topics: string[] | null
          subject_expertise: string[] | null
          updated_at: string
          user_id: string
        }
        Insert: {
          aadhaar?: string | null
          bank_account?: string | null
          bank_name?: string | null
          created_at?: string
          employee_id?: string | null
          experience_years?: number | null
          id?: string
          joining_date?: string | null
          pan?: string | null
          payment_mode?: string | null
          qualification?: string | null
          salary_amount?: number | null
          sub_topics?: string[] | null
          subject_expertise?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          aadhaar?: string | null
          bank_account?: string | null
          bank_name?: string | null
          created_at?: string
          employee_id?: string | null
          experience_years?: number | null
          id?: string
          joining_date?: string | null
          pan?: string | null
          payment_mode?: string | null
          qualification?: string | null
          salary_amount?: number | null
          sub_topics?: string[] | null
          subject_expertise?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      test_scores: {
        Row: {
          created_at: string
          id: string
          marks_obtained: number | null
          remarks: string | null
          student_id: string
          test_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          marks_obtained?: number | null
          remarks?: string | null
          student_id: string
          test_id: string
        }
        Update: {
          created_at?: string
          id?: string
          marks_obtained?: number | null
          remarks?: string | null
          student_id?: string
          test_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_scores_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      testimonials: {
        Row: {
          created_at: string
          display_order: number
          exam: string | null
          id: string
          is_active: boolean
          name: string
          quote: string
          result: string | null
        }
        Insert: {
          created_at?: string
          display_order?: number
          exam?: string | null
          id?: string
          is_active?: boolean
          name: string
          quote: string
          result?: string | null
        }
        Update: {
          created_at?: string
          display_order?: number
          exam?: string | null
          id?: string
          is_active?: boolean
          name?: string
          quote?: string
          result?: string | null
        }
        Relationships: []
      }
      tests: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          date: string | null
          id: string
          name: string
          subject: string | null
          total_marks: number
          updated_at: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          date?: string | null
          id?: string
          name: string
          subject?: string | null
          total_marks?: number
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          date?: string | null
          id?: string
          name?: string
          subject?: string | null
          total_marks?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tests_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_slots: {
        Row: {
          batch_id: string
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          is_active: boolean | null
          room_id: string | null
          start_time: string
          subject: string
          subject_id: string | null
          teacher_id: string
          updated_at: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          is_active?: boolean | null
          room_id?: string | null
          start_time: string
          subject: string
          subject_id?: string | null
          teacher_id: string
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          is_active?: boolean | null
          room_id?: string | null
          start_time?: string
          subject?: string
          subject_id?: string | null
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "timetable_slots_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_slots_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_slots_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_log: {
        Row: {
          batch_id: string | null
          category: string
          created_at: string
          id: string
          message_body: string
          metadata: Json | null
          recipient_name: string
          recipient_phone: string
          sent_at: string | null
          sent_by: string | null
          status: string
          student_id: string | null
          template_id: string | null
        }
        Insert: {
          batch_id?: string | null
          category?: string
          created_at?: string
          id?: string
          message_body: string
          metadata?: Json | null
          recipient_name?: string
          recipient_phone: string
          sent_at?: string | null
          sent_by?: string | null
          status?: string
          student_id?: string | null
          template_id?: string | null
        }
        Update: {
          batch_id?: string | null
          category?: string
          created_at?: string
          id?: string
          message_body?: string
          metadata?: Json | null
          recipient_name?: string
          recipient_phone?: string
          sent_at?: string | null
          sent_by?: string | null
          status?: string
          student_id?: string | null
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_log_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_log_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_campaigns: {
        Row: {
          created_at: string
          created_by: string | null
          estimated_cost: number | null
          id: string
          name: string
          scheduled_for: string | null
          status: string
          total_messages: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          estimated_cost?: number | null
          id?: string
          name: string
          scheduled_for?: string | null
          status?: string
          total_messages?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          estimated_cost?: number | null
          id?: string
          name?: string
          scheduled_for?: string | null
          status?: string
          total_messages?: number
        }
        Relationships: []
      }
      whatsapp_templates: {
        Row: {
          body: string
          category: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean | null
          name: string
          updated_at: string
        }
        Insert: {
          body: string
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          updated_at?: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      generate_receipt_number: { Args: { prefix?: string }; Returns: string }
      get_batch_student_names: {
        Args: { _batch_id: string }
        Returns: {
          student_id: string
          student_name: string
        }[]
      }
      get_student_id: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_parent_of_student: {
        Args: { _student_id: string; _user_id: string }
        Returns: boolean
      }
      is_student_in_batch: {
        Args: { _batch_id: string; _user_id: string }
        Returns: boolean
      }
      is_student_user: {
        Args: { _student_id: string; _user_id: string }
        Returns: boolean
      }
      is_teacher_of_batch: {
        Args: { _batch_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "teacher" | "parent" | "student" | "finance"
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
      app_role: ["admin", "teacher", "parent", "student", "finance"],
    },
  },
} as const
