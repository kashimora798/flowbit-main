-- Migration: Security & robustness improvements
-- Run this SQL on your Supabase database SQL editor

-- ============================================================
-- 1. Prevent duplicate exam attempts (same student + same exam)
-- ============================================================
-- Clean up existing duplicates using a more robust ROW_NUMBER approach
DELETE FROM exam_attempts
WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (
      PARTITION BY online_exam_id, student_id 
      ORDER BY submitted_at DESC NULLS LAST, created_at DESC
    ) as rn
    FROM exam_attempts
    WHERE is_submitted = true
  ) t WHERE rn > 1
);

-- Add partial unique index
CREATE UNIQUE INDEX IF NOT EXISTS idx_exam_attempts_unique_submitted
ON exam_attempts (online_exam_id, student_id)
WHERE is_submitted = true;

-- ============================================================
-- 2. Prevent duplicate mock test submissions
-- ============================================================
DELETE FROM mock_test_attempts
WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (
      PARTITION BY mock_test_id, student_id 
      ORDER BY submitted_at DESC NULLS LAST, created_at DESC
    ) as rn
    FROM mock_test_attempts
    WHERE is_submitted = true
  ) t WHERE rn > 1
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_mock_test_attempts_unique_submitted
ON mock_test_attempts (mock_test_id, student_id)
WHERE is_submitted = true;

-- ============================================================
-- 3. Server-side receipt number sequence (prevents race condition)
-- ============================================================
CREATE SEQUENCE IF NOT EXISTS receipt_number_seq START WITH 1 INCREMENT BY 1;

-- Sync sequence with existing data
DO $$
DECLARE
  max_num INTEGER;
BEGIN
  -- Extract numeric part of receipt numbers (e.g. RCP-000123 -> 123)
  SELECT COALESCE(MAX(
    CASE 
      WHEN receipt_number ~ '-(\d+)$' 
      THEN CAST(substring(receipt_number from '-(\d+)$') AS INTEGER)
      ELSE 0 
    END
  ), 0) INTO max_num FROM fee_payments;
  
  IF max_num > 0 THEN
    PERFORM setval('receipt_number_seq', max_num);
  END IF;
END $$;

-- Function to generate receipt numbers atomically
CREATE OR REPLACE FUNCTION generate_receipt_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  prefix TEXT;
  seq_val INTEGER;
BEGIN
  SELECT COALESCE(receipt_prefix, 'RCP') INTO prefix
  FROM institute_settings
  LIMIT 1;
  
  seq_val := nextval('receipt_number_seq');
  RETURN prefix || '-' || LPAD(seq_val::TEXT, 6, '0');
END;
$$;

-- ============================================================
-- 4. Fee discount audit log table
-- ============================================================
CREATE TABLE IF NOT EXISTS fee_discount_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  fee_installment_id UUID NOT NULL REFERENCES fee_installments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  discount_amount NUMERIC(10,2) NOT NULL,
  discount_reason TEXT,
  original_amount NUMERIC(10,2) NOT NULL,
  new_amount NUMERIC(10,2) NOT NULL,
  applied_by UUID REFERENCES auth.users(id),
  applied_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS on discount log
DO $$
BEGIN
    ALTER TABLE fee_discount_log ENABLE ROW LEVEL SECURITY;
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;

-- Policies for discount logs
DROP POLICY IF EXISTS "Admin and finance can view discount logs" ON fee_discount_log;
CREATE POLICY "Admin and finance can view discount logs"
ON fee_discount_log FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role IN ('admin', 'finance')
  )
);

DROP POLICY IF EXISTS "Admin and finance can insert discount logs" ON fee_discount_log;
CREATE POLICY "Admin and finance can insert discount logs"
ON fee_discount_log FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role IN ('admin', 'finance')
  )
);

-- ============================================================
-- 5. Prevent exam deletion when attempts exist
-- ============================================================
CREATE OR REPLACE FUNCTION prevent_exam_delete_with_attempts()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  attempt_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO attempt_count
  FROM exam_attempts
  WHERE online_exam_id = OLD.id AND is_submitted = true;
  
  IF attempt_count > 0 THEN
    RAISE EXCEPTION 'Cannot delete exam with % submitted attempt(s). Unpublish instead.', attempt_count;
  END IF;
  
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_exam_delete ON online_exams;
CREATE TRIGGER trg_prevent_exam_delete
BEFORE DELETE ON online_exams
FOR EACH ROW
EXECUTE FUNCTION prevent_exam_delete_with_attempts();

-- ============================================================
-- 6. Add discount columns and validation constraint
-- ============================================================
-- Add columns if they don't exist (prevents ERROR: 42703)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'fee_installments' AND column_name = 'discount_amount') THEN
        ALTER TABLE fee_installments ADD COLUMN discount_amount NUMERIC(10,2) DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'fee_installments' AND column_name = 'discount_reason') THEN
        ALTER TABLE fee_installments ADD COLUMN discount_reason TEXT;
    END IF;
END $$;

-- Ensure discount_amount is never negative
ALTER TABLE fee_installments
DROP CONSTRAINT IF EXISTS chk_discount_not_negative;

ALTER TABLE fee_installments
ADD CONSTRAINT chk_discount_not_negative
CHECK (
  discount_amount IS NULL 
  OR discount_amount >= 0
);

-- ============================================================
-- 7. Prevent negative fee payment amounts
-- ============================================================
ALTER TABLE fee_payments
DROP CONSTRAINT IF EXISTS chk_payment_amount_positive;

ALTER TABLE fee_payments
ADD CONSTRAINT chk_payment_amount_positive
CHECK (amount > 0);
