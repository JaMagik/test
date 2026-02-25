-- Add completed_at column to track when an activity was physically completed
ALTER TABLE public.activities ADD COLUMN completed_at timestamp with time zone DEFAULT NULL;

-- Backfill: set completed_at for already-done activities based on updated_at or created_at
UPDATE public.activities SET completed_at = now() WHERE status = 'done' AND completed_at IS NULL;