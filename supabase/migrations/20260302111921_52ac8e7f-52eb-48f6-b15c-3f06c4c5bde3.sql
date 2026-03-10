
ALTER TABLE public.fee_structures
  ADD COLUMN IF NOT EXISTS billing_type text NOT NULL DEFAULT 'yearly',
  ADD COLUMN IF NOT EXISTS monthly_amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS duration_months integer NOT NULL DEFAULT 12;
