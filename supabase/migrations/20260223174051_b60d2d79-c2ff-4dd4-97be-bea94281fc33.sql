
-- Create enum-like status for procurement items
CREATE TABLE public.procurement_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  source_offer_id UUID REFERENCES public.offers(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'do_zamowienia',
  eta_date DATE,
  supplier_note TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add constraint for valid statuses
ALTER TABLE public.procurement_items
  ADD CONSTRAINT procurement_items_status_check
  CHECK (status IN ('do_zamowienia', 'zamowione', 'dostepne', 'nie_dotyczy'));

-- Index for fast lookups by deal
CREATE INDEX idx_procurement_items_deal_id ON public.procurement_items(deal_id);
CREATE INDEX idx_procurement_items_source_offer ON public.procurement_items(source_offer_id);

-- Enable RLS
ALTER TABLE public.procurement_items ENABLE ROW LEVEL SECURITY;

-- RLS policy - authenticated users can CRUD
CREATE POLICY "Auth users can CRUD procurement_items"
  ON public.procurement_items
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Updated_at trigger
CREATE TRIGGER update_procurement_items_updated_at
  BEFORE UPDATE ON public.procurement_items
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
