
-- Offer templates table for storing device type configurations and their default items
CREATE TABLE public.offer_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'energy',
  description TEXT,
  options JSONB NOT NULL DEFAULT '{}',
  items_template JSONB NOT NULL DEFAULT '[]',
  optional_items JSONB NOT NULL DEFAULT '[]',
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.offer_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD offer_templates"
  ON public.offer_templates FOR ALL
  USING (true) WITH CHECK (true);

CREATE TRIGGER update_offer_templates_updated_at
  BEFORE UPDATE ON public.offer_templates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Add generated_html and template_id to offers table
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS template_id UUID REFERENCES public.offer_templates(id);
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS client_name TEXT;
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS investment_address TEXT;
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS advisor_name TEXT;
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS offer_number TEXT;
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS show_price_net BOOLEAN DEFAULT false;
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS include_price BOOLEAN DEFAULT true;
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS device_config JSONB DEFAULT '{}';
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS optional_items_selected JSONB DEFAULT '[]';
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS validity_days INTEGER DEFAULT 14;
