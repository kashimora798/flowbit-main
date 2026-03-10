
-- Create storage bucket for hero slide images
INSERT INTO storage.buckets (id, name, public) VALUES ('hero-images', 'hero-images', true);

-- Allow public read access to hero images
CREATE POLICY "Public can view hero images" ON storage.objects
  FOR SELECT USING (bucket_id = 'hero-images');

-- Allow admin to upload/delete hero images
CREATE POLICY "Admin can manage hero images" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'hero-images' AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (bucket_id = 'hero-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));

-- Add about us fields to institute_settings
ALTER TABLE public.institute_settings
  ADD COLUMN IF NOT EXISTS about_vision text,
  ADD COLUMN IF NOT EXISTS about_mission text,
  ADD COLUMN IF NOT EXISTS about_story text,
  ADD COLUMN IF NOT EXISTS about_stats jsonb DEFAULT '[]'::jsonb;
