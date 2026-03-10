
-- Demo classes table for scheduling demo classes for leads
CREATE TABLE public.demo_classes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  batch_id UUID REFERENCES public.batches(id),
  scheduled_date DATE NOT NULL,
  scheduled_time TIME NOT NULL DEFAULT '10:00:00',
  status TEXT NOT NULL DEFAULT 'scheduled',
  teacher_id UUID,
  room_id UUID REFERENCES public.rooms(id),
  notes TEXT,
  feedback TEXT,
  attended BOOLEAN DEFAULT false,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.demo_classes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage demo classes" ON public.demo_classes FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Teachers can view demo classes" ON public.demo_classes FOR SELECT USING (has_role(auth.uid(), 'teacher'::app_role));

-- Add trigger for updated_at
CREATE TRIGGER update_demo_classes_updated_at
BEFORE UPDATE ON public.demo_classes
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add mother_name to leads table (needed for admission)
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS mother_name TEXT;
