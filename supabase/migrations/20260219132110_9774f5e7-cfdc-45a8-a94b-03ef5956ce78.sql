
-- Create file category definitions table
CREATE TABLE public.file_category_definitions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.file_category_definitions ENABLE ROW LEVEL SECURITY;

-- Admins can manage
CREATE POLICY "Admins can manage file_category_definitions"
ON public.file_category_definitions
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- All authenticated users can view
CREATE POLICY "Authenticated users can view file_category_definitions"
ON public.file_category_definitions
FOR SELECT
USING (true);

-- Seed default categories
INSERT INTO public.file_category_definitions (name, sort_order) VALUES
  ('Projekty', 0),
  ('Zdjęcia', 1),
  ('Umowy', 2),
  ('Faktury', 3),
  ('Inne', 4);
