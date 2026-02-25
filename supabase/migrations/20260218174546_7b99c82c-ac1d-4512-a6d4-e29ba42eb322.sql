
-- Add installation scheduling fields to deals
ALTER TABLE public.deals 
ADD COLUMN IF NOT EXISTS installation_start_date date,
ADD COLUMN IF NOT EXISTS installation_duration_days integer DEFAULT 1,
ADD COLUMN IF NOT EXISTS installation_team text;
