
-- Phase 1: Complete database migration

-- 1. Add 'student' to app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'student';

-- 2. Add columns to students table
ALTER TABLE public.students 
  ADD COLUMN IF NOT EXISTS student_user_id uuid,
  ADD COLUMN IF NOT EXISTS roll_number text,
  ADD COLUMN IF NOT EXISTS student_code text,
  ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;

-- 3. Add columns to courses table
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS duration text,
  ADD COLUMN IF NOT EXISTS code text,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;

-- 4. Add session_id to batches
ALTER TABLE public.batches
  ADD COLUMN IF NOT EXISTS session_id uuid;

-- 5. Add subject_id to timetable_slots
ALTER TABLE public.timetable_slots
  ADD COLUMN IF NOT EXISTS subject_id uuid;

-- 6. Create institute_settings table
CREATE TABLE public.institute_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '',
  logo_url text,
  email text,
  phone text,
  address text,
  city text,
  state text,
  pincode text,
  gst_number text,
  pan_number text,
  website text,
  receipt_prefix text DEFAULT 'RCP',
  working_days text[] DEFAULT ARRAY['Mon','Tue','Wed','Thu','Fri','Sat'],
  working_hours_start time DEFAULT '08:00',
  working_hours_end time DEFAULT '18:00',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.institute_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view settings" ON public.institute_settings FOR SELECT USING (true);
CREATE POLICY "Admin can manage settings" ON public.institute_settings FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update settings" ON public.institute_settings FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete settings" ON public.institute_settings FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- 7. Create academic_sessions table
CREATE TABLE public.academic_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_current boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.academic_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view sessions" ON public.academic_sessions FOR SELECT USING (true);
CREATE POLICY "Admin can manage sessions" ON public.academic_sessions FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update sessions" ON public.academic_sessions FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete sessions" ON public.academic_sessions FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- Add FK from batches to academic_sessions
ALTER TABLE public.batches
  ADD CONSTRAINT batches_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.academic_sessions(id);

-- 8. Create subjects table
CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text,
  course_id uuid REFERENCES public.courses(id),
  color text DEFAULT '#3B82F6',
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view subjects" ON public.subjects FOR SELECT USING (true);
CREATE POLICY "Admin can manage subjects" ON public.subjects FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update subjects" ON public.subjects FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete subjects" ON public.subjects FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- Add FK from timetable_slots to subjects
ALTER TABLE public.timetable_slots
  ADD CONSTRAINT timetable_slots_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id);

-- 9. Create holidays table
CREATE TABLE public.holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  date date NOT NULL,
  holiday_type text DEFAULT 'public',
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view holidays" ON public.holidays FOR SELECT USING (true);
CREATE POLICY "Admin can manage holidays" ON public.holidays FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update holidays" ON public.holidays FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete holidays" ON public.holidays FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- 10. Create fee_structures table
CREATE TABLE public.fee_structures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  course_id uuid REFERENCES public.courses(id),
  batch_id uuid REFERENCES public.batches(id),
  total_amount numeric NOT NULL DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.fee_structures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view fee structures" ON public.fee_structures FOR SELECT USING (true);
CREATE POLICY "Admin can manage fee structures" ON public.fee_structures FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update fee structures" ON public.fee_structures FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete fee structures" ON public.fee_structures FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- 11. Create fee_components table
CREATE TABLE public.fee_components (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fee_structure_id uuid NOT NULL REFERENCES public.fee_structures(id) ON DELETE CASCADE,
  name text NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.fee_components ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view fee components" ON public.fee_components FOR SELECT USING (true);
CREATE POLICY "Admin can manage fee components" ON public.fee_components FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update fee components" ON public.fee_components FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete fee components" ON public.fee_components FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- 12. Create fee_installments table
CREATE TABLE public.fee_installments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  fee_structure_id uuid NOT NULL REFERENCES public.fee_structures(id),
  installment_number integer NOT NULL DEFAULT 1,
  amount numeric NOT NULL DEFAULT 0,
  due_date date NOT NULL,
  status text DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.fee_installments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View fee installments" ON public.fee_installments FOR SELECT 
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'teacher') OR public.is_parent_of_student(auth.uid(), student_id));
CREATE POLICY "Admin can manage fee installments" ON public.fee_installments FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update fee installments" ON public.fee_installments FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete fee installments" ON public.fee_installments FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- 13. Create fee_payments table
CREATE TABLE public.fee_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id),
  fee_installment_id uuid REFERENCES public.fee_installments(id),
  amount numeric NOT NULL DEFAULT 0,
  payment_mode text DEFAULT 'cash',
  receipt_number text,
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  collected_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.fee_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View fee payments" ON public.fee_payments FOR SELECT 
  USING (public.has_role(auth.uid(), 'admin') OR public.is_parent_of_student(auth.uid(), student_id));
