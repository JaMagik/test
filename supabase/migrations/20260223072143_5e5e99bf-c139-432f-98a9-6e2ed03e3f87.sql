
-- Add contract signing fields to deals
ALTER TABLE public.deals
ADD COLUMN IF NOT EXISTS contract_signed_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS contract_signed_by uuid;

-- Create realization auto task templates table
CREATE TABLE public.realization_auto_task_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  activity_type text NOT NULL DEFAULT 'task',
  assignee_type text NOT NULL DEFAULT 'group',
  assignee_user_id uuid,
  assignee_group_id uuid,
  due_offset_days integer NOT NULL DEFAULT 0,
  due_time time NOT NULL DEFAULT '10:00',
  financing_types text[] NOT NULL DEFAULT '{"gotowka","dotacja_pit","dotacja_prefin"}',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.realization_auto_task_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage realization_auto_task_templates"
ON public.realization_auto_task_templates
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can view realization_auto_task_templates"
ON public.realization_auto_task_templates
FOR SELECT
USING (true);

-- Ensure "Realizacja" pipeline and "Do realizacji" stage exist
INSERT INTO public.pipelines (id, name, sort_order, is_default)
VALUES ('00000000-0000-0000-0000-000000000002', 'Realizacja', 1, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.pipeline_stages (id, pipeline_id, name, sort_order, color)
VALUES ('00000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000002', 'Do realizacji', 0, '#3b82f6')
ON CONFLICT (id) DO NOTHING;
