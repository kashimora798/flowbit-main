-- Create storage bucket for student documents (Aadhaar, marksheets)
INSERT INTO storage.buckets (id, name, public) VALUES ('student-documents', 'student-documents', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for student documents
CREATE POLICY "Students can view own documents" ON storage.objects FOR SELECT
USING (bucket_id = 'student-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Students can upload own documents" ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'student-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Students can update own documents" ON storage.objects FOR UPDATE
USING (bucket_id = 'student-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Students can delete own documents" ON storage.objects FOR DELETE
USING (bucket_id = 'student-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Admin can manage all student documents" ON storage.objects FOR ALL
USING (bucket_id = 'student-documents' AND public.has_role(auth.uid(), 'admin'))
WITH CHECK (bucket_id = 'student-documents' AND public.has_role(auth.uid(), 'admin'));

-- Add photo_url and documents columns to students table if not exists
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='students' AND column_name='photo_url') THEN
    ALTER TABLE public.students ADD COLUMN photo_url text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='students' AND column_name='documents') THEN
    ALTER TABLE public.students ADD COLUMN documents jsonb DEFAULT '[]'::jsonb;
  END IF;
END $$;