
-- Add version and parent_template_id to audit_template_definitions
ALTER TABLE public.audit_template_definitions
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS parent_template_id uuid REFERENCES public.audit_template_definitions(id);

-- Create audit_fields table (normalized fields instead of JSON)
CREATE TABLE public.audit_fields (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  template_id uuid NOT NULL REFERENCES public.audit_template_definitions(id) ON DELETE CASCADE,
  key text NOT NULL,
  label text NOT NULL,
  field_type text NOT NULL DEFAULT 'text',
  required boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  options_json jsonb DEFAULT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_fields ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD audit_fields" ON public.audit_fields FOR ALL USING (true) WITH CHECK (true);

-- Create audit_field_rules table (for future required_if / visible_if)
CREATE TABLE public.audit_field_rules (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  field_id uuid NOT NULL REFERENCES public.audit_fields(id) ON DELETE CASCADE,
  rule_type text NOT NULL, -- 'required_if', 'visible_if'
  condition_json jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_field_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD audit_field_rules" ON public.audit_field_rules FOR ALL USING (true) WITH CHECK (true);

-- Create audit_instances table (replaces deal_audits for new model)
CREATE TABLE public.audit_instances (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id uuid NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  template_id uuid NOT NULL REFERENCES public.audit_template_definitions(id),
  template_version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'draft',
  completed_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_instances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD audit_instances" ON public.audit_instances FOR ALL USING (true) WITH CHECK (true);

-- Create audit_values table (individual field values)
CREATE TABLE public.audit_values (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  instance_id uuid NOT NULL REFERENCES public.audit_instances(id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES public.audit_fields(id),
  value_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(instance_id, field_id)
);

ALTER TABLE public.audit_values ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD audit_values" ON public.audit_values FOR ALL USING (true) WITH CHECK (true);

-- Create indexes
CREATE INDEX idx_audit_fields_template_id ON public.audit_fields(template_id);
CREATE INDEX idx_audit_field_rules_field_id ON public.audit_field_rules(field_id);
CREATE INDEX idx_audit_instances_deal_id ON public.audit_instances(deal_id);
CREATE INDEX idx_audit_instances_template_id ON public.audit_instances(template_id);
CREATE INDEX idx_audit_values_instance_id ON public.audit_values(instance_id);
