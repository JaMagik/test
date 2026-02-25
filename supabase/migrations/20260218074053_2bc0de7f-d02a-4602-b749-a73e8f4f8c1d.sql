
-- Add category and power columns to products
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'other';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS power text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS brand text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sort_order integer DEFAULT 0;

-- Create index for category filtering
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
