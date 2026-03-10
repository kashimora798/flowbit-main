CREATE POLICY "Students can view tests in their batch"
ON public.tests FOR SELECT
USING (
  is_student_in_batch(auth.uid(), batch_id)
);