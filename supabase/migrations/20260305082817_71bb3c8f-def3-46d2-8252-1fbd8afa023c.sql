
-- Create whatsapp_templates table
CREATE TABLE public.whatsapp_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  body text NOT NULL,
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Create whatsapp_log table
CREATE TABLE public.whatsapp_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid REFERENCES public.whatsapp_templates(id),
  student_id uuid REFERENCES public.students(id),
  recipient_phone text NOT NULL,
  recipient_name text NOT NULL DEFAULT '',
  message_body text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  status text NOT NULL DEFAULT 'pending',
  sent_at timestamptz,
  sent_by uuid REFERENCES auth.users(id),
  batch_id uuid REFERENCES public.batches(id),
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.whatsapp_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_log ENABLE ROW LEVEL SECURITY;

-- RLS for whatsapp_templates
CREATE POLICY "Admin can manage templates" ON public.whatsapp_templates FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Finance can view templates" ON public.whatsapp_templates FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'finance'::app_role));

CREATE POLICY "Teachers can view templates" ON public.whatsapp_templates FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'teacher'::app_role));

-- RLS for whatsapp_log
CREATE POLICY "Admin can manage logs" ON public.whatsapp_log FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Finance can manage logs" ON public.whatsapp_log FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'finance'::app_role))
  WITH CHECK (has_role(auth.uid(), 'finance'::app_role));

CREATE POLICY "Teachers can view batch logs" ON public.whatsapp_log FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'teacher'::app_role) AND batch_id IS NOT NULL AND is_teacher_of_batch(auth.uid(), batch_id));

-- Updated_at trigger
CREATE TRIGGER update_whatsapp_templates_updated_at BEFORE UPDATE ON public.whatsapp_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Seed default templates
INSERT INTO public.whatsapp_templates (name, category, body) VALUES
  ('Daily Absence Alert', 'attendance', 'Dear {{father_name}}, your ward {{student_name}} was absent today ({{date}}) from {{batch_name}}. Please contact us if needed. - {{institute_name}}'),
  ('Fee Overdue Reminder', 'fee_reminder', 'Dear Parent, fee of ₹{{fee_due}} for {{student_name}} ({{batch_name}}) was due on {{due_date}}. Kindly clear the dues. - {{institute_name}}'),
  ('Test Score Notification', 'test_result', 'Dear {{father_name}}, {{student_name}} scored {{last_test_score}}/{{total_marks}} in {{test_name}} ({{batch_name}}). - {{institute_name}}'),
  ('Weekly Summary', 'weekly_report', E'Weekly Report - {{student_name}}\nAttendance: {{attendance_percentage}}%\nTests: {{test_summary}}\nFee Status: {{fee_status}}\n- {{institute_name}}'),
  ('Admission Confirmation', 'admission', 'Welcome! {{student_name}} has been admitted to {{batch_name}}. Roll No: {{roll_number}}. - {{institute_name}}'),
  ('Custom Message', 'general', 'Dear {{father_name}}, {{custom_message}} - {{institute_name}}');
