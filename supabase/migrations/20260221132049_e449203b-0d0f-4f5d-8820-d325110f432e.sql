
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS sent_at timestamp with time zone;
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS sent_by uuid;
