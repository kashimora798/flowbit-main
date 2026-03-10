-- Migration: Add extra fields to institute_settings for better onboarding insights

DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='institute_settings' AND column_name='student_count_estimate') THEN
    ALTER TABLE institute_settings ADD COLUMN student_count_estimate text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='institute_settings' AND column_name='branch_count') THEN
    ALTER TABLE institute_settings ADD COLUMN branch_count integer DEFAULT 1;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='institute_settings' AND column_name='features_wanted') THEN
    ALTER TABLE institute_settings ADD COLUMN features_wanted text[] DEFAULT '{}'::text[];
  END IF;
END $$;
