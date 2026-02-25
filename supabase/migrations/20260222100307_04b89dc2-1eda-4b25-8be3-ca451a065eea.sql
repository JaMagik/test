
-- Add behavior and checklist_template_id to task_type_definitions
ALTER TABLE public.task_type_definitions
  ADD COLUMN behavior text NOT NULL DEFAULT 'standard',
  ADD COLUMN checklist_template_id uuid REFERENCES public.checklist_templates(id) ON DELETE SET NULL;

-- behavior values: 'standard' (close on checkbox), 'checklist' (opens checklist modal), 'attachment' (opens file attach dialog)

COMMENT ON COLUMN public.task_type_definitions.behavior IS 'standard=close on click, checklist=open checklist modal, attachment=open file attach dialog';

-- Update existing checklist_task-related type if exists
UPDATE public.task_type_definitions SET behavior = 'checklist' WHERE name ILIKE '%checklist%' OR name ILIKE '%checklista%';
