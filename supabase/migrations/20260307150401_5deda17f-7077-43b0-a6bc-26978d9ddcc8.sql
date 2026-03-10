-- Add negative marking to mock_tests and online_exams
ALTER TABLE public.mock_tests ADD COLUMN IF NOT EXISTS negative_marks NUMERIC DEFAULT 0;
ALTER TABLE public.online_exams ADD COLUMN IF NOT EXISTS negative_marks NUMERIC DEFAULT 0;

-- Add duration_seconds to lms_content for engagement tracking
ALTER TABLE public.lms_content ADD COLUMN IF NOT EXISTS duration_seconds INTEGER DEFAULT 0;