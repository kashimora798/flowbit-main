-- Auto roll number generation
CREATE OR REPLACE FUNCTION public.generate_roll_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  year_prefix text;
  seq_num int;
  new_roll text;
BEGIN
  IF NEW.roll_number IS NOT NULL AND NEW.roll_number != '' THEN
    RETURN NEW;
  END IF;
  
  year_prefix := to_char(CURRENT_DATE, 'YYYY');
  
  SELECT COALESCE(MAX(
    CASE WHEN roll_number ~ ('^' || year_prefix || '[0-9]+$')
    THEN substring(roll_number from length(year_prefix) + 1)::int
    ELSE 0 END
  ), 0) + 1 INTO seq_num
  FROM public.students
  WHERE roll_number LIKE year_prefix || '%';
  
  new_roll := year_prefix || lpad(seq_num::text, 4, '0');
  NEW.roll_number := new_roll;
  
  RETURN NEW;
END;
$$;

-- Create trigger for auto roll number
DROP TRIGGER IF EXISTS trg_auto_roll_number ON public.students;
CREATE TRIGGER trg_auto_roll_number
  BEFORE INSERT ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_roll_number();

-- Create storage bucket for student photos
INSERT INTO storage.buckets (id, name, public) VALUES ('student-photos', 'student-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for student photos
CREATE POLICY "Anyone can view student photos" ON storage.objects FOR SELECT USING (bucket_id = 'student-photos');
CREATE POLICY "Authenticated users can upload student photos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'student-photos' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can update student photos" ON storage.objects FOR UPDATE USING (bucket_id = 'student-photos' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can delete student photos" ON storage.objects FOR DELETE USING (bucket_id = 'student-photos' AND auth.role() = 'authenticated');