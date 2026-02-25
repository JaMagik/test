
-- Audit template definitions - each template has a name, linked scope types, and fields defined as JSONB
CREATE TABLE public.audit_template_definitions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  scope_type_ids TEXT[] NOT NULL DEFAULT '{}',
  fields JSONB NOT NULL DEFAULT '[]',
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.audit_template_definitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD audit_template_definitions"
  ON public.audit_template_definitions
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Trigger for updated_at
CREATE TRIGGER update_audit_template_definitions_updated_at
  BEFORE UPDATE ON public.audit_template_definitions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Table to store filled audit data per deal (linking deal to template with filled values)
CREATE TABLE public.deal_audits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES public.audit_template_definitions(id),
  field_values JSONB NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft',
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.deal_audits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD deal_audits"
  ON public.deal_audits
  FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE TRIGGER update_deal_audits_updated_at
  BEFORE UPDATE ON public.deal_audits
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
