
-- Dictionary for activity goals
CREATE TABLE public.activity_goal_definitions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  label text NOT NULL,
  activity_types text[] NOT NULL DEFAULT '{call,email,meeting}'::text[],
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.activity_goal_definitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage activity_goal_definitions"
  ON public.activity_goal_definitions FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can view activity_goal_definitions"
  ON public.activity_goal_definitions FOR SELECT
  USING (true);

-- Add goal_id to activities
ALTER TABLE public.activities ADD COLUMN goal_id uuid REFERENCES public.activity_goal_definitions(id);

-- Seed some common goals
INSERT INTO public.activity_goal_definitions (label, sort_order) VALUES
  ('Follow-up po ofercie', 1),
  ('Umówienie spotkania', 2),
  ('Prezentacja oferty', 3),
  ('Negocjacje', 4),
  ('Potwierdzenie terminu', 5),
  ('Reklamacja', 6),
  ('Informacja zwrotna', 7);
