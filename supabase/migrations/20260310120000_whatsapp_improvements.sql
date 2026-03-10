-- Migration to add whatsapp campaign support and interaction tracking

-- Track the last interaction time for the 24-hour window
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS last_whatsapp_interaction TIMESTAMPTZ;

-- Table to orchestrate bulk campaigns
CREATE TABLE IF NOT EXISTS public.whatsapp_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_approval', 'approved', 'processing', 'completed', 'failed')),
    total_messages INTEGER NOT NULL DEFAULT 0,
    estimated_cost NUMERIC(10, 2) DEFAULT 0,
    scheduled_for TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id)
);

-- Add campaign_id to the existing log to link messages
ALTER TABLE public.whatsapp_log ADD COLUMN IF NOT EXISTS campaign_id UUID REFERENCES public.whatsapp_campaigns(id) ON DELETE CASCADE;

-- Add RLS policies for whatsapp_campaigns
ALTER TABLE public.whatsapp_campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow full access to authenticated users on whatsapp_campaigns"
    ON public.whatsapp_campaigns
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);
