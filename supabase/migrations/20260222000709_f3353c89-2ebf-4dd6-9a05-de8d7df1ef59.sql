
-- =============================================
-- Checklist Templates & Items (Settings / Admin)
-- =============================================
CREATE TABLE public.checklist_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.checklist_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage checklist_templates" ON public.checklist_templates
  FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated users can view checklist_templates" ON public.checklist_templates
  FOR SELECT USING (true);

CREATE TABLE public.checklist_template_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  template_id UUID NOT NULL REFERENCES public.checklist_templates(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  is_required BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.checklist_template_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage checklist_template_items" ON public.checklist_template_items
  FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated users can view checklist_template_items" ON public.checklist_template_items
  FOR SELECT USING (true);

-- =============================================
-- Checklist Runs (per deal instances)
-- =============================================
CREATE TABLE public.checklist_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES public.checklist_templates(id),
  activity_id UUID REFERENCES public.activities(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);
ALTER TABLE public.checklist_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD checklist_runs" ON public.checklist_runs
  FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE public.checklist_run_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  run_id UUID NOT NULL REFERENCES public.checklist_runs(id) ON DELETE CASCADE,
  item_id UUID NOT NULL REFERENCES public.checklist_template_items(id),
  label TEXT NOT NULL,
  is_required BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'missing',
  note TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID
);
ALTER TABLE public.checklist_run_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD checklist_run_items" ON public.checklist_run_items
  FOR ALL USING (true) WITH CHECK (true);

-- =============================================
-- Seed: default template "Wstępna akceptacja – dokumenty"
-- =============================================
INSERT INTO public.checklist_templates (name, description, sort_order)
VALUES ('Wstępna akceptacja – dokumenty', 'Domyślna checklista dokumentów do weryfikacji przed podpisaniem umowy', 0);

INSERT INTO public.checklist_template_items (template_id, label, is_required, sort_order)
SELECT t.id, item.label, item.is_required, item.sort_order
FROM public.checklist_templates t
CROSS JOIN (VALUES
  ('Potwierdzone zaakceptowane oferty do umowy', true, 0),
  ('Dane klienta do umowy kompletne (adres/inwestycja)', true, 1),
  ('Dokumenty dotacyjne od klienta (tabelka PDF / dane działki)', true, 2),
  ('Zaświadczenie o dochodach (jeśli dotyczy)', false, 3),
  ('Ustalone: tryb finansowania finalny', true, 4)
) AS item(label, is_required, sort_order)
WHERE t.name = 'Wstępna akceptacja – dokumenty';
