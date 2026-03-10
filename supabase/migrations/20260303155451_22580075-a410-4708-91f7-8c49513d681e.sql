
-- Create testimonials table
CREATE TABLE public.testimonials (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  exam TEXT,
  result TEXT,
  quote TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

-- Public can view active testimonials
CREATE POLICY "Public can view active testimonials"
  ON public.testimonials
  FOR SELECT
  USING (is_active = true);

-- Admin can manage all testimonials
CREATE POLICY "Admin can manage testimonials"
  ON public.testimonials
  FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Add page_content column to institute_settings
ALTER TABLE public.institute_settings ADD COLUMN IF NOT EXISTS page_content JSONB DEFAULT '{}';
