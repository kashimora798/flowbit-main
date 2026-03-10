
-- Add soft delete columns to critical tables
ALTER TABLE public.batches ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
ALTER TABLE public.fee_structures ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
