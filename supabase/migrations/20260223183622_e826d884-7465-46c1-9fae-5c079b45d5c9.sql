
-- Add realization_enabled column to deals (default true for backward compat)
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS realization_enabled boolean NOT NULL DEFAULT true;

-- Create subsidy_cases table (1:1 with deal)
CREATE TABLE public.subsidy_cases (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id uuid NOT NULL UNIQUE REFERENCES public.deals(id) ON DELETE CASCADE,
  subsidy_stage text NOT NULL DEFAULT 'TERMIN_U_OPERATORA',
  operator_visit_at timestamptz NULL,
  wod_submitted_at timestamptz NULL,
  wod_status text NOT NULL DEFAULT 'DRAFT',
  agreement_received_at timestamptz NULL,
  disposition_signed_at timestamptz NULL,
  disposition_sent_at timestamptz NULL,
  advance_received_at timestamptz NULL,
  notes text NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subsidy_cases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD subsidy_cases"
  ON public.subsidy_cases FOR ALL
  USING (true) WITH CHECK (true);

-- Create subsidy_wops table
CREATE TABLE public.subsidy_wops (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  case_id uuid NOT NULL REFERENCES public.subsidy_cases(id) ON DELETE CASCADE,
  wop_no integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'PLANOWANY',
  own_contribution_expected numeric NULL,
  own_contribution_paid numeric NOT NULL DEFAULT 0,
  paid_note text NULL,
  submitted_at timestamptz NULL,
  settled_at timestamptz NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subsidy_wops ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can CRUD subsidy_wops"
  ON public.subsidy_wops FOR ALL
  USING (true) WITH CHECK (true);

-- Triggers for updated_at
CREATE TRIGGER update_subsidy_cases_updated_at
  BEFORE UPDATE ON public.subsidy_cases
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_subsidy_wops_updated_at
  BEFORE UPDATE ON public.subsidy_wops
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
