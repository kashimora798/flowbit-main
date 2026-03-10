
CREATE TABLE public.fee_discounts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  fee_structure_id UUID NOT NULL REFERENCES public.fee_structures(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  discount_type TEXT NOT NULL DEFAULT 'percentage',
  value NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.fee_discounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage fee discounts"
  ON public.fee_discounts FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Finance can manage fee discounts"
  ON public.fee_discounts FOR ALL
  USING (has_role(auth.uid(), 'finance'::app_role))
  WITH CHECK (has_role(auth.uid(), 'finance'::app_role));

CREATE POLICY "Authenticated can view fee discounts"
  ON public.fee_discounts FOR SELECT
  USING (true);
