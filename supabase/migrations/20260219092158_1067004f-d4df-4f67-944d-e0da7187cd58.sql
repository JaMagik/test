
-- Create task_type_definitions table for editable task/activity types
CREATE TABLE public.task_type_definitions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT DEFAULT '📋',
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  default_due_days INTEGER DEFAULT NULL,
  default_time TEXT DEFAULT '09:00',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.task_type_definitions ENABLE ROW LEVEL SECURITY;

-- RLS policy
CREATE POLICY "Auth users can CRUD task_type_definitions"
  ON public.task_type_definitions
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Seed with existing activity types
INSERT INTO public.task_type_definitions (name, icon, sort_order, default_due_days) VALUES
  ('Telefon', '📞', 0, 0),
  ('Spotkanie', '🤝', 1, 1),
  ('Pomiar', '📐', 2, 3),
  ('Przygotowanie oferty', '📄', 3, 2),
  ('Follow-up', '🔄', 4, 3),
  ('Przygotowanie umowy', '📝', 5, 1),
  ('Wystawienie faktury', '🧾', 6, 1),
  ('Pierwszy telefon', '📞', 7, 0);
