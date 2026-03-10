
-- Mock tests table
CREATE TABLE public.mock_tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  batch_id uuid REFERENCES public.batches(id) ON DELETE CASCADE NOT NULL,
  created_by uuid NOT NULL,
  test_date date,
  start_time timestamp with time zone,
  end_time timestamp with time zone,
  room_id uuid REFERENCES public.rooms(id),
  total_marks integer NOT NULL DEFAULT 0,
  subject text,
  duration_minutes integer NOT NULL DEFAULT 60,
  is_published boolean NOT NULL DEFAULT false,
  instructions text,
  status text NOT NULL DEFAULT 'upcoming',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.mock_tests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage mock_tests" ON public.mock_tests FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Teachers can manage own batch mock_tests" ON public.mock_tests FOR ALL
  USING (public.is_teacher_of_batch(auth.uid(), batch_id))
  WITH CHECK (public.is_teacher_of_batch(auth.uid(), batch_id));

CREATE POLICY "Students can view published mock_tests" ON public.mock_tests FOR SELECT
  USING (is_published = true AND public.is_student_in_batch(auth.uid(), batch_id));

-- Mock test questions
CREATE TABLE public.mock_test_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mock_test_id uuid REFERENCES public.mock_tests(id) ON DELETE CASCADE NOT NULL,
  question_text text NOT NULL,
  question_type text NOT NULL DEFAULT 'mcq',
  options jsonb,
  correct_answer text NOT NULL,
  marks integer NOT NULL DEFAULT 1,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.mock_test_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage mock_test_questions" ON public.mock_test_questions FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Teachers can manage mock_test_questions" ON public.mock_test_questions FOR ALL
  USING (EXISTS (SELECT 1 FROM public.mock_tests mt WHERE mt.id = mock_test_questions.mock_test_id AND public.is_teacher_of_batch(auth.uid(), mt.batch_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.mock_tests mt WHERE mt.id = mock_test_questions.mock_test_id AND public.is_teacher_of_batch(auth.uid(), mt.batch_id)));

CREATE POLICY "Students can view mock_test_questions" ON public.mock_test_questions FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.mock_tests mt WHERE mt.id = mock_test_questions.mock_test_id AND mt.is_published = true AND public.is_student_in_batch(auth.uid(), mt.batch_id)));

-- Mock test attempts
CREATE TABLE public.mock_test_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mock_test_id uuid REFERENCES public.mock_tests(id) ON DELETE CASCADE NOT NULL,
  student_id uuid REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
  answers jsonb DEFAULT '{}'::jsonb,
  total_score numeric DEFAULT 0,
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  submitted_at timestamp with time zone,
  is_submitted boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.mock_test_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage mock_test_attempts" ON public.mock_test_attempts FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Students can manage own mock_test_attempts" ON public.mock_test_attempts FOR ALL
  USING (public.is_student_user(auth.uid(), student_id))
  WITH CHECK (public.is_student_user(auth.uid(), student_id));

CREATE POLICY "Teachers can view batch mock_test_attempts" ON public.mock_test_attempts FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.mock_tests mt WHERE mt.id = mock_test_attempts.mock_test_id AND public.is_teacher_of_batch(auth.uid(), mt.batch_id)));

-- Add default timing to batches
ALTER TABLE public.batches ADD COLUMN IF NOT EXISTS default_start_time time without time zone;
ALTER TABLE public.batches ADD COLUMN IF NOT EXISTS default_end_time time without time zone;

-- Add parent access to timetable_slots
CREATE POLICY "Parents can view timetable" ON public.timetable_slots FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.batch_students bs ON bs.student_id = s.id
    WHERE s.parent_user_id = auth.uid() AND bs.batch_id = timetable_slots.batch_id
  ));
