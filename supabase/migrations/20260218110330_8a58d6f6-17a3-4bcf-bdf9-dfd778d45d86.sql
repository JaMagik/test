
-- Extend activity_type enum with planning types
ALTER TYPE public.activity_type ADD VALUE IF NOT EXISTS 'meeting';
ALTER TYPE public.activity_type ADD VALUE IF NOT EXISTS 'task';
ALTER TYPE public.activity_type ADD VALUE IF NOT EXISTS 'deadline';
ALTER TYPE public.activity_type ADD VALUE IF NOT EXISTS 'lunch';

-- Add planning columns to activities table
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS due_date date;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS due_time time;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS end_time time;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS is_done boolean DEFAULT false;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS priority text DEFAULT 'medium';
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS assigned_to uuid;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS contact_id uuid REFERENCES public.contacts(id);

-- Add index for querying activities by due_date
CREATE INDEX IF NOT EXISTS idx_activities_due_date ON public.activities(due_date);
CREATE INDEX IF NOT EXISTS idx_activities_assigned_to ON public.activities(assigned_to);
CREATE INDEX IF NOT EXISTS idx_activities_is_done ON public.activities(is_done);
