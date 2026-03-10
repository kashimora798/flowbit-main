CREATE POLICY "Students can view batch peer streaks"
ON public.student_streaks FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM batch_students bs1
    JOIN batch_students bs2 ON bs1.batch_id = bs2.batch_id
    JOIN students s ON s.id = bs1.student_id
    WHERE bs2.student_id = student_streaks.student_id
    AND s.student_user_id = auth.uid()
  )
);