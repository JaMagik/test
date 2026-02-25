
-- Add entity tracking columns to events table for unified timeline
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS entity_type text DEFAULT 'deal';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS entity_id uuid;
