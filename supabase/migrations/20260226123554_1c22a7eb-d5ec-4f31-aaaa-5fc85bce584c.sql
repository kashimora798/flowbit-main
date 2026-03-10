
-- Extend institute_settings with all new columns
ALTER TABLE public.institute_settings
  ADD COLUMN IF NOT EXISTS tagline text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS established_year integer,
  ADD COLUMN IF NOT EXISTS registration_number text,
  ADD COLUMN IF NOT EXISTS institute_type text DEFAULT 'coaching',
  ADD COLUMN IF NOT EXISTS logo_dark_url text,
  ADD COLUMN IF NOT EXISTS favicon_url text,
  ADD COLUMN IF NOT EXISTS color_primary text,
  ADD COLUMN IF NOT EXISTS color_secondary text,
  ADD COLUMN IF NOT EXISTS color_accent text,
  ADD COLUMN IF NOT EXISTS color_background text,
  ADD COLUMN IF NOT EXISTS color_surface text,
  ADD COLUMN IF NOT EXISTS color_text_primary text,
  ADD COLUMN IF NOT EXISTS color_text_secondary text,
  ADD COLUMN IF NOT EXISTS color_success text,
  ADD COLUMN IF NOT EXISTS color_warning text,
  ADD COLUMN IF NOT EXISTS color_error text,
  ADD COLUMN IF NOT EXISTS selected_palette_id text,
  ADD COLUMN IF NOT EXISTS email_support text,
  ADD COLUMN IF NOT EXISTS phone_secondary text,
  ADD COLUMN IF NOT EXISTS whatsapp_number text,
  ADD COLUMN IF NOT EXISTS address_line2 text,
  ADD COLUMN IF NOT EXISTS country text DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS google_maps_embed text,
  ADD COLUMN IF NOT EXISTS facebook_url text,
  ADD COLUMN IF NOT EXISTS instagram_url text,
  ADD COLUMN IF NOT EXISTS youtube_url text,
  ADD COLUMN IF NOT EXISTS twitter_url text,
  ADD COLUMN IF NOT EXISTS linkedin_url text,
  ADD COLUMN IF NOT EXISTS telegram_url text,
  ADD COLUMN IF NOT EXISTS academic_year_start text DEFAULT '04',
  ADD COLUMN IF NOT EXISTS academic_year_end text DEFAULT '03',
  ADD COLUMN IF NOT EXISTS grading_system text DEFAULT 'percentage',
  ADD COLUMN IF NOT EXISTS passing_marks integer DEFAULT 35,
  ADD COLUMN IF NOT EXISTS max_marks integer DEFAULT 100,
  ADD COLUMN IF NOT EXISTS currency text DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS currency_symbol text DEFAULT '₹',
  ADD COLUMN IF NOT EXISTS gst_percentage numeric(5,2),
  ADD COLUMN IF NOT EXISTS late_fee_amount numeric(10,2),
  ADD COLUMN IF NOT EXISTS late_fee_after_days integer DEFAULT 10,
  ADD COLUMN IF NOT EXISTS sms_enabled boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_enabled boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_enabled boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS timezone text DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS setup_completed boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS setup_step_reached integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS setup_completed_at timestamptz;

-- Create setup_wizard_progress table
CREATE TABLE IF NOT EXISTS public.setup_wizard_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institute_id uuid REFERENCES public.institute_settings(id) ON DELETE CASCADE,
  current_step integer DEFAULT 1,
  completed_steps integer[] DEFAULT '{}',
  step_data jsonb DEFAULT '{}',
  last_saved_at timestamptz DEFAULT now()
);

ALTER TABLE public.setup_wizard_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage wizard progress" ON public.setup_wizard_progress
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Create ai_palette_history table
CREATE TABLE IF NOT EXISTS public.ai_palette_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institute_id uuid REFERENCES public.institute_settings(id) ON DELETE CASCADE,
  logo_url text,
  palettes jsonb,
  selected_index integer,
  generated_at timestamptz DEFAULT now(),
  model_used text DEFAULT 'gemini-2.5-flash'
);

ALTER TABLE public.ai_palette_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage palette history" ON public.ai_palette_history
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
