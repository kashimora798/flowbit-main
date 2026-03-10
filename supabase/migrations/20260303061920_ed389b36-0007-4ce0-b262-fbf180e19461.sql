
CREATE TABLE public.dataset_metadata (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL DEFAULT 'jee',
  years jsonb NOT NULL DEFAULT '[]'::jsonb,
  subjects jsonb NOT NULL DEFAULT '[]'::jsonb,
  topics jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_questions integer NOT NULL DEFAULT 0,
  scanned_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.dataset_metadata ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view dataset_metadata"
ON public.dataset_metadata FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admin can manage dataset_metadata"
ON public.dataset_metadata FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Teachers can manage dataset_metadata"
ON public.dataset_metadata FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'teacher'::app_role))
WITH CHECK (has_role(auth.uid(), 'teacher'::app_role));
