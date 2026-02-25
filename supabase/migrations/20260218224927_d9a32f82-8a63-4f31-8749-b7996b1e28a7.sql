
-- Add payment type and building type linking to audit templates
ALTER TABLE public.audit_template_definitions 
  ADD COLUMN IF NOT EXISTS payment_types text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS building_types text[] NOT NULL DEFAULT '{}'::text[];
