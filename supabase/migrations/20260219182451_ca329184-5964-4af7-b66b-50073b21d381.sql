
-- =============================================
-- MODULE 1 ENHANCEMENT: Database Schema Changes
-- =============================================

-- 1. LEADS / INQUIRY TABLE (CRM)
CREATE TABLE public.leads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  full_name TEXT NOT NULL,
  father_name TEXT,
  mother_name TEXT,
  phone TEXT NOT NULL,
  whatsapp TEXT,
  email TEXT,
  current_school TEXT,
  current_class TEXT,
  board TEXT, -- CBSE, UP Board, ICSE
  previous_percentage NUMERIC,
  target_exam TEXT, -- JEE, NEET, Board, etc.
  target_year TEXT,
  course_interested UUID REFERENCES public.courses(id),
  batch_preference TEXT, -- Morning/Evening
  source TEXT NOT NULL DEFAULT 'walk_in', -- walk_in, phone, website, facebook, google_ad, referral, school, newspaper, pamphlet, alumni
  referral_student_id UUID REFERENCES public.students(id),
  stage TEXT NOT NULL DEFAULT 'new_inquiry', -- new_inquiry, contacted, demo_scheduled, demo_attended, negotiation, admission_done, lost
  assigned_to UUID, -- counselor user_id
  follow_up_date DATE,
  notes TEXT,
  lost_reason TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage leads" ON public.leads FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Teachers can view leads" ON public.leads FOR SELECT USING (has_role(auth.uid(), 'teacher'::app_role));

-- 2. ROOMS TABLE
CREATE TABLE public.rooms (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 40,
  room_type TEXT NOT NULL DEFAULT 'regular', -- regular, lab, computer, conference
  equipment TEXT[], -- projector, ac, whiteboard, etc.
  floor TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view rooms" ON public.rooms FOR SELECT USING (true);
CREATE POLICY "Admin can manage rooms" ON public.rooms FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admin can update rooms" ON public.rooms FOR UPDATE USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admin can delete rooms" ON public.rooms FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- 3. TIMETABLE SLOTS TABLE
CREATE TABLE public.timetable_slots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL, -- references auth user id of teacher
  room_id UUID REFERENCES public.rooms(id),
  subject TEXT NOT NULL,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Mon, 6=Sun
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.timetable_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view timetable" ON public.timetable_slots FOR SELECT USING (true);
CREATE POLICY "Admin can manage timetable" ON public.timetable_slots FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admin can update timetable" ON public.timetable_slots FOR UPDATE USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admin can delete timetable" ON public.timetable_slots FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- 4. ENHANCE STUDENTS TABLE with more fields
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS gender TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS aadhaar TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS blood_group TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS whatsapp TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS current_school TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS current_class TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS board TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS previous_percentage NUMERIC;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS target_exam TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS target_year TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS medium TEXT DEFAULT 'hindi';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS lead_id UUID REFERENCES public.leads(id);
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS admission_date DATE DEFAULT CURRENT_DATE;

-- 5. ENHANCE BATCHES TABLE
ALTER TABLE public.batches ADD COLUMN IF NOT EXISTS room_id UUID REFERENCES public.rooms(id);
ALTER TABLE public.batches ADD COLUMN IF NOT EXISTS batch_code TEXT;
ALTER TABLE public.batches ADD COLUMN IF NOT EXISTS session TEXT;
ALTER TABLE public.batches ADD COLUMN IF NOT EXISTS fee_amount NUMERIC DEFAULT 0;

-- 6. TEACHER DETAILS TABLE (extra profile info for teachers)
CREATE TABLE public.teacher_details (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  employee_id TEXT,
  subject_expertise TEXT[],
  sub_topics TEXT[],
  experience_years INTEGER,
  qualification TEXT,
  joining_date DATE,
  salary_amount NUMERIC DEFAULT 0,
  payment_mode TEXT DEFAULT 'bank_transfer',
  bank_name TEXT,
  bank_account TEXT,
  pan TEXT,
  aadhaar TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.teacher_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage teacher details" ON public.teacher_details FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Teachers can view own details" ON public.teacher_details FOR SELECT USING (user_id = auth.uid());

-- 7. LEAD FOLLOW-UPS TABLE
CREATE TABLE public.lead_follow_ups (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  follow_up_type TEXT NOT NULL DEFAULT 'call', -- call, sms, whatsapp, email, meeting
  notes TEXT,
  outcome TEXT, -- interested, not_interested, callback, no_response
  next_follow_up DATE,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.lead_follow_ups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage follow-ups" ON public.lead_follow_ups FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Triggers for updated_at
CREATE TRIGGER update_leads_updated_at BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_rooms_updated_at BEFORE UPDATE ON public.rooms FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_timetable_slots_updated_at BEFORE UPDATE ON public.timetable_slots FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_teacher_details_updated_at BEFORE UPDATE ON public.teacher_details FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
