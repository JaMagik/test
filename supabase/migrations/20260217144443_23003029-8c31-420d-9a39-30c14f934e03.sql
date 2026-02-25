
-- Add client_id to comments table for client-level comments
ALTER TABLE public.comments ADD COLUMN IF NOT EXISTS client_id uuid REFERENCES public.clients(id);

-- Create scope_type_definitions table for configurable scope types with colors
CREATE TABLE public.scope_type_definitions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#3b82f6',
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.scope_type_definitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD scope_type_definitions"
  ON public.scope_type_definitions FOR ALL USING (true) WITH CHECK (true);

-- Seed default scope types from existing enum values
INSERT INTO public.scope_type_definitions (name, color, sort_order) VALUES
  ('Pompa ciepła / Kocioł', '#ef4444', 0),
  ('Okna', '#3b82f6', 1),
  ('Drzwi', '#8b5cf6', 2),
  ('Rekuperacja', '#10b981', 3),
  ('Hydraulika', '#f59e0b', 4),
  ('Termomodernizacja', '#06b6d4', 5),
  ('Inne', '#6b7280', 6);

-- Add scope_types column (text array) to deals for multi-select
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS scope_types text[] DEFAULT '{}';
