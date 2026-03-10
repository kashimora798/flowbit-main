
-- Create junction table for many-to-many subjects <-> courses
CREATE TABLE public.course_subjects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(course_id, subject_id)
);

-- Enable RLS
ALTER TABLE public.course_subjects ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Admin can manage course_subjects"
ON public.course_subjects FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated can view course_subjects"
ON public.course_subjects FOR SELECT
TO authenticated
USING (true);

-- Migrate existing subject->course links to the junction table
INSERT INTO public.course_subjects (course_id, subject_id)
SELECT course_id, id FROM public.subjects WHERE course_id IS NOT NULL
ON CONFLICT DO NOTHING;
