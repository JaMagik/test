
-- Add deferred columns to deals
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS is_deferred boolean DEFAULT false;
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS deferred_until timestamptz;
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS deferred_reason text;

-- Create deferred_reasons table (configurable checklist for "Na później")
CREATE TABLE IF NOT EXISTS public.deferred_reasons (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.deferred_reasons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD deferred_reasons" ON public.deferred_reasons FOR ALL USING (true) WITH CHECK (true);

-- Insert default deferred reasons
INSERT INTO public.deferred_reasons (name, sort_order) VALUES
  ('Brak budżetu w tym momencie', 1),
  ('Klient potrzebuje czasu na decyzję', 2),
  ('Czeka na pozwolenie/dokumenty', 3),
  ('Sezonowość - nieodpowiedni okres', 4),
  ('Inne priorytety klienta', 5);
