
-- Add payment_type column to deals to store financing info
-- Format: JSON array like ["gotowka", "dotacja"] with sub-options
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS payment_type jsonb DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.deals.payment_type IS 'Payment/financing type info e.g. [{"type":"gotowka","subtype":"modernizacja"},{"type":"dotacja","subtype":"prefinansowanie"}]';
