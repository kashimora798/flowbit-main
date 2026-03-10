
-- Helper function: is_student_in_batch (needed for LMS RLS)
CREATE OR REPLACE FUNCTION public.is_student_in_batch(_user_id uuid, _batch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.batch_students bs
    JOIN public.students s ON s.id = bs.student_id
    WHERE bs.batch_id = _batch_id AND s.student_user_id = _user_id
  );
$$;

-- Helper: get student_id from user_id
CREATE OR REPLACE FUNCTION public.get_student_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.students WHERE student_user_id = _user_id LIMIT 1;
$$;

-- 1. lms_chapters
CREATE TABLE public.lms_chapters (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  batch_id uuid NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  display_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.lms_chapters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access lms_chapters" ON public.lms_chapters FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Teachers can manage chapters for their batches" ON public.lms_chapters FOR ALL
  USING (is_teacher_of_batch(auth.uid(), batch_id))
  WITH CHECK (is_teacher_of_batch(auth.uid(), batch_id));

CREATE POLICY "Students can view published chapters in their batch" ON public.lms_chapters FOR SELECT
  USING (is_published = true AND is_student_in_batch(auth.uid(), batch_id));

-- 2. lms_content
CREATE TABLE public.lms_content (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chapter_id uuid NOT NULL REFERENCES public.lms_chapters(id) ON DELETE CASCADE,
  title text NOT NULL,
  content_type text NOT NULL DEFAULT 'notes',
  description text,
  file_url text,
  video_url text,
  scheduled_date date,
  display_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.lms_content ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access lms_content" ON public.lms_content FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Teachers can manage content for their batch chapters" ON public.lms_content FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.lms_chapters ch
    WHERE ch.id = lms_content.chapter_id AND is_teacher_of_batch(auth.uid(), ch.batch_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.lms_chapters ch
    WHERE ch.id = lms_content.chapter_id AND is_teacher_of_batch(auth.uid(), ch.batch_id)
  ));

CREATE POLICY "Students can view published content in their batch" ON public.lms_content FOR SELECT
  USING (
    is_published = true
    AND (scheduled_date IS NULL OR scheduled_date <= CURRENT_DATE)
    AND EXISTS (
      SELECT 1 FROM public.lms_chapters ch
      WHERE ch.id = lms_content.chapter_id
        AND ch.is_published = true
        AND is_student_in_batch(auth.uid(), ch.batch_id)
    )
  );

-- 3. lms_progress
CREATE TABLE public.lms_progress (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  content_id uuid NOT NULL REFERENCES public.lms_content(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'not_started',
  completed_at timestamp with time zone,
  time_spent_seconds integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(student_id, content_id)
);

ALTER TABLE public.lms_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access lms_progress" ON public.lms_progress FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Students can manage own progress" ON public.lms_progress FOR ALL
  USING (is_student_user(auth.uid(), student_id))
  WITH CHECK (is_student_user(auth.uid(), student_id));

CREATE POLICY "Teachers can view progress for their batches" ON public.lms_progress FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.lms_content lc
    JOIN public.lms_chapters ch ON ch.id = lc.chapter_id
    WHERE lc.id = lms_progress.content_id AND is_teacher_of_batch(auth.uid(), ch.batch_id)
  ));

-- Triggers for updated_at
CREATE TRIGGER update_lms_chapters_updated_at BEFORE UPDATE ON public.lms_chapters
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_lms_content_updated_at BEFORE UPDATE ON public.lms_content
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_lms_progress_updated_at BEFORE UPDATE ON public.lms_progress
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
