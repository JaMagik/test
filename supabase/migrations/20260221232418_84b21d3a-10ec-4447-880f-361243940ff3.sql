
-- Stage automation configuration
CREATE TABLE public.stage_automation_config (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  stage_id UUID NOT NULL REFERENCES public.pipeline_stages(id) ON DELETE CASCADE,
  automation_type TEXT NOT NULL CHECK (automation_type IN ('checklist', 'tasks')),
  enabled BOOLEAN NOT NULL DEFAULT true,
  default_group_id UUID REFERENCES public.user_groups(id) ON DELETE SET NULL,
  due_days INTEGER NOT NULL DEFAULT 1,
  due_time TEXT NOT NULL DEFAULT '09:00',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(stage_id, automation_type)
);

-- Checklist item definitions (for 'checklist' type automations)
CREATE TABLE public.stage_checklist_definitions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  automation_id UUID NOT NULL REFERENCES public.stage_automation_config(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  required BOOLEAN NOT NULL DEFAULT true,
  financing_types TEXT[] NOT NULL DEFAULT '{}',
  hint TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Task definitions (for 'tasks' type automations)
CREATE TABLE public.stage_task_definitions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  automation_id UUID NOT NULL REFERENCES public.stage_automation_config(id) ON DELETE CASCADE,
  task_type TEXT NOT NULL DEFAULT 'task',
  title TEXT,
  group_id UUID REFERENCES public.user_groups(id) ON DELETE SET NULL,
  due_days INTEGER NOT NULL DEFAULT 1,
  due_time TEXT NOT NULL DEFAULT '09:00',
  financing_types TEXT[] NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Deal checklist instances (created when deal enters stage)
CREATE TABLE public.deal_checklists (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  automation_id UUID NOT NULL REFERENCES public.stage_automation_config(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  UNIQUE(deal_id, automation_id)
);

-- Individual checklist items for a deal
CREATE TABLE public.deal_checklist_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  checklist_id UUID NOT NULL REFERENCES public.deal_checklists(id) ON DELETE CASCADE,
  definition_id UUID REFERENCES public.stage_checklist_definitions(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  required BOOLEAN NOT NULL DEFAULT true,
  checked BOOLEAN NOT NULL DEFAULT false,
  checked_at TIMESTAMPTZ,
  checked_by UUID,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.stage_automation_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_checklist_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_task_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_checklist_items ENABLE ROW LEVEL SECURITY;

-- Admin can manage config
CREATE POLICY "Admins can manage stage_automation_config" ON public.stage_automation_config FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Auth users can view stage_automation_config" ON public.stage_automation_config FOR SELECT USING (true);

CREATE POLICY "Admins can manage stage_checklist_definitions" ON public.stage_checklist_definitions FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Auth users can view stage_checklist_definitions" ON public.stage_checklist_definitions FOR SELECT USING (true);

CREATE POLICY "Admins can manage stage_task_definitions" ON public.stage_task_definitions FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Auth users can view stage_task_definitions" ON public.stage_task_definitions FOR SELECT USING (true);

CREATE POLICY "Auth users can CRUD deal_checklists" ON public.deal_checklists FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can CRUD deal_checklist_items" ON public.deal_checklist_items FOR ALL USING (true) WITH CHECK (true);

-- Seed default data: We need to find stage IDs for "Wstępna akceptacja" and "Gotowy do podpisania"
-- We'll also need to find group IDs for "Kierownik", "Biuro", "Księgowość"
-- This will be done via INSERT ... SELECT to handle dynamic IDs

-- Create automation config for "Wstępna akceptacja" (checklist)
INSERT INTO public.stage_automation_config (stage_id, automation_type, enabled, due_days, due_time)
SELECT ps.id, 'checklist', true, 1, '09:00'
FROM public.pipeline_stages ps
WHERE ps.name = 'Wstępna akceptacja'
AND ps.pipeline_id = '00000000-0000-0000-0000-000000000001'
LIMIT 1;

-- Create automation config for "Gotowy do podpisania" (tasks)
INSERT INTO public.stage_automation_config (stage_id, automation_type, enabled, due_days, due_time)
SELECT ps.id, 'tasks', true, 1, '09:00'
FROM public.pipeline_stages ps
WHERE ps.name = 'Gotowy do podpisania'
AND ps.pipeline_id = '00000000-0000-0000-0000-000000000001'
LIMIT 1;

-- Seed checklist definitions for "Wstępna akceptacja"
INSERT INTO public.stage_checklist_definitions (automation_id, title, required, financing_types, sort_order)
SELECT sac.id, 'Potwierdzone zaakceptowane oferty do umowy', true, ARRAY['gotowka', 'dotacja_pit', 'dotacja_prefin'], 0
FROM public.stage_automation_config sac
JOIN public.pipeline_stages ps ON ps.id = sac.stage_id
WHERE ps.name = 'Wstępna akceptacja' AND sac.automation_type = 'checklist';

INSERT INTO public.stage_checklist_definitions (automation_id, title, required, financing_types, sort_order)
SELECT sac.id, 'Dane klienta do umowy kompletne (adres/inwestycja)', true, ARRAY['gotowka', 'dotacja_pit', 'dotacja_prefin'], 1
FROM public.stage_automation_config sac
JOIN public.pipeline_stages ps ON ps.id = sac.stage_id
WHERE ps.name = 'Wstępna akceptacja' AND sac.automation_type = 'checklist';

INSERT INTO public.stage_checklist_definitions (automation_id, title, required, financing_types, sort_order)
SELECT sac.id, 'Dokumenty dotacyjne od klienta (tabelka PDF / dane działki itp.)', true, ARRAY['dotacja_pit', 'dotacja_prefin'], 2
FROM public.stage_automation_config sac
JOIN public.pipeline_stages ps ON ps.id = sac.stage_id
WHERE ps.name = 'Wstępna akceptacja' AND sac.automation_type = 'checklist';

INSERT INTO public.stage_checklist_definitions (automation_id, title, required, financing_types, sort_order)
SELECT sac.id, 'Zaświadczenie o dochodach (jeśli dotyczy)', true, ARRAY['dotacja_prefin'], 3
FROM public.stage_automation_config sac
JOIN public.pipeline_stages ps ON ps.id = sac.stage_id
WHERE ps.name = 'Wstępna akceptacja' AND sac.automation_type = 'checklist';

INSERT INTO public.stage_checklist_definitions (automation_id, title, required, financing_types, sort_order)
SELECT sac.id, 'Ustalone: tryb finansowania finalny (Gotówka/PIT/Prefin)', true, ARRAY['gotowka', 'dotacja_pit', 'dotacja_prefin'], 4
FROM public.stage_automation_config sac
JOIN public.pipeline_stages ps ON ps.id = sac.stage_id
WHERE ps.name = 'Wstępna akceptacja' AND sac.automation_type = 'checklist';

-- Seed task definitions for "Gotowy do podpisania"
INSERT INTO public.stage_task_definitions (automation_id, task_type, title, due_days, due_time, financing_types, sort_order)
SELECT sac.id, 'task', 'Przygotowanie umowy', 1, '09:00', ARRAY['gotowka', 'dotacja_pit', 'dotacja_prefin'], 0
FROM public.stage_automation_config sac
JOIN public.pipeline_stages ps ON ps.id = sac.stage_id
WHERE ps.name = 'Gotowy do podpisania' AND sac.automation_type = 'tasks';

INSERT INTO public.stage_task_definitions (automation_id, task_type, title, due_days, due_time, financing_types, sort_order)
SELECT sac.id, 'task', 'Wystawienie faktury', 1, '09:00', ARRAY['gotowka', 'dotacja_pit'], 1
FROM public.stage_automation_config sac
JOIN public.pipeline_stages ps ON ps.id = sac.stage_id
WHERE ps.name = 'Gotowy do podpisania' AND sac.automation_type = 'tasks';
