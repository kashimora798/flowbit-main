CREATE OR REPLACE FUNCTION public.get_batch_student_names(_batch_id uuid)
RETURNS TABLE(student_id uuid, student_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id, COALESCE(s.name, p.full_name, 'Student')::text
  FROM batch_students bs
  JOIN students s ON s.id = bs.student_id
  LEFT JOIN profiles p ON p.id = s.student_user_id
  WHERE bs.batch_id = _batch_id;
$$;