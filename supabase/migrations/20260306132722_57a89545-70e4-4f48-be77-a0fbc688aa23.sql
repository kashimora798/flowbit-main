-- Allow students to update their own photo_url and documents columns
CREATE POLICY "Students can update own profile photo and documents"
ON public.students
FOR UPDATE
TO authenticated
USING (student_user_id = auth.uid())
WITH CHECK (student_user_id = auth.uid());