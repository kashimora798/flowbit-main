
-- Syllabus plan table for tracking chapter-wise targets per batch
CREATE TABLE public.syllabus_plan (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  chapter_id UUID NOT NULL REFERENCES public.lms_chapters(id) ON DELETE CASCADE,
  target_date DATE NOT NULL,
  is_completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(batch_id, chapter_id)
);

ALTER TABLE public.syllabus_plan ENABLE ROW LEVEL SECURITY;

-- Admin full access
CREATE POLICY "Admin can manage syllabus_plan"
  ON public.syllabus_plan FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Teachers can manage syllabus for their batches
CREATE POLICY "Teachers can manage syllabus for their batches"
  ON public.syllabus_plan FOR ALL
  USING (is_teacher_of_batch(auth.uid(), batch_id))
  WITH CHECK (is_teacher_of_batch(auth.uid(), batch_id));

-- Students can view syllabus for their batches
CREATE POLICY "Students can view syllabus"
  ON public.syllabus_plan FOR SELECT
  USING (is_student_in_batch(auth.uid(), batch_id));
