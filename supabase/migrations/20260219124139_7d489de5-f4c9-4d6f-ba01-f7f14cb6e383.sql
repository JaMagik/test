-- Add status column to activities: open, done, canceled
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open';

-- Backfill existing data
UPDATE public.activities SET status = 'done' WHERE is_done = true;
UPDATE public.activities SET status = 'open' WHERE is_done = false OR is_done IS NULL;