
-- Question Bank table
CREATE TABLE public.question_bank (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_by UUID NOT NULL,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  topic TEXT,
  sub_topic TEXT,
  difficulty TEXT NOT NULL DEFAULT 'medium',
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL DEFAULT 'mcq',
  options JSONB,
  correct_answer TEXT NOT NULL,
  marks INTEGER NOT NULL DEFAULT 1,
  explanation TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  source_year TEXT,
  tags TEXT[] DEFAULT '{}',
  is_shared BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Question Bank Usage tracking
CREATE TABLE public.question_bank_usage (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  question_bank_id UUID NOT NULL REFERENCES public.question_bank(id) ON DELETE CASCADE,
  online_exam_id UUID NOT NULL REFERENCES public.online_exams(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.question_bank ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_bank_usage ENABLE ROW LEVEL SECURITY;

-- RLS for question_bank
CREATE POLICY "Teachers can view own questions"
  ON public.question_bank FOR SELECT
  TO authenticated
  USING (created_by = auth.uid());

CREATE POLICY "Teachers can view shared questions"
  ON public.question_bank FOR SELECT
  TO authenticated
  USING (is_shared = true AND has_role(auth.uid(), 'teacher'));

CREATE POLICY "Teachers can insert own questions"
  ON public.question_bank FOR INSERT
  TO authenticated
  WITH CHECK (created_by = auth.uid() AND has_role(auth.uid(), 'teacher'));

CREATE POLICY "Teachers can update own questions"
  ON public.question_bank FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid() AND has_role(auth.uid(), 'teacher'));

CREATE POLICY "Teachers can delete own questions"
  ON public.question_bank FOR DELETE
  TO authenticated
  USING (created_by = auth.uid() AND has_role(auth.uid(), 'teacher'));

CREATE POLICY "Admin full access question_bank"
  ON public.question_bank FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- RLS for question_bank_usage
CREATE POLICY "Teachers can manage usage for their batch exams"
  ON public.question_bank_usage FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.online_exams oe
      WHERE oe.id = question_bank_usage.online_exam_id
      AND is_teacher_of_batch(auth.uid(), oe.batch_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.online_exams oe
      WHERE oe.id = question_bank_usage.online_exam_id
      AND is_teacher_of_batch(auth.uid(), oe.batch_id)
    )
  );

CREATE POLICY "Admin full access question_bank_usage"
  ON public.question_bank_usage FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Updated_at trigger
CREATE TRIGGER update_question_bank_updated_at
  BEFORE UPDATE ON public.question_bank
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
