
-- Reaction channels dictionary
CREATE TABLE public.reaction_channels (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.reaction_channels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can read reaction_channels" ON public.reaction_channels FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage reaction_channels" ON public.reaction_channels FOR ALL USING (public.is_admin_direct(auth.uid()));

-- Reaction topics dictionary
CREATE TABLE public.reaction_topics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.reaction_topics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can read reaction_topics" ON public.reaction_topics FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage reaction_topics" ON public.reaction_topics FOR ALL USING (public.is_admin_direct(auth.uid()));

-- Reaction outcomes dictionary
CREATE TABLE public.reaction_outcomes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.reaction_outcomes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can read reaction_outcomes" ON public.reaction_outcomes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage reaction_outcomes" ON public.reaction_outcomes FOR ALL USING (public.is_admin_direct(auth.uid()));

-- Seed default data
INSERT INTO public.reaction_channels (name, sort_order) VALUES
  ('Telefon', 0), ('E-mail', 1), ('SMS', 2), ('W biurze', 3), ('Inne', 4);

INSERT INTO public.reaction_topics (name, sort_order) VALUES
  ('Kontakt / kwalifikacja', 0), ('Oferta', 1), ('Dokumenty', 2), ('Termin', 3), ('Pytania', 4), ('Rezygnacja', 5), ('Inne', 6);

INSERT INTO public.reaction_outcomes (name, sort_order) VALUES
  ('Zainteresowany', 0), ('Chce zmian (kolejna oferta)', 1), ('Odmowa', 2), ('Na później', 3), ('Do oddzwonienia', 4), ('Inne', 5);
