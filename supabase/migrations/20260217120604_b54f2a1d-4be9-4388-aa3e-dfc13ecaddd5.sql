
-- Custom field definitions (configurable in settings)
CREATE TABLE public.deal_custom_field_definitions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  field_type TEXT NOT NULL DEFAULT 'text', -- text, number, date, select, checkbox, label
  options JSONB DEFAULT '[]'::jsonb, -- for select type: [{value, label}]
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  show_on_card BOOLEAN DEFAULT false,
  show_inside BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.deal_custom_field_definitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD deal_custom_field_definitions"
  ON public.deal_custom_field_definitions FOR ALL
  USING (true) WITH CHECK (true);

-- Custom field values per deal
CREATE TABLE public.deal_custom_field_values (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  field_id UUID NOT NULL REFERENCES public.deal_custom_field_definitions(id) ON DELETE CASCADE,
  value TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(deal_id, field_id)
);

ALTER TABLE public.deal_custom_field_values ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD deal_custom_field_values"
  ON public.deal_custom_field_values FOR ALL
  USING (true) WITH CHECK (true);

-- Add source/acquisition method to deals
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS source TEXT;

-- Insert some default custom fields
INSERT INTO public.deal_custom_field_definitions (name, field_type, sort_order, show_inside, show_on_card) VALUES
  ('Inwestycja', 'select', 1, true, false),
  ('Data zapytania', 'date', 2, true, true),
  ('Pozyskany', 'select', 3, true, false),
  ('Status dotacji', 'select', 4, true, false),
  ('Lp. umowy dotac', 'text', 5, true, false),
  ('WOD', 'date', 6, true, false),
  ('WOP1', 'date', 7, true, false),
  ('Data PV zgłosz', 'date', 8, true, false),
  ('Źródło ciepła', 'select', 9, true, false);
