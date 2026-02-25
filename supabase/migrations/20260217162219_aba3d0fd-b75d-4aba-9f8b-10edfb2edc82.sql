-- Add description field to contact_phones for storing who the phone belongs to
ALTER TABLE public.contact_phones ADD COLUMN IF NOT EXISTS description text;

-- Create lost_reasons table for configurable checklist when deal is lost
CREATE TABLE IF NOT EXISTS public.lost_reasons (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.lost_reasons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD lost_reasons"
  ON public.lost_reasons
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Insert some default lost reasons
INSERT INTO public.lost_reasons (name, sort_order) VALUES
  ('Za wysoka cena', 0),
  ('Wybrano konkurencję', 1),
  ('Brak budżetu', 2),
  ('Zmiana planów', 3),
  ('Brak kontaktu', 4),
  ('Inny powód', 5);