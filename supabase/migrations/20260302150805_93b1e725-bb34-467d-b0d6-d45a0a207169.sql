
-- Create online_exams table
CREATE TABLE public.online_exams (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  test_id UUID REFERENCES public.tests(id) ON DELETE SET NULL,
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  created_by UUID NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  instructions TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  results_released BOOLEAN NOT NULL DEFAULT false,
  start_time TIMESTAMP WITH TIME ZONE,
  end_time TIMESTAMP WITH TIME ZONE,
  require_camera BOOLEAN NOT NULL DEFAULT true,
  require_microphone BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create exam_questions table
CREATE TABLE public.exam_questions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  online_exam_id UUID NOT NULL REFERENCES public.online_exams(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL DEFAULT 'mcq',
  options JSONB,
  correct_answer TEXT NOT NULL,
  marks INTEGER NOT NULL DEFAULT 1,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create exam_attempts table
CREATE TABLE public.exam_attempts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  online_exam_id UUID NOT NULL REFERENCES public.online_exams(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  submitted_at TIMESTAMP WITH TIME ZONE,
  answers JSONB DEFAULT '{}'::jsonb,
  auto_score NUMERIC DEFAULT 0,
  total_marks_obtained NUMERIC DEFAULT 0,
  is_submitted BOOLEAN NOT NULL DEFAULT false,
  tab_switch_count INTEGER NOT NULL DEFAULT 0,
  ai_analysis TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.online_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;

-- online_exams RLS
CREATE POLICY "Admin can manage online exams" ON public.online_exams
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Teachers can manage own batch exams" ON public.online_exams
  FOR ALL TO authenticated
  USING (public.is_teacher_of_batch(auth.uid(), batch_id))
  WITH CHECK (public.is_teacher_of_batch(auth.uid(), batch_id));

CREATE POLICY "Students can view published exams in their batch" ON public.online_exams
  FOR SELECT TO authenticated
  USING (
    is_published = true AND EXISTS (
      SELECT 1 FROM public.batch_students bs
      JOIN public.students s ON bs.student_id = s.id
      WHERE bs.batch_id = online_exams.batch_id AND s.student_user_id = auth.uid()
    )
  );

-- exam_questions RLS
CREATE POLICY "Admin can manage exam questions" ON public.exam_questions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Teachers can manage questions for their exams" ON public.exam_questions
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.online_exams oe
    WHERE oe.id = exam_questions.online_exam_id AND public.is_teacher_of_batch(auth.uid(), oe.batch_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.online_exams oe
    WHERE oe.id = exam_questions.online_exam_id AND public.is_teacher_of_batch(auth.uid(), oe.batch_id)
  ));

CREATE POLICY "Students can view questions for published exams" ON public.exam_questions
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.online_exams oe
    JOIN public.batch_students bs ON bs.batch_id = oe.batch_id
    JOIN public.students s ON bs.student_id = s.id
    WHERE oe.id = exam_questions.online_exam_id AND oe.is_published = true AND s.student_user_id = auth.uid()
  ));

-- exam_attempts RLS
CREATE POLICY "Admin can view all attempts" ON public.exam_attempts
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Teachers can view attempts for their batch exams" ON public.exam_attempts
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.online_exams oe
    WHERE oe.id = exam_attempts.online_exam_id AND public.is_teacher_of_batch(auth.uid(), oe.batch_id)
  ));

CREATE POLICY "Students can manage own attempts" ON public.exam_attempts
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.students s WHERE s.id = exam_attempts.student_id AND s.student_user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.students s WHERE s.id = exam_attempts.student_id AND s.student_user_id = auth.uid()
  ));

-- Add updated_at trigger for online_exams
CREATE TRIGGER update_online_exams_updated_at BEFORE UPDATE ON public.online_exams
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
