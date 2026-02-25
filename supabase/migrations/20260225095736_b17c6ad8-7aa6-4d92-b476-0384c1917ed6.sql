-- Add columns for enhanced deferral logic
ALTER TABLE public.deals 
  ADD COLUMN IF NOT EXISTS do_not_contact boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS do_not_contact_until date,
  ADD COLUMN IF NOT EXISTS deferred_from_stage_id uuid REFERENCES public.pipeline_stages(id);