CREATE POLICY "Admin can manage fee payments" ON public.fee_payments FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update fee payments" ON public.fee_payments FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete fee payments" ON public.fee_payments FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- 14. Create student_documents table
CREATE TABLE public.student_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  document_type text NOT NULL,
  file_url text,
  is_verified boolean DEFAULT false,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.student_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View student documents" ON public.student_documents FOR SELECT 
  USING (public.has_role(auth.uid(), 'admin') OR public.is_parent_of_student(auth.uid(), student_id));
CREATE POLICY "Admin can manage student documents" ON public.student_documents FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update student documents" ON public.student_documents FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete student documents" ON public.student_documents FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- 15. Create is_student_user function for RLS
CREATE OR REPLACE FUNCTION public.is_student_user(_user_id uuid, _student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.students
    WHERE id = _student_id AND student_user_id = _user_id
  );
$$;

-- 16. Update students SELECT policy to include student role
DROP POLICY IF EXISTS "Admin and teachers can view all students" ON public.students;
CREATE POLICY "View students" ON public.students FOR SELECT
  USING (
    public.has_role(auth.uid(), 'admin') 
    OR public.has_role(auth.uid(), 'teacher') 
    OR parent_user_id = auth.uid()
    OR student_user_id = auth.uid()
  );

-- 17. Update attendance SELECT to include student
DROP POLICY IF EXISTS "View attendance" ON public.attendance;
CREATE POLICY "View attendance" ON public.attendance FOR SELECT
  USING (
    public.has_role(auth.uid(), 'admin') 
    OR public.is_teacher_of_batch(auth.uid(), batch_id) 
    OR public.is_parent_of_student(auth.uid(), student_id)
    OR public.is_student_user(auth.uid(), student_id)
  );

-- 18. Update test_scores SELECT to include student
DROP POLICY IF EXISTS "View test scores" ON public.test_scores;
CREATE POLICY "View test scores" ON public.test_scores FOR SELECT
  USING (
    public.has_role(auth.uid(), 'admin') 
    OR EXISTS (SELECT 1 FROM tests t WHERE t.id = test_scores.test_id AND public.is_teacher_of_batch(auth.uid(), t.batch_id))
    OR public.is_parent_of_student(auth.uid(), student_id)
    OR public.is_student_user(auth.uid(), student_id)
  );

-- 19. Update fee_installments SELECT to include student
DROP POLICY IF EXISTS "View fee installments" ON public.fee_installments;
CREATE POLICY "View fee installments" ON public.fee_installments FOR SELECT
  USING (
    public.has_role(auth.uid(), 'admin') 
    OR public.has_role(auth.uid(), 'teacher')
    OR public.is_parent_of_student(auth.uid(), student_id)
    OR public.is_student_user(auth.uid(), student_id)
  );

-- 20. Update fee_payments SELECT to include student
DROP POLICY IF EXISTS "View fee payments" ON public.fee_payments;
CREATE POLICY "View fee payments" ON public.fee_payments FOR SELECT
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.is_parent_of_student(auth.uid(), student_id)
    OR public.is_student_user(auth.uid(), student_id)
  );

-- 21. Update student_documents SELECT to include student
DROP POLICY IF EXISTS "View student documents" ON public.student_documents;
CREATE POLICY "View student documents" ON public.student_documents FOR SELECT
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.is_parent_of_student(auth.uid(), student_id)
    OR public.is_student_user(auth.uid(), student_id)
  );

-- 22. Create storage bucket for documents
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', true);

CREATE POLICY "Authenticated can view documents" ON storage.objects FOR SELECT USING (bucket_id = 'documents');
CREATE POLICY "Admin can upload documents" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'documents' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update documents" ON storage.objects FOR UPDATE USING (bucket_id = 'documents' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete documents" ON storage.objects FOR DELETE USING (bucket_id = 'documents' AND public.has_role(auth.uid(), 'admin'));

-- 23. Add update triggers for new tables
CREATE TRIGGER update_institute_settings_updated_at BEFORE UPDATE ON public.institute_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_academic_sessions_updated_at BEFORE UPDATE ON public.academic_sessions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_subjects_updated_at BEFORE UPDATE ON public.subjects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_fee_structures_updated_at BEFORE UPDATE ON public.fee_structures FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_fee_installments_updated_at BEFORE UPDATE ON public.fee_installments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 24. Insert default institute settings row
INSERT INTO public.institute_settings (name) VALUES ('My Institute');
