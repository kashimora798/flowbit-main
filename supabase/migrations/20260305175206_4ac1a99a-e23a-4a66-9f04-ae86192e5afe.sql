
-- 2A: Add topic column to exam_questions and mock_test_questions
ALTER TABLE public.exam_questions ADD COLUMN IF NOT EXISTS topic TEXT;
ALTER TABLE public.mock_test_questions ADD COLUMN IF NOT EXISTS topic TEXT;

-- 2B: Student streaks & XP tracking
CREATE TABLE IF NOT EXISTS public.student_streaks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  xp_points INTEGER NOT NULL DEFAULT 0,
  last_active_date DATE,
  total_tests_taken INTEGER NOT NULL DEFAULT 0,
  total_content_completed INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id)
);

ALTER TABLE public.student_streaks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can view own streaks" ON public.student_streaks
  FOR SELECT TO authenticated
  USING (is_student_user(auth.uid(), student_id));

CREATE POLICY "Students can manage own streaks" ON public.student_streaks
  FOR ALL TO authenticated
  USING (is_student_user(auth.uid(), student_id))
  WITH CHECK (is_student_user(auth.uid(), student_id));

CREATE POLICY "Admin can manage all streaks" ON public.student_streaks
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Teachers can view batch student streaks" ON public.student_streaks
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM batch_students bs
    JOIN batch_teachers bt ON bt.batch_id = bs.batch_id
    WHERE bs.student_id = student_streaks.student_id
    AND bt.teacher_id = auth.uid()
  ));

-- 2D: Discussion forums
CREATE TABLE IF NOT EXISTS public.discussions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  author_id UUID NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_pinned BOOLEAN DEFAULT false,
  is_resolved BOOLEAN DEFAULT false,
  reply_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.discussion_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discussion_id UUID NOT NULL REFERENCES public.discussions(id) ON DELETE CASCADE,
  author_id UUID NOT NULL,
  body TEXT NOT NULL,
  is_accepted BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.discussions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_replies ENABLE ROW LEVEL SECURITY;

-- Discussions: viewable by batch members, creatable by students in batch
CREATE POLICY "View discussions in own batch" ON public.discussions
  FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR is_student_in_batch(auth.uid(), batch_id)
    OR is_teacher_of_batch(auth.uid(), batch_id)
  );

CREATE POLICY "Students can create discussions" ON public.discussions
  FOR INSERT TO authenticated
  WITH CHECK (is_student_in_batch(auth.uid(), batch_id));

CREATE POLICY "Authors can update own discussions" ON public.discussions
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid());

CREATE POLICY "Admin can manage discussions" ON public.discussions
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Discussion replies
CREATE POLICY "View replies in accessible discussions" ON public.discussion_replies
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM discussions d
    WHERE d.id = discussion_replies.discussion_id
    AND (has_role(auth.uid(), 'admin'::app_role) OR is_student_in_batch(auth.uid(), d.batch_id) OR is_teacher_of_batch(auth.uid(), d.batch_id))
  ));

CREATE POLICY "Batch members can create replies" ON public.discussion_replies
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM discussions d
    WHERE d.id = discussion_replies.discussion_id
    AND (is_student_in_batch(auth.uid(), d.batch_id) OR is_teacher_of_batch(auth.uid(), d.batch_id))
  ));

CREATE POLICY "Authors can update own replies" ON public.discussion_replies
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid());

CREATE POLICY "Admin can manage replies" ON public.discussion_replies
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Trigger to update reply_count
CREATE OR REPLACE FUNCTION public.update_discussion_reply_count()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE discussions SET reply_count = reply_count + 1, updated_at = now() WHERE id = NEW.discussion_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE discussions SET reply_count = GREATEST(reply_count - 1, 0), updated_at = now() WHERE id = OLD.discussion_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_update_reply_count
  AFTER INSERT OR DELETE ON public.discussion_replies
  FOR EACH ROW EXECUTE FUNCTION public.update_discussion_reply_count();
